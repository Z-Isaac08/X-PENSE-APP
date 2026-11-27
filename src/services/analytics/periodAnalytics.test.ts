import { describe, expect, it } from 'vitest';
import type { BudgetInterface } from '../../stores/budgetStore';
import type { ExpenseInterface } from '../../stores/expenseStore';
import { getCurrentPeriod } from '../../utils/period';
import { buildPeriodAnalytics, type PeriodAnalyticsInput } from './periodAnalytics';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);
const iso = (y: number, m: number, d: number) => at(y, m, d).toISOString();
const spend = (id: string, amount: number, budget: string, date: string): ExpenseInterface => ({ id, name: id, amount, budget, date });

const budgets: BudgetInterface[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id, i) => ({
  id,
  name: id.toUpperCase(),
  type: id === 'a' ? 'capped' : 'tracking',
  amount: id === 'a' ? 10000 : undefined,
  createdAt: iso(2026, 1, i + 1),
}));

// Période du 1er octobre, on est le 10 octobre (jour 10)
const base = (over: Partial<PeriodAnalyticsInput> = {}): PeriodAnalyticsInput => ({
  period: getCurrentPeriod(1, at(2026, 10, 10)),
  now: at(2026, 10, 10, 18),
  initialBalance: 100000,
  ledgerStartDate: iso(2026, 8, 1),
  expenses: [],
  incomes: [],
  transfers: [],
  fixedCharges: [],
  budgets,
  ...over,
});

describe('répartition des dépenses', () => {
  it('porte sur la période, inclut toutes les catégories et totalise 100 %', () => {
    const r = buildPeriodAnalytics(base({
      expenses: [
        spend('1', 5000, 'a', iso(2026, 10, 2)),
        spend('2', 3000, '', iso(2026, 10, 3)),
        spend('3', 2000, 'zz', iso(2026, 10, 4)), // catégorie supprimée
        spend('old', 99000, 'a', iso(2026, 9, 20)), // période précédente : exclue
      ],
    }));
    expect(r.categories.map(c => c.name)).toEqual(['A', 'Sans catégorie', 'Catégorie supprimée']);
    expect(r.categories.reduce((t, c) => t + c.share, 0)).toBeCloseTo(100);
    expect(r.categories[1].colorIndex).toBeNull(); // gris, pas une couleur de catégorie
  });

  it('au-delà de 6, regroupe le reste dans « Autres » sans perdre de montant', () => {
    const r = buildPeriodAnalytics(base({
      expenses: budgets.map((b, i) => spend(b.id, 1000 * (i + 1), b.id, iso(2026, 10, 2))),
    }));
    expect(r.categories).toHaveLength(6);
    expect(r.categories[r.categories.length - 1]?.name).toBe('Autres');
    expect(r.categories.reduce((t, c) => t + c.total, 0)).toBe(r.expenses.total);
  });

  it('la couleur suit la catégorie, pas son rang', () => {
    const one = buildPeriodAnalytics(base({ expenses: [spend('1', 9000, 'c', iso(2026, 10, 2)), spend('2', 1000, 'b', iso(2026, 10, 2))] }));
    const two = buildPeriodAnalytics(base({ expenses: [spend('1', 1000, 'c', iso(2026, 10, 2)), spend('2', 9000, 'b', iso(2026, 10, 2))] }));
    const color = (r: ReturnType<typeof buildPeriodAnalytics>, key: string) => r.categories.find(c => c.key === key)?.colorIndex;
    expect(color(one, 'c')).toBe(color(two, 'c'));
  });
});

describe('comparaisons et métriques', () => {
  it('compare aux mêmes jours de la période précédente', () => {
    const r = buildPeriodAnalytics(base({
      expenses: [
        spend('now', 6000, '', iso(2026, 10, 5)),
        spend('prevEarly', 3000, '', iso(2026, 9, 5)), // jour 5 : compté
        spend('prevLate', 50000, '', iso(2026, 9, 25)), // jour 25 : hors des 10 premiers jours
      ],
    }));
    expect(r.expenses.previous).toBe(3000);
    expect(r.expenses.change).toBeCloseTo(100);
  });

  it('pas de tendance sans référence (pas de « +100 % » fictif)', () => {
    const r = buildPeriodAnalytics(base({ expenses: [spend('1', 6000, '', iso(2026, 10, 5))] }));
    expect(r.expenses.change).toBeNull();
  });

  it('taux d’épargne = versements nets de la période / revenus de la période', () => {
    const r = buildPeriodAnalytics(base({
      budgets: [...budgets, { id: 'pc', name: 'PC', type: 'savings', amount: 100000 }],
      incomes: [{ id: 'i', source: 'Bourse', amount: 50000, date: iso(2026, 10, 3) }],
      transfers: [
        { id: 't1', amount: 10000, direction: 'pot_to_envelope', budgetId: 'pc', date: iso(2026, 10, 4) },
        { id: 't2', amount: 2500, direction: 'envelope_to_pot', budgetId: 'pc', date: iso(2026, 10, 6) },
      ],
    }));
    expect(r.savings.net).toBe(7500);
    expect(r.savings.rate).toBeCloseTo(15);
  });

  it('plafonds de la période et rythme', () => {
    const r = buildPeriodAnalytics(base({ expenses: [spend('1', 12000, 'a', iso(2026, 10, 2))] }));
    expect(r.caps).toEqual([{ id: 'a', name: 'A', cap: 10000, spent: 12000 }]);
    expect(r.pace.perDay).toBe(1200); // 12 000 sur 10 jours
    expect(r.pace.recommended).not.toBeNull();
  });

  it('ignore les données d’avant le grand livre et ne remonte pas avant lui', () => {
    const r = buildPeriodAnalytics(base({
      ledgerStartDate: iso(2026, 9, 15),
      expenses: [spend('v1', 40000, '', iso(2026, 8, 10)), spend('1', 1000, '', iso(2026, 10, 2))],
    }));
    expect(r.trend.map(t => t.label)).toHaveLength(2); // sept. et oct. seulement
    expect(r.average.periods).toBe(1);
  });

  it('cumul jour par jour avec la ligne de rythme', () => {
    const r = buildPeriodAnalytics(base({ expenses: [spend('1', 3000, '', iso(2026, 10, 2))] }));
    expect(r.cumulative).toHaveLength(10);
    expect(r.cumulative[0].spent).toBe(0);
    expect(r.cumulative[9].spent).toBe(3000);
    expect(r.cumulative[9].budget).not.toBeNull();
  });
});
