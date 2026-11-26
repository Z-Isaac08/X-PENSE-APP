import { beforeEach, describe, expect, it, vi } from 'vitest';

const firestore = vi.hoisted(() => {
  const memory = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => memory.set(k, v),
    removeItem: (k: string) => memory.delete(k),
  };
  let id = 0;
  return {
    addDoc: vi.fn(async () => ({ id: `n${++id}` })),
    getDocs: vi.fn(async () => ({ empty: true, docs: [] })),
  };
});

vi.mock('../../firebase', () => ({
  db: {},
  doc: vi.fn(),
  collection: vi.fn(),
  query: vi.fn(),
  where: vi.fn(),
  limit: vi.fn(),
  orderBy: vi.fn(),
  addDoc: firestore.addDoc,
  getDocs: firestore.getDocs,
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
}));

import type { BudgetInterface } from '../../stores/budgetStore';
import type { ExpenseInterface } from '../../stores/expenseStore';
import type { FixedChargeInterface } from '../../stores/fixedChargeStore';
import { useNotificationStore } from '../../stores/notificationStore';
import {
  computeHighExpenseCandidate,
  computeNotificationCandidates,
  getLastWorkingDay,
  notifyIfHighExpense,
  runNotificationEngine,
  type EngineInput,
} from './notificationEngine';
import { getCurrentPeriod } from '../../utils/period';

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);
const iso = (y: number, m: number, d: number) => at(y, m, d).toISOString();

const fun: BudgetInterface = { id: 'fun', name: 'Loisirs', type: 'capped', amount: 10000 };
const spend = (amount: number, date = iso(2026, 10, 10), budget = 'fun'): ExpenseInterface => ({
  id: `e${amount}${date}`,
  name: 'x',
  amount,
  budget,
  date,
});

const input = (over: Partial<EngineInput>): EngineInput => ({
  now: at(2026, 10, 12),
  startDay: 1,
  initialBalance: 100000,
  expenses: [],
  incomes: [],
  budgets: [fun],
  transfers: [],
  fixedCharges: [],
  ...over,
});

const keys = (i: EngineInput) => computeNotificationCandidates(i).map(c => c.dedupeKey);

describe('capped budget alerts (D3)', () => {
  it('80 %, 90 % and overspend each have their own key', () => {
    expect(keys(input({ expenses: [spend(8500)] }))).toEqual(['[Budget-80-fun-2026-10-1]']);
    expect(keys(input({ expenses: [spend(9500)] }))).toEqual(['[Budget-90-fun-2026-10-1]']);
    const over = computeNotificationCandidates(input({ expenses: [spend(12000)] }));
    expect(over[0].dedupeKey).toBe('[Budget-over-fun-2026-10-1]');
    expect(over[0].actionLabel).toBe('Augmenter le plafond');
    expect(over[0].actionUrl).toBe('/h/budgets/fun?edit=1');
  });

  it('ignores expenses from another period', () => {
    expect(keys(input({ expenses: [spend(9500, iso(2026, 9, 20))] }))).toEqual([]);
  });

  it('messages contain no technical tag and no emoji', () => {
    const [c] = computeNotificationCandidates(input({ expenses: [spend(12000)] }));
    expect(c.message).not.toMatch(/\[|\p{Extended_Pictographic}/u);
  });
});

describe('fixed charge reminder', () => {
  const rent: FixedChargeInterface = { id: 'rent', name: 'Loyer', amount: 30000, dueDay: 2 };

  it('fires 3 days before a due date in the next month', () => {
    const [c] = computeNotificationCandidates(
      input({ now: at(2026, 9, 29), budgets: [], fixedCharges: [rent] })
    );
    expect(c.category).toBe('fixed_charge_reminder');
    expect(c.message).toContain('dans 3 jours');
    expect(c.dedupeKey).toBe('[FixedCharge-J3-rent-2026-10-1]');
  });

  it('is skipped when paid for that period', () => {
    const paid = { ...rent, paidPeriods: ['2026-10-01'] };
    expect(keys(input({ now: at(2026, 9, 29), budgets: [], fixedCharges: [paid] }))).toEqual([]);
  });

  it('a payment from a previous period does not silence the next one', () => {
    const paid = { ...rent, paidPeriods: ['2026-09-01'] };
    expect(keys(input({ now: at(2026, 9, 29), budgets: [], fixedCharges: [paid] }))).toHaveLength(1);
  });

  it('nothing when the due date is more than 3 days away', () => {
    expect(keys(input({ now: at(2026, 9, 25), budgets: [], fixedCharges: [rent] }))).toEqual([]);
  });
});

describe('period summary', () => {
  it('last working day skips the weekend', () => {
    // 31 Oct 2026 is a Saturday
    expect(getLastWorkingDay(getCurrentPeriod(1, at(2026, 10, 12)))).toEqual(new Date(2026, 9, 30));
  });

  it('fires on the last working day with the real Reste à Vivre', () => {
    const candidates = computeNotificationCandidates(
      input({ now: at(2026, 10, 30), budgets: [], expenses: [spend(20000, iso(2026, 10, 5), '')] })
    );
    const summary = candidates.find(c => c.category === 'weekly_summary');
    expect(summary?.dedupeKey).toBe('[PeriodSummary-2026-10-1]');
    expect(summary?.message).toContain('80 000'); // 100 000 − 20 000
  });

  it('not before the last working day', () => {
    expect(keys(input({ now: at(2026, 10, 29), budgets: [] }))).toEqual([]);
  });

  it('catch-up summary for the previous period early in the next one', () => {
    const candidates = computeNotificationCandidates(
      input({ now: at(2026, 11, 3), budgets: [], expenses: [spend(5000, iso(2026, 10, 20), '')] })
    );
    expect(candidates.map(c => c.dedupeKey)).toEqual(['[PeriodSummary-2026-10-1]']);
  });

  it('no catch-up for a period before the ledger started', () => {
    const candidates = computeNotificationCandidates(
      input({
        now: at(2026, 11, 3),
        budgets: [],
        ledgerStartDate: iso(2026, 11, 1),
        expenses: [spend(5000, iso(2026, 10, 20), '')],
      })
    );
    expect(candidates).toEqual([]);
  });
});

describe('high expense', () => {
  it('works without a category, based on period income', () => {
    expect(computeHighExpenseCandidate(spend(3000), undefined, 10000)?.dedupeKey).toBe(
      `[HighExpense-${spend(3000).id}]`
    );
    expect(computeHighExpenseCandidate(spend(1000), undefined, 10000)).toBeNull();
  });
});

describe('writing', () => {
  beforeEach(() => {
    firestore.addDoc.mockClear();
    useNotificationStore.setState({ notifications: [], loaded: true });
  });

  it('does nothing until notifications are loaded', async () => {
    useNotificationStore.setState({ loaded: false });
    await notifyIfHighExpense('u', spend(5000), undefined, 10000);
    expect(firestore.addDoc).not.toHaveBeenCalled();
  });

  it('skips a key already present (new field or legacy tag in the message)', async () => {
    const e = spend(5000);
    useNotificationStore.setState({
      notifications: [
        { id: 'old', message: `Ancien texte [HighExpense-${e.id}]`, type: 'expense', date: '', read: false },
      ],
    });
    await notifyIfHighExpense('u', e, undefined, 10000);
    expect(firestore.addDoc).not.toHaveBeenCalled();
  });

  it('concurrent runs create each notification once', async () => {
    const expenses = [spend(12000, new Date().toISOString())];
    await Promise.all([
      runNotificationEngine('u', expenses, [], [fun]),
      runNotificationEngine('u', expenses, [], [fun]),
    ]);
    const written = useNotificationStore
      .getState()
      .notifications.filter(n => n.dedupeKey?.startsWith('[Budget-over-fun'));
    expect(written).toHaveLength(1);
  });
});
