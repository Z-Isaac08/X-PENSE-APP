import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const memory = new Map<string, string>();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => memory.get(k) ?? null,
    setItem: (k: string, v: string) => memory.set(k, v),
    removeItem: (k: string) => memory.delete(k),
  };
});
vi.mock('../../firebase', () => ({}));

import type { BudgetInterface } from '../../stores/budgetStore';
import type { FixedChargeInterface } from '../../stores/fixedChargeStore';
import type { TransferInterface } from '../../stores/transferStore';
import { getCurrentPeriod } from '../../utils/period';
import { buildPeriodReport, type PeriodReportInput } from './buildPeriodReport';

const iso = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).toISOString();
const budgets: BudgetInterface[] = [
  { id: 'fun', name: 'Loisirs', type: 'capped', amount: 20000 },
  { id: 'pc', name: 'Ordinateur', type: 'savings', amount: 200000 },
];
const t = (id: string, amount: number, direction: TransferInterface['direction'], date: string): TransferInterface => ({
  id, amount, direction, budgetId: 'pc', date,
});
const rent: FixedChargeInterface = { id: 'rent', name: 'Loyer', amount: 30000, dueDay: 10, createdAt: iso(2026, 8, 1) };
const phone: FixedChargeInterface = {
  id: 'phone', name: 'Forfait', amount: 5000, dueDay: 20, createdAt: iso(2026, 8, 1), endedAt: iso(2026, 9, 15),
};

const input = (period = getCurrentPeriod(5, new Date(2026, 8, 12))): PeriodReportInput => ({
  period,
  initialBalance: 100000,
  ledgerStartDate: iso(2026, 8, 1),
  budgets,
  fixedCharges: [rent, phone],
  incomes: [
    { id: 'i1', source: 'Bourse', amount: 50000, date: iso(2026, 8, 20) }, // previous period
    { id: 'i2', source: 'Salaire', amount: 85000, date: iso(2026, 9, 6) },
  ],
  expenses: [
    { id: 'e1', name: 'Ciné', amount: 25000, budget: 'fun', date: iso(2026, 9, 7) },
    { id: 'e2', name: 'Courses', amount: 4000, budget: '', date: iso(2026, 9, 8) },
    { id: 'e3', name: 'Ancien', amount: 9000, budget: '', date: iso(2026, 8, 25) },
  ],
  transfers: [t('t1', 10000, 'pot_to_envelope', iso(2026, 9, 6)), t('t2', 4000, 'envelope_to_pot', iso(2026, 9, 9))],
});

describe('buildPeriodReport', () => {
  it('opening + movements = closing, with no adjustment line', () => {
    const r = buildPeriodReport(input(), new Date(2026, 8, 12, 18));
    const { incomes, expenses, fixedCharges, deposits, withdrawals, adjustment } = r.totals;
    expect(adjustment).toBe(0);
    expect(r.opening + incomes - expenses - fixedCharges - deposits + withdrawals).toBe(r.closing);
    // 100 000 + 50 000 − 9 000 − (loyer août 30 000 + forfait août 5 000) = 106 000
    expect(r.opening).toBe(106000);
    expect(incomes).toBe(85000);
    expect(expenses).toBe(29000);
    expect(fixedCharges).toBe(30000); // forfait arrêté le 15 sept., avant son échéance du 20
    expect(r.closing).toBe(106000 + 85000 - 29000 - 30000 - 10000 + 4000);
  });

  it('flags an overspent cap and keeps uncategorised expenses', () => {
    const r = buildPeriodReport(input(), new Date(2026, 8, 12, 18));
    expect(r.categories[0]).toEqual({ name: 'Loisirs', spent: 25000, cap: 20000 });
    expect(r.categories.find(c => c.name === 'Sans catégorie')?.spent).toBe(4000);
  });

  it('lists savings movements and the balance', () => {
    const r = buildPeriodReport(input(), new Date(2026, 8, 12, 18));
    expect(r.savings).toEqual([{ name: 'Ordinateur', deposited: 10000, withdrawn: 4000, balance: 6000, goal: 200000 }]);
  });

  it('a past period closes at its last day', () => {
    const past = getCurrentPeriod(5, new Date(2026, 7, 10)); // 5 Aug - 4 Sept
    const r = buildPeriodReport(input(past), new Date(2026, 8, 12, 18));
    expect(r.isCurrent).toBe(false);
    expect(r.daysRemaining).toBe(0);
    expect(r.totals.adjustment).toBe(0);
    expect(r.closing).toBe(106000);
  });
});
