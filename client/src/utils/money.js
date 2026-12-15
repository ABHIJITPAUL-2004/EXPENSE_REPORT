export function formatMinorUnits(value) {
  const amount = BigInt(value);
  const isNegative = amount < 0n;
  const absolute = isNegative ? -amount : amount;
  const major = absolute / 100n;
  const minor = (absolute % 100n).toString().padStart(2, '0');
  const formattedMajor = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(major);
  return `${isNegative ? '−' : ''}${formattedMajor}.${minor}`;
}

export function parseMinorUnits(value) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) throw new Error('Enter a positive amount with no more than two decimal places.');

  const minorUnits = BigInt(match[1]) * 100n + BigInt((match[2] || '').padEnd(2, '0') || '0');
  if (minorUnits < 1n || minorUnits > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error('Enter an amount within the supported range.');
  }
  return Number(minorUnits);
}

export function minorUnitsToInputString(value) {
  const amount = BigInt(value);
  const absolute = amount < 0n ? -amount : amount;
  const major = absolute / 100n;
  const minor = (absolute % 100n).toString().padStart(2, '0');
  return `${amount < 0n ? '-' : ''}${major}.${minor}`;
}

export function percentOf(value, total) {
  const amount = BigInt(value);
  const divisor = BigInt(total);
  if (amount <= 0n || divisor <= 0n) return 0;
  const basisPoints = (amount * 10000n) / divisor;
  return Math.min(100, Number(basisPoints) / 100);
}

export function formatPercentage(value, total) {
  const amount = BigInt(value);
  const divisor = BigInt(total);
  if (amount <= 0n || divisor <= 0n) return '0.0';
  const tenths = (amount * 1000n) / divisor;
  return `${tenths / 10n}.${tenths % 10n}`;
}
