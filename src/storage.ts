import { categoryMatchesType, isCategoryId, sortTransactions, type Transaction } from './model';
import { isValidAmountCents } from './money';
import { isIsoDate, isStoredDescription } from './validate';

export const STORAGE_KEY = 'expense-tracker.transactions';

export interface LoadedTransactions {
  transactions: Transaction[];
  notice: string | null;
}

interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function removeKey(storage: KeyValueStorage): void {
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore privacy-mode failures while clearing unreadable data.
  }
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 100 && !/\s/.test(value);
}

function isTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || value.length < 10 || value.length > 40) return false;
  return Number.isFinite(Date.parse(value));
}

export function normalizeTransaction(value: unknown): Transaction | null {
  if (typeof value !== 'object' || value === null) return null;
  const raw = value as Record<string, unknown>;
  if (!isId(raw.id)) return null;
  if (raw.type !== 'income' && raw.type !== 'expense') return null;
  if (!isValidAmountCents(raw.amount)) return null;
  if (!isCategoryId(raw.category) || !categoryMatchesType(raw.category, raw.type)) return null;
  if (!isStoredDescription(raw.description)) return null;
  if (typeof raw.date !== 'string' || !isIsoDate(raw.date)) return null;
  if (!isTimestamp(raw.createdAt)) return null;
  return {
    id: raw.id,
    type: raw.type,
    amount: raw.amount,
    category: raw.category,
    description: raw.description,
    date: raw.date,
    createdAt: raw.createdAt,
  };
}

export function readTransactions(storage: KeyValueStorage): LoadedTransactions {
  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return {
      transactions: [],
      notice: 'Saved transactions could not be loaded from this browser.',
    };
  }

  if (raw === null) return { transactions: [], notice: null };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    removeKey(storage);
    return {
      transactions: [],
      notice: 'Saved transactions could not be read, so they were cleared.',
    };
  }

  if (!Array.isArray(parsed)) {
    removeKey(storage);
    return {
      transactions: [],
      notice: 'Saved transactions could not be read, so they were cleared.',
    };
  }

  const kept: Transaction[] = [];
  const seen = new Set<string>();
  let dropped = 0;
  for (const item of parsed) {
    const transaction = normalizeTransaction(item);
    if (transaction === null || seen.has(transaction.id)) {
      dropped += 1;
      continue;
    }
    seen.add(transaction.id);
    kept.push(transaction);
  }

  const transactions = sortTransactions(kept);
  if (dropped > 0) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(transactions));
    } catch {
      // Keep the cleaned list on screen even if the rewrite is refused.
    }
    const notice =
      dropped === 1
        ? '1 saved entry was skipped because it was invalid or duplicated.'
        : `${dropped} saved entries were skipped because they were invalid or duplicated.`;
    return { transactions, notice };
  }

  return { transactions, notice: null };
}

export function loadTransactions(): LoadedTransactions {
  try {
    return readTransactions(localStorage);
  } catch {
    return {
      transactions: [],
      notice: 'Saved transactions could not be loaded from this browser.',
    };
  }
}

export function saveTransactions(transactions: readonly Transaction[]): string | null {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
    return null;
  } catch {
    return 'Could not save transactions in this browser. Changes may be lost when you reload.';
  }
}
