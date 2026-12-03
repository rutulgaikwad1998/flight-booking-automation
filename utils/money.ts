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

export interface Money {
  amount: number;
  currency: string;
}

const CURRENCY_SYMBOLS: Readonly<Record<string, string>> = { $: 'USD' };

export function parseCurrencyAmount(value: string, defaultCurrency?: string): Money {
  const isoCode = value.match(/\b[A-Z]{3}\b/)?.[0];
  const symbol = Object.keys(CURRENCY_SYMBOLS).find((currencySymbol) => value.includes(currencySymbol));
  const currency = isoCode ?? (symbol ? CURRENCY_SYMBOLS[symbol] : defaultCurrency);
  if (!currency) {
    throw new Error(`Could not determine the currency of "${value}"`);
  }
  return { amount: parseMoney(value), currency };
}

export function toCents(amount: number): number {
  return Math.round(amount * 100);
}
