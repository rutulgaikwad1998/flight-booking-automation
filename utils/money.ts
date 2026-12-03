export function parseMoney(value: string): number {
  const match = value.match(/-?\d[\d,]*(?:\.\d{1,2})?/);
  if (!match) {
    throw new Error(`Could not parse a monetary amount from "${value}"`);
  }

  const amount = Number(match[0].replace(/,/g, ''));
  if (!Number.isFinite(amount)) {
    throw new Error(`Could not parse a monetary amount from "${value}"`);
  }

  return amount;
}
