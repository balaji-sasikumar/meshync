export interface GroupMeta {
  id: string; // 'current_group'
  name: string;
  currency: string;
  members: string[];
  createdAt: number;
}

export interface SettlementRecord {
  id: string;
  from: string;
  to: string;
  amount: number;
  currency: string;
  timestamp: number;
  note?: string;
}

export type SplitType = 'EQUAL' | 'EXACT' | 'PERCENTAGE';

export interface Expense {
  id: string;
  description: string;
  amount: number;
  currency: string;
  payer: string;
  participants: string[];
  timestamp: number;
  category: string;
  note?: string;
  splitType?: SplitType;
  customSplits?: Record<string, number>; // EXACT: person -> amount; PERCENTAGE: person -> percent
}

export interface NetBalance {
  person: string;
  balance: number;
  currency: string;
}

export interface SettlementTransaction {
  id: string;
  from: string;
  to: string;
  amount: number;
  currency: string;
}

export const SUPPORTED_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'CAD'] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export const EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Travel & Transit',
  'Lodging',
  'Entertainment',
  'Utilities',
  'Shopping',
  'General'
] as const;

/**
 * Returns true if an item represents a debt settlement payment rather than an actual expense.
 */
export function isSettlementItem(expense: Partial<Expense>): boolean {
  if (!expense) return false;
  const desc = (expense.description || '').toLowerCase();
  return (
    desc.startsWith('settlement:') ||
    desc.startsWith('settlement ') ||
    desc.startsWith('settle ') ||
    expense.note === 'Debt settlement transfer' ||
    expense.category === 'Settlement'
  );
}

/** Fields that together define how a bill is split; they are merged as one unit. */
const SPLIT_FIELDS = ['amount', 'currency', 'payer', 'participants', 'splitType', 'customSplits'] as const;
const OTHER_FIELDS = ['description', 'category', 'note', 'timestamp'] as const;

const sameValue = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Merge an edit made from a possibly stale form into the latest synced version of a bill.
 *
 * `original` is the bill as it was when the edit form opened, `latest` is the current synced
 * record (another peer may have changed it meanwhile) and `edited` is what the form submits.
 * Only fields the user actually changed are taken from `edited`; everything else keeps the
 * latest value, so a concurrent change on another device (e.g. a new amount) is not silently
 * reverted by someone who only fixed the title. Split-related fields move together so the
 * result is always a consistent split.
 */
export function mergeConcurrentEdit(
  original: Omit<Expense, 'id'>,
  latest: Omit<Expense, 'id'>,
  edited: Omit<Expense, 'id'>
): Omit<Expense, 'id'> {
  const merged: Record<string, unknown> = { ...latest };
  const src = edited as unknown as Record<string, unknown>;
  const orig = original as unknown as Record<string, unknown>;
  if (SPLIT_FIELDS.some(f => !sameValue(src[f], orig[f]))) {
    for (const f of SPLIT_FIELDS) merged[f] = src[f];
  }
  for (const f of OTHER_FIELDS) {
    if (!sameValue(src[f], orig[f])) merged[f] = src[f];
  }
  return merged as unknown as Omit<Expense, 'id'>;
}
