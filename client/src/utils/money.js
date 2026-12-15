export function formatMinorUnits(value) {
  const amount = BigInt(value);
  const isNegative = amount < 0n;
  const absolute = isNegative ? -amount : amount;
  const major = absolute / 100n;
  const minor = (absolute % 100n).toString().padStart(2, '0');
  const formattedMajor = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(major);
  return `${isNegative ? '−' : ''}${formattedMajor}.${minor}`;
}

export function percentOf(value, total) {
  const amount = BigInt(value);
  const divisor = BigInt(total);
  if (amount <= 0n || divisor <= 0n) return 0;
  const basisPoints = (amount * 10000n) / divisor;
  return Math.min(100, Number(basisPoints) / 100);
}
