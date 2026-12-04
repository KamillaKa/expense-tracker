export type TransactionType = 'income' | 'expense';

export const CATEGORIES = [
  { id: 'salary', label: 'Salary', type: 'income' },
  { id: 'freelance', label: 'Freelance', type: 'income' },
  { id: 'investments', label: 'Investments', type: 'income' },
  { id: 'gifts', label: 'Gifts', type: 'income' },
  { id: 'social-security-benefits', label: 'Social Security Benefits', type: 'income' },
  { id: 'other-income', label: 'Other', type: 'income' },
  { id: 'food', label: 'Food', type: 'expense' },
  { id: 'transport', label: 'Transport', type: 'expense' },
  { id: 'housing', label: 'Housing', type: 'expense' },
  { id: 'utilities', label: 'Utilities', type: 'expense' },
  { id: 'health', label: 'Health', type: 'expense' },
  { id: 'entertainment', label: 'Entertainment', type: 'expense' },
  { id: 'shopping', label: 'Shopping', type: 'expense' },
  { id: 'other-expense', label: 'Other', type: 'expense' },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]['id'];

export interface Transaction {
  id: string;
  type: TransactionType;
  /** Positive amount in cents. */
  amount: number;
  category: CategoryId;
  description: string;
  /** Calendar date, YYYY-MM-DD. */
  date: string;
  createdAt: string;
}

export type TypeFilter = 'all' | TransactionType;
export type CategoryFilter = 'all' | CategoryId;

export interface TransactionTotals {
  incomeCents: number;
  expenseCents: number;
  balanceCents: number;
}

export function isCategoryId(value: unknown): value is CategoryId {
  return CATEGORIES.some((category) => category.id === value);
}

export function categoryMatchesType(id: CategoryId, type: TransactionType): boolean {
  return CATEGORIES.some((category) => category.id === id && category.type === type);
}

export function categoriesFor(type: TransactionType): Array<(typeof CATEGORIES)[number]> {
  return CATEGORIES.filter((category) => category.type === type);
}

export function categoryLabel(id: CategoryId): string {
  const match = CATEGORIES.find((category) => category.id === id);
  return match ? match.label : id;
}

export function totalsFor(transactions: readonly Transaction[]): TransactionTotals {
  let incomeCents = 0;
  let expenseCents = 0;
  for (const transaction of transactions) {
    if (transaction.type === 'income') incomeCents += transaction.amount;
    else expenseCents += transaction.amount;
  }
  return {
    incomeCents,
    expenseCents,
    balanceCents: incomeCents - expenseCents,
  };
}

export function matchesFilters(
  transaction: Transaction,
  type: TypeFilter,
  category: CategoryFilter,
): boolean {
  if (type !== 'all' && transaction.type !== type) return false;
  if (category !== 'all' && transaction.category !== category) return false;
  return true;
}

export function sortTransactions(transactions: readonly Transaction[]): Transaction[] {
  return [...transactions].sort((left, right) => {
    if (left.date !== right.date) return left.date < right.date ? 1 : -1;
    if (left.createdAt !== right.createdAt) return left.createdAt < right.createdAt ? 1 : -1;
    if (left.id !== right.id) return left.id < right.id ? 1 : -1;
    return 0;
  });
}
