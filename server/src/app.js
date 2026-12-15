import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { getDatabaseName, getDatabaseStatus } from './config/database.js';
import { errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/authRoutes.js';
import budgetRoutes from './routes/budgetRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import transactionRoutes from './routes/transactionRoutes.js';

const app = express();

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '100kb' }));

app.use('/api/auth', authRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/budgets', budgetRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportRoutes);

app.get('/api/health', (request, response) => {
  const database = getDatabaseStatus();
  const isReady = database === 'connected';

  response.status(isReady ? 200 : 503).json({
    status: isReady ? 'ok' : 'degraded',
    service: 'fintrack-api',
    database,
    ...(isReady && { databaseName: getDatabaseName() }),
    timestamp: new Date().toISOString(),
    ...(!isReady && { message: 'Waiting for the local MongoDB service to connect.' }),
  });
});

app.use((request, response) => {
  response.status(404).json({
    error: { code: 'NOT_FOUND', message: 'Route not found.' },
  });
});

app.use(errorHandler);

export default app;
