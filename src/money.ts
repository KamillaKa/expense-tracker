/** Largest allowed amount: 1.000.000,00 €. Amounts are integer cents. */
export const MAX_CENTS = 100_000_000;

const currency = new Intl.NumberFormat('de-DE', {
  style: 'currency',
  currency: 'EUR',
});

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

export function isValidAmountCents(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= MAX_CENTS;
}

export function formatCents(cents: number): string {
  return currency.format(cents / 100);
}

export function formatBalance(cents: number): string {
  if (cents > 0) return `+${formatCents(cents)}`;
  if (cents < 0) return `−${formatCents(Math.abs(cents))}`;
  return formatCents(0);
}

export function formatSignedAmount(cents: number, type: 'income' | 'expense'): string {
  const formatted = formatCents(cents);
  return type === 'income' ? `+${formatted}` : `−${formatted}`;
}

export function formatIsoDate(isoDate: string): string {
  const parts = isoDate.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  return dateFormatter.format(new Date(Date.UTC(year, month - 1, day)));
}
