export function decimalToIntegerString(decimalValue) {
  const value = decimalValue?.toString() ?? '0';
  const match = /^(-?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(value);
  if (!match) throw new Error('MongoDB returned an invalid financial total.');

  const sign = match[1];
  const whole = match[2] || '0';
  const fraction = match[3] || '';
  const exponent = Number(match[4] || 0);
  const digits = `${whole}${fraction}`;
  const decimalPosition = whole.length + exponent;
  const integerDigits = decimalPosition <= 0
    ? '0'
    : decimalPosition >= digits.length
      ? `${digits}${'0'.repeat(decimalPosition - digits.length)}`
      : digits.slice(0, decimalPosition);
  const remainingDigits = decimalPosition < 0
    ? `${'0'.repeat(-decimalPosition)}${digits}`
    : digits.slice(decimalPosition);

  if (/[1-9]/.test(remainingDigits)) {
    throw new Error('MongoDB returned a fractional minor-unit total.');
  }

  const normalized = integerDigits.replace(/^0+(?=\d)/, '');
  return `${sign && normalized !== '0' ? sign : ''}${normalized}`;
}
