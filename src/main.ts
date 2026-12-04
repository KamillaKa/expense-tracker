import {
  CATEGORIES,
  categoriesFor,
  categoryLabel,
  categoryMatchesType,
  isCategoryId,
  matchesFilters,
  sortTransactions,
  totalsFor,
  type CategoryId,
  type CategoryFilter,
  type Transaction,
  type TransactionType,
  type TypeFilter,
} from './model';
import { formatBalance, formatCents, formatIsoDate, formatSignedAmount } from './money';
import { loadTransactions, saveTransactions } from './storage';
import { parseAmount, parseCategory, parseDate, parseDescription } from './validate';

function requireTag<K extends keyof HTMLElementTagNameMap>(id: string, tag: K): HTMLElementTagNameMap[K] {
  const element = document.getElementById(id);
  if (element === null || element.tagName.toLowerCase() !== tag) {
    throw new Error(`Missing ${tag}#${id}`);
  }
  return element as HTMLElementTagNameMap[K];
}

const form = requireTag('transaction-form', 'form');
const formError = requireTag('form-error', 'p');
const typeFieldset = requireTag('type-fieldset', 'fieldset');
const expenseRadio = requireTag('type-expense', 'input');
const incomeRadio = requireTag('type-income', 'input');
const typeError = requireTag('type-error', 'p');
const amountInput = requireTag('amount', 'input');
const amountError = requireTag('amount-error', 'p');
const categorySelect = requireTag('category', 'select');
const categoryError = requireTag('category-error', 'p');
const dateInput = requireTag('date', 'input');
const dateError = requireTag('date-error', 'p');
const descriptionInput = requireTag('description', 'input');
const descriptionError = requireTag('description-error', 'p');
const notice = requireTag('storage-notice', 'div');
const noticeText = requireTag('storage-notice-text', 'p');
const dismissNoticeButton = requireTag('dismiss-notice', 'button');
const balanceAmount = requireTag('total-balance', 'p');
const incomeAmount = requireTag('total-income', 'p');
const expenseAmount = requireTag('total-expenses', 'p');
const filterTypeSelect = requireTag('filter-type', 'select');
const filterCategorySelect = requireTag('filter-category', 'select');
const clearFiltersButton = requireTag('clear-filters', 'button');
const listHeading = requireTag('list-heading', 'h2');
const listCount = requireTag('list-count', 'p');
const emptyState = requireTag('empty-state', 'div');
const emptyTitle = requireTag('empty-title', 'h3');
const emptyText = requireTag('empty-text', 'p');
const list = requireTag('transaction-list', 'ul');
const categoryPie = requireTag('category-pie', 'div');
const chartLegend = requireTag('chart-legend', 'div');
const liveStatus = requireTag('live-status', 'p');

const state: {
  transactions: Transaction[];
  filterType: TypeFilter;
  filterCategory: CategoryFilter;
  pendingDeleteId: string | null;
  highlightId: string | null;
} = {
  transactions: [],
  filterType: 'all',
  filterCategory: 'all',
  pendingDeleteId: null,
  highlightId: null,
};

const rememberedCategory: Record<TransactionType, string> = {
  income: '',
  expense: '',
};

function todayIso(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

function selectedType(): TransactionType | null {
  if (incomeRadio.checked) return 'income';
  if (expenseRadio.checked) return 'expense';
  return null;
}

function asTypeFilter(value: string): TypeFilter {
  if (value === 'income' || value === 'expense') return value;
  return 'all';
}

function asCategoryFilter(value: string): CategoryFilter {
  if (value === 'all') return 'all';
  return isCategoryId(value) ? value : 'all';
}

function countText(shown: number, total: number): string {
  if (total === 0) return '0 transactions';
  if (shown === total) return total === 1 ? '1 transaction' : `${total} transactions`;
  return `Showing ${shown} of ${total}`;
}

function announce(message: string): void {
  liveStatus.textContent = message;
}

function showNotice(message: string): void {
  noticeText.textContent = message;
  notice.hidden = false;
}

function hideNotice(): void {
  notice.hidden = true;
  noticeText.textContent = '';
}

function hideFormError(): void {
  formError.hidden = true;
  formError.textContent = '';
}

function clearFieldError(control: HTMLElement, error: HTMLElement): void {
  control.removeAttribute('aria-invalid');
  error.hidden = true;
  error.textContent = '';
}

function setFieldError(control: HTMLElement, error: HTMLElement, message: string): void {
  control.setAttribute('aria-invalid', 'true');
  error.hidden = false;
  error.textContent = message;
}

function clearFormErrors(): void {
  hideFormError();
  clearFieldError(typeFieldset, typeError);
  clearFieldError(amountInput, amountError);
  clearFieldError(categorySelect, categoryError);
  clearFieldError(dateInput, dateError);
  clearFieldError(descriptionInput, descriptionError);
}

function clearOne(control: HTMLElement, error: HTMLElement): void {
  clearFieldError(control, error);
  hideFormError();
}

function option(label: string, value: string): HTMLOptionElement {
  const element = document.createElement('option');
  element.value = value;
  element.textContent = label;
  return element;
}

function syncCategoryOptions(rememberCurrent: boolean): void {
  const type = selectedType() ?? 'expense';
  if (rememberCurrent && isCategoryId(categorySelect.value)) {
    const current = categorySelect.value;
    const owner = categoryMatchesType(current, 'income') ? 'income' : 'expense';
    rememberedCategory[owner] = current;
  }

  const categories = categoriesFor(type);
  categorySelect.replaceChildren();
  categorySelect.append(option('Select a category', ''));
  for (const category of categories) {
    categorySelect.append(option(category.label, category.id));
  }

  const remembered = rememberedCategory[type];
  categorySelect.value = categories.some((category) => category.id === remembered) ? remembered : '';
}

function buildFilterCategories(): void {
  filterCategorySelect.replaceChildren();
  filterCategorySelect.append(option('All categories', 'all'));
  const incomeGroup = document.createElement('optgroup');
  incomeGroup.label = 'Income';
  const expenseGroup = document.createElement('optgroup');
  expenseGroup.label = 'Expenses';
  for (const category of CATEGORIES) {
    const entry = option(category.label, category.id);
    if (category.type === 'income') incomeGroup.append(entry);
    else expenseGroup.append(entry);
  }
  filterCategorySelect.append(incomeGroup, expenseGroup);
}

function renderSummary(): void {
  const totals = totalsFor(state.transactions);
  balanceAmount.textContent = formatBalance(totals.balanceCents);
  incomeAmount.textContent = formatCents(totals.incomeCents);
  expenseAmount.textContent = formatCents(totals.expenseCents);
  balanceAmount.dataset.state =
    totals.balanceCents > 0 ? 'positive' : totals.balanceCents < 0 ? 'negative' : 'zero';
}

const chartColors = [
  '#2f7d73',
  '#ef8354',
  '#5c75b8',
  '#d4a72c',
  '#8b6bb3',
  '#b85c6a',
  '#4e9b65',
  '#557d9c',
];

function renderCategoryChart(transactions: readonly Transaction[]): void {
  const totals = new Map<CategoryId, number>();
  for (const transaction of transactions) {
    if (transaction.type !== 'expense') continue;
    totals.set(
      transaction.category,
      (totals.get(transaction.category) ?? 0) + transaction.amount,
    );
  }

  const entries = Array.from(totals.entries())
    .map(([category, amount]) => ({ category, amount }))
    .sort((left, right) => right.amount - left.amount);

  chartLegend.replaceChildren();
  if (entries.length === 0) {
    categoryPie.style.background = 'var(--bg)';
    categoryPie.classList.add('is-empty');
    categoryPie.setAttribute('aria-label', 'No transaction data to display');
    const empty = document.createElement('p');
    empty.textContent = 'No data';
    chartLegend.append(empty);
    return;
  }

  const total = entries.reduce((sum, entry) => sum + entry.amount, 0);
  let start = 0;
  const stops: string[] = [];
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index];
    const color = chartColors[index % chartColors.length];
    const end = start + (entry.amount / total) * 100;
    stops.push(`${color} ${start}% ${end}%`);
    start = end;

    const legendItem = document.createElement('div');
    legendItem.className = 'chart-legend-item';

    const swatch = document.createElement('span');
    swatch.className = 'chart-swatch';
    swatch.style.backgroundColor = color;

    const label = document.createElement('span');
    label.className = 'chart-category-label';
    label.textContent = categoryLabel(entry.category);
    const value = document.createElement('strong');
    value.className = 'chart-category-value';
    value.textContent = formatCents(entry.amount);
    legendItem.append(swatch, label, value);
    chartLegend.append(legendItem);
  }

  categoryPie.classList.remove('is-empty');
  categoryPie.style.background = `conic-gradient(${stops.join(', ')})`;
  categoryPie.setAttribute(
    'aria-label',
    `Expense category breakdown: ${entries
      .map((entry) => `${categoryLabel(entry.category)}, ${formatCents(entry.amount)}`)
      .join('; ')}`,
  );
}

function renderTransaction(transaction: Transaction, isNew: boolean): HTMLLIElement {
  const item = document.createElement('li');
  item.className = `transaction ${transaction.type === 'income' ? 'is-income' : 'is-expense'}`;
  if (isNew) item.classList.add('is-new');
  item.dataset.transactionId = transaction.id;

  const main = document.createElement('div');
  main.className = 'transaction-main';

  const description = document.createElement('p');
  description.className = 'transaction-description';
  description.textContent = transaction.description;

  const meta = document.createElement('p');
  meta.className = 'meta';
  const category = document.createElement('span');
  category.textContent = categoryLabel(transaction.category);
  const kind = document.createElement('span');
  kind.textContent = transaction.type === 'income' ? 'Income' : 'Expense';
  const date = document.createElement('time');
  date.dateTime = transaction.date;
  date.textContent = formatIsoDate(transaction.date);
  meta.append(category, kind, date);
  main.append(description, meta);

  const amount = document.createElement('p');
  amount.className = 'transaction-amount';
  amount.textContent = formatSignedAmount(transaction.amount, transaction.type);

  const actions = document.createElement('div');
  actions.className = 'row-actions';
  if (state.pendingDeleteId === transaction.id) {
    const prompt = document.createElement('p');
    prompt.className = 'confirm-text';
    prompt.id = `confirm-${transaction.id}`;
    prompt.textContent = 'Delete this transaction?';

    const confirmButton = document.createElement('button');
    confirmButton.type = 'button';
    confirmButton.className = 'button button-danger';
    confirmButton.dataset.action = 'confirm-delete';
    confirmButton.dataset.id = transaction.id;
    confirmButton.textContent = 'Delete';
    confirmButton.setAttribute('aria-describedby', prompt.id);

    const cancelButton = document.createElement('button');
    cancelButton.type = 'button';
    cancelButton.className = 'button button-ghost';
    cancelButton.dataset.action = 'cancel-delete';
    cancelButton.dataset.id = transaction.id;
    cancelButton.textContent = 'Cancel';
    actions.append(prompt, confirmButton, cancelButton);
  } else {
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'button button-delete';
    deleteButton.dataset.action = 'ask-delete';
    deleteButton.dataset.id = transaction.id;
    deleteButton.textContent = 'Delete';
    deleteButton.setAttribute('aria-label', `Delete ${transaction.description}`);
    actions.append(deleteButton);
  }

  item.append(main, amount, actions);
  return item;
}

function renderTransactions(): { shown: number; total: number } {
  const total = state.transactions.length;
  const visible = state.transactions.filter((transaction) =>
    matchesFilters(transaction, state.filterType, state.filterCategory),
  );
  renderCategoryChart(visible);
  if (
    state.pendingDeleteId !== null &&
    !visible.some((transaction) => transaction.id === state.pendingDeleteId)
  ) {
    state.pendingDeleteId = null;
  }

  listCount.textContent = countText(visible.length, total);
  const highlighted = state.highlightId;
  state.highlightId = null;

  if (visible.length === 0) {
    list.hidden = true;
    list.replaceChildren();
    emptyState.hidden = false;
    if (total === 0) {
      emptyTitle.textContent = 'No transactions yet';
      emptyText.textContent = 'Add an income or expense and it will show up here.';
    } else {
      emptyTitle.textContent = 'No matching transactions';
      emptyText.textContent = 'No transactions match these filters.';
    }
    return { shown: 0, total };
  }

  emptyState.hidden = true;
  list.hidden = false;
  list.replaceChildren();
  for (const transaction of visible) {
    list.append(renderTransaction(transaction, transaction.id === highlighted));
  }
  return { shown: visible.length, total };
}

function render(): { shown: number; total: number } {
  filterTypeSelect.value = state.filterType;
  const categoryOk = Array.from(filterCategorySelect.options).some(
    (entry) => entry.value === state.filterCategory,
  );
  if (!categoryOk) state.filterCategory = 'all';
  filterCategorySelect.value = state.filterCategory;
  renderSummary();
  return renderTransactions();
}

function focusAction(action: string, id: string): void {
  for (const button of list.querySelectorAll('button')) {
    if (button.dataset.action === action && button.dataset.id === id) {
      button.focus();
      return;
    }
  }
}

function addTransaction(transaction: Transaction): void {
  state.transactions = sortTransactions([...state.transactions, transaction]);
  state.highlightId = transaction.id;
  state.pendingDeleteId = null;
  const saveError = saveTransactions(state.transactions);
  amountInput.value = '';
  descriptionInput.value = '';
  clearFormErrors();
  render();
  const totals = totalsFor(state.transactions);
  const hidden = !matchesFilters(transaction, state.filterType, state.filterCategory);
  const hiddenText = hidden ? ' It is hidden by the current filters.' : '';
  const descriptionText = transaction.description ? ` for ${transaction.description}` : '';
  announce(
    `Added ${transaction.type} of ${formatCents(transaction.amount)}${descriptionText}.${hiddenText} Balance is ${formatBalance(totals.balanceCents)}.`,
  );
  if (saveError) showNotice(saveError);
  amountInput.focus();
}

function removeTransaction(id: string): void {
  const existing = state.transactions.find((transaction) => transaction.id === id);
  if (!existing) return;
  state.transactions = state.transactions.filter((transaction) => transaction.id !== id);
  state.pendingDeleteId = null;
  state.highlightId = null;
  const saveError = saveTransactions(state.transactions);
  const counts = render();
  const totals = totalsFor(state.transactions);
  const descriptionText = existing.description ? ` ${existing.description}.` : '';
  announce(
    `Deleted${descriptionText} ${countText(counts.shown, counts.total)}. Balance is ${formatBalance(totals.balanceCents)}.`,
  );
  if (saveError) showNotice(saveError);
  listHeading.focus();
}

function onSubmit(event: SubmitEvent): void {
  event.preventDefault();
  clearFormErrors();

  const type = selectedType();
  const amountResult = parseAmount(amountInput.value);
  const dateResult = parseDate(dateInput.value);
  const descriptionResult = parseDescription(descriptionInput.value);
  const categoryResult =
    type === null
      ? ({ ok: false, message: 'Choose a category.' } as const)
      : parseCategory(categorySelect.value, type);

  if (type === null) setFieldError(typeFieldset, typeError, 'Choose income or expense.');
  if (!amountResult.ok) setFieldError(amountInput, amountError, amountResult.message);
  if (!categoryResult.ok) setFieldError(categorySelect, categoryError, categoryResult.message);
  if (!dateResult.ok) setFieldError(dateInput, dateError, dateResult.message);
  if (!descriptionResult.ok) setFieldError(descriptionInput, descriptionError, descriptionResult.message);

  if (type === null || !amountResult.ok || !categoryResult.ok || !dateResult.ok || !descriptionResult.ok) {
    formError.hidden = false;
    formError.textContent = 'Fix the highlighted fields before adding a transaction.';
    const focusTarget =
      type === null
        ? expenseRadio
        : !amountResult.ok
          ? amountInput
          : !categoryResult.ok
            ? categorySelect
            : !dateResult.ok
              ? dateInput
              : descriptionInput;
    focusTarget.focus();
    return;
  }

  addTransaction({
    id: crypto.randomUUID(),
    type,
    amount: amountResult.value,
    category: categoryResult.value,
    description: descriptionResult.value,
    date: dateResult.value,
    createdAt: new Date().toISOString(),
  });
}

function onTypeChange(): void {
  syncCategoryOptions(true);
  clearFieldError(typeFieldset, typeError);
  clearFieldError(categorySelect, categoryError);
  hideFormError();
}

function onFilterChange(): void {
  state.filterType = asTypeFilter(filterTypeSelect.value);
  state.filterCategory = asCategoryFilter(filterCategorySelect.value);
  state.pendingDeleteId = null;
  const counts = render();
  announce(countText(counts.shown, counts.total));
}

function onClearFilters(): void {
  state.filterType = 'all';
  state.filterCategory = 'all';
  state.pendingDeleteId = null;
  const counts = render();
  announce(countText(counts.shown, counts.total));
}

function onListClick(event: MouseEvent): void {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const button = target.closest('button');
  if (!(button instanceof HTMLButtonElement) || !list.contains(button)) return;
  const id = button.dataset.id;
  const action = button.dataset.action;
  if (id === undefined || action === undefined) return;

  if (action === 'ask-delete') {
    state.pendingDeleteId = id;
    render();
    focusAction('confirm-delete', id);
    return;
  }
  if (action === 'cancel-delete') {
    state.pendingDeleteId = null;
    render();
    focusAction('ask-delete', id);
    return;
  }
  if (action === 'confirm-delete') removeTransaction(id);
}

function bind(): void {
  form.addEventListener('submit', onSubmit);
  expenseRadio.addEventListener('change', onTypeChange);
  incomeRadio.addEventListener('change', onTypeChange);
  amountInput.addEventListener('input', () => clearOne(amountInput, amountError));
  categorySelect.addEventListener('change', () => clearOne(categorySelect, categoryError));
  dateInput.addEventListener('input', () => clearOne(dateInput, dateError));
  dateInput.addEventListener('change', () => clearOne(dateInput, dateError));
  descriptionInput.addEventListener('input', () => clearOne(descriptionInput, descriptionError));
  filterTypeSelect.addEventListener('change', onFilterChange);
  filterCategorySelect.addEventListener('change', onFilterChange);
  clearFiltersButton.addEventListener('click', onClearFilters);
  dismissNoticeButton.addEventListener('click', hideNotice);
  list.addEventListener('click', onListClick);
}

function init(): void {
  buildFilterCategories();
  syncCategoryOptions(false);
  dateInput.value = todayIso();
  const loaded = loadTransactions();
  state.transactions = loaded.transactions;
  if (loaded.notice) showNotice(loaded.notice);
  bind();
  render();
}

init();
