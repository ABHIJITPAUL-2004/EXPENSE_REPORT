import mongoose from 'mongoose';

const retryDelayMs = 5000;
const serverSelectionTimeoutMs = 3000;

const connectionStateNames = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let retryTimer;
let connectionUri;
let connectionInProgress = false;

export function getDatabaseStatus() {
  return connectionStateNames[mongoose.connection.readyState] || 'unknown';
}

export function getDatabaseName() {
  return mongoose.connection.name || null;
}

export async function connectDatabase(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error('MONGODB_URI is required. Copy .env.example to .env and set it.');
  }

  connectionUri = uri;

  mongoose.connection.on('connected', () => {
    console.info('MongoDB connection established.');
  });
  mongoose.connection.on('disconnected', scheduleRetry);

  await attemptConnection();
}

async function attemptConnection() {
  if (connectionInProgress || getDatabaseStatus() === 'connected') return;

  connectionInProgress = true;

  try {
    await mongoose.connect(connectionUri, {
      serverSelectionTimeoutMS: serverSelectionTimeoutMs,
    });
    clearTimeout(retryTimer);
    retryTimer = undefined;
  } catch (error) {
    console.error(`MongoDB connection failed (${error.name}): ${error.message}`);
    console.info(`Retrying the local MongoDB connection in ${retryDelayMs / 1000}s.`);
    scheduleRetry();
  } finally {
    connectionInProgress = false;
  }
}

function scheduleRetry() {
  if (retryTimer || !connectionUri) return;

  retryTimer = setTimeout(() => {
    retryTimer = undefined;
    void attemptConnection();
  }, retryDelayMs);
  retryTimer.unref();
}

export async function disconnectDatabase() {
  clearTimeout(retryTimer);
  retryTimer = undefined;
  await mongoose.disconnect();
}
