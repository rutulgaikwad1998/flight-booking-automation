export function isMaskedCardNumber(value: string): boolean {
  return /^(?:x+|\*+)\d{4}$/i.test(value);
}

export function maskCardNumber(value: string): string {
  if (isMaskedCardNumber(value)) {
    return value;
  }
  const digits = value.replace(/\D/g, '');
  if (digits.length < 4) {
    throw new Error('Card number must contain at least four digits');
  }
  return `${'*'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
}
