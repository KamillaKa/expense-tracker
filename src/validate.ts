import { categoryMatchesType, isCategoryId, type CategoryId, type TransactionType } from './model';
import { MAX_CENTS, formatCents } from './money';

export type ParseResult<T> = { ok: true; value: T } | { ok: false; message: string };

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parts = value.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isInteger(year) || year < 1970 || year > 2099) return false;
  if (!Number.isInteger(month) || !Number.isInteger(day)) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function isStoredDescription(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 1 && value.length <= 80 && value.trim() === value;
}

export function parseAmount(raw: string): ParseResult<number> {
  let trimmed = raw.trim();
  if (trimmed.startsWith('€')) trimmed = trimmed.slice(1).trim();
  if (trimmed.endsWith('€')) trimmed = trimmed.slice(0, -1).trim();
  trimmed = trimmed.replace(',', '.');
  if (trimmed === '') return { ok: false, message: 'Enter an amount.' };
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return { ok: false, message: 'Use digits and an optional decimal point, such as 12.50.' };
  }
  const [whole = '', frac = ''] = trimmed.split('.');
  const wholeDigits = whole.replace(/^0+(?=\d)/, '');
  if (wholeDigits.length > 7) {
    return { ok: false, message: `Enter an amount of ${formatCents(MAX_CENTS)} or less.` };
  }
  const cents = Number(wholeDigits) * 100 + Number(frac.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents) || cents > MAX_CENTS) {
    return { ok: false, message: `Enter an amount of ${formatCents(MAX_CENTS)} or less.` };
  }
  if (cents <= 0) return { ok: false, message: 'Amount must be greater than zero.' };
  return { ok: true, value: cents };
}

export function parseDate(raw: string): ParseResult<string> {
  const value = raw.trim();
  if (value === '') return { ok: false, message: 'Choose a date.' };
  if (!isIsoDate(value)) return { ok: false, message: 'Enter a valid date between 1970 and 2099.' };
  return { ok: true, value };
}

export function parseDescription(raw: string): ParseResult<string> {
  const value = raw.trim();
  if (value === '') return { ok: false, message: 'Enter a description.' };
  if (value.length > 80) return { ok: false, message: 'Description must be 80 characters or fewer.' };
  return { ok: true, value };
}

export function parseCategory(raw: string, type: TransactionType): ParseResult<CategoryId> {
  if (raw.trim() === '') return { ok: false, message: 'Choose a category.' };
  if (!isCategoryId(raw) || !categoryMatchesType(raw, type)) {
    return { ok: false, message: 'Choose a category for this transaction type.' };
  }
  return { ok: true, value: raw };
}
