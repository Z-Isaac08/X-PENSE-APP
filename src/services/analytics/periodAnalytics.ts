import type { BudgetInterface } from '../../stores/budgetStore';
import type { ExpenseInterface } from '../../stores/expenseStore';
import type { FixedChargeInterface } from '../../stores/fixedChargeStore';
import type { IncomeInterface } from '../../stores/incomeStore';
import type { TransferInterface } from '../../stores/transferStore';
import { calculateLivingAllowance, type HealthZone } from '../../utils/livingAllowanceCalculator';
import {
  filterByPeriod,
  formatPeriodShortLabel,
  getCurrentPeriod,
  getDayIndexInPeriod,
  getPreviousPeriod,
  isInLedger,
  type PeriodType,
} from '../../utils/period';

/**
 * Toutes les métriques de la page Analyses pour UNE période budgétaire (§3).
 * Fonction pure : mêmes données, même résultat, testable sans interface.
 * Seules les opérations du grand livre comptent (avant son démarrage : ancienne version).
 */

export interface PeriodAnalyticsInput {
  period: PeriodType;
  now: Date;
  initialBalance: number;
  ledgerStartDate?: string;
  expenses: ExpenseInterface[];
  incomes: IncomeInterface[];
  transfers: TransferInterface[];
  fixedCharges: FixedChargeInterface[];
  budgets: BudgetInterface[];
}

export interface Comparison {
  total: number;
  previous: number | null; // même nombre de jours de la période précédente ; null si rien à comparer
  change: number | null; // en %, null si pas de référence
}

export interface CategorySlice {
  key: string;
  name: string;
  total: number;
  share: number; // % du total de la période
  colorIndex: number | null; // 0-5 = --chart-1..6 ; null = gris (« Sans catégorie », « Autres »)
}

export interface PeriodAnalytics {
  isCurrent: boolean;
  daysCounted: number; // jours écoulés (période en cours) ou jours de la période (terminée)
  expenses: Comparison;
  incomes: Comparison;
  pace: { perDay: number; recommended: number | null; zone: HealthZone | null };
  savings: { net: number; rate: number | null };
  average: { perPeriod: number | null; periods: number };
  caps: { id: string; name: string; spent: number; cap: number }[];
  categories: CategorySlice[];
  trend: { label: string; expenses: number; incomes: number }[];
  cumulative: { label: string; spent: number; budget: number | null }[];
}

const MAX_SLICES = 6;
const sum = (items: { amount: number }[]) => items.reduce((total, i) => total + (Number(i.amount) || 0), 0);

const compare = (total: number, previous: number | null): Comparison => ({
  total,
  previous,
  change: previous && previous > 0 ? ((total - previous) / previous) * 100 : null,
});

export const buildPeriodAnalytics = (input: PeriodAnalyticsInput): PeriodAnalytics => {
  const { period, now, budgets, ledgerStartDate } = input;
  const ledger = <T extends { date: string }>(items: T[]) => items.filter(i => isInLedger(i.date, ledgerStartDate));
  const expenses = ledger(input.expenses);
  const incomes = ledger(input.incomes);
  const transfers = ledger(input.transfers);
  const ledgerStart = ledgerStartDate ? new Date(ledgerStartDate) : null;

  const isCurrent = period.start <= now && now <= period.end;
  const daysCounted = isCurrent ? period.daysElapsed : period.daysTotal;
  const inPeriod = <T extends { date: string }>(items: T[]) =>
    filterByPeriod(items, period).filter(i => new Date(i.date) <= (isCurrent ? now : period.end));

  // Comparaison à jours égaux : le 8e jour d'une période se compare aux 8 premiers jours de la précédente
  const previous = getPreviousPeriod(period.startDay, period.start);
  const hasPrevious = !ledgerStart || previous.end >= ledgerStart;
  const previousSlice = <T extends { date: string }>(items: T[]) =>
    filterByPeriod(items, previous).filter(i => getDayIndexInPeriod(new Date(i.date), previous) <= daysCounted);

  const periodExpenses = inPeriod(expenses);
  const periodIncomes = inPeriod(incomes);
  const expensesTotal = sum(periodExpenses);
  const incomesTotal = sum(periodIncomes);

  // Rythme (§3.3) et zone (§3.4) : uniquement pour la période en cours, avec le moteur du Dashboard
  const metrics = isCurrent
    ? calculateLivingAllowance(
        input.initialBalance,
        period,
        input.incomes,
        input.expenses,
        input.transfers,
        input.fixedCharges,
        budgets,
        ledgerStartDate
      )
    : null;

  // Épargne nette de la période : versements − retraits vers le pot
  const savingsIds = new Set(budgets.filter(b => b.type === 'savings').map(b => b.id));
  const periodTransfers = inPeriod(transfers).filter(t => savingsIds.has(t.budgetId));
  const net =
    sum(periodTransfers.filter(t => t.direction === 'pot_to_envelope')) -
    sum(periodTransfers.filter(t => t.direction === 'envelope_to_pot'));

  // Moyenne des périodes terminées depuis le démarrage du grand livre (la période en cours est incomplète)
  const completed: PeriodType[] = [];
  let cursor = getPreviousPeriod(period.startDay, getCurrentPeriod(period.startDay, now).start);
  for (let i = 0; i < 24 && (!ledgerStart || cursor.end >= ledgerStart); i++) {
    completed.push(cursor);
    if (!ledgerStart && filterByPeriod(expenses, cursor).length === 0 && i > 0) break;
    cursor = getPreviousPeriod(period.startDay, cursor.start);
  }
  const averagePerPeriod = completed.length
    ? completed.reduce((total, p) => total + sum(filterByPeriod(expenses, p)), 0) / completed.length
    : null;

  // Plafonds de la période (hors anciens budgets « charge fixe »)
  const caps = budgets
    .filter(b => b.type === 'capped' && !b.isFixedCharge && Number(b.amount) > 0)
    .map(b => ({ id: b.id, name: b.name, cap: Number(b.amount), spent: sum(periodExpenses.filter(e => e.budget === b.id)) }))
    .sort((a, b) => b.spent / b.cap - a.spent / a.cap);

  // Répartition : couleur stable par catégorie (ordre de création), jamais par rang
  const stableOrder = [...budgets]
    .filter(b => b.type !== 'savings')
    .sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''))
    .map(b => b.id);
  const byKey = new Map<string, number>();
  for (const e of periodExpenses) byKey.set(e.budget || '', (byKey.get(e.budget || '') ?? 0) + (Number(e.amount) || 0));
  const sorted = [...byKey.entries()].sort((a, b) => b[1] - a[1]);
  const slice = (key: string, total: number): CategorySlice => {
    const budget = budgets.find(b => b.id === key);
    const order = stableOrder.indexOf(key);
    return {
      key,
      name: key === '' ? 'Sans catégorie' : (budget?.name ?? 'Catégorie supprimée'),
      total,
      share: expensesTotal > 0 ? (total / expensesTotal) * 100 : 0,
      colorIndex: budget && order >= 0 ? order % MAX_SLICES : null,
    };
  };
  const categories =
    sorted.length > MAX_SLICES
      ? [
          ...sorted.slice(0, MAX_SLICES - 1).map(([k, t]) => slice(k, t)),
          {
            key: '__autres',
            name: 'Autres',
            total: sorted.slice(MAX_SLICES - 1).reduce((total, [, t]) => total + t, 0),
            share: 0,
            colorIndex: null,
          },
        ].map(s => (s.key === '__autres' ? { ...s, share: expensesTotal > 0 ? (s.total / expensesTotal) * 100 : 0 } : s))
      : sorted.map(([k, t]) => slice(k, t));

  // Tendance : les 6 dernières périodes jusqu'à la période choisie, depuis le démarrage du grand livre
  const trend: PeriodAnalytics['trend'] = [];
  let p: PeriodType = period;
  for (let i = 0; i < 6 && (!ledgerStart || p.end >= ledgerStart); i++) {
    trend.unshift({ label: formatPeriodShortLabel(p), expenses: sum(filterByPeriod(expenses, p)), incomes: sum(filterByPeriod(incomes, p)) });
    p = getPreviousPeriod(period.startDay, p.start);
  }

  // Cumul jour par jour, avec la ligne du rythme qui épuiserait le Reste à Vivre en fin de période
  const totalAvailable = metrics ? expensesTotal + Math.max(0, metrics.livingAllowance) : null;
  const cumulative: PeriodAnalytics['cumulative'] = [];
  let running = 0;
  for (let day = 1; day <= daysCounted; day++) {
    running += sum(periodExpenses.filter(e => getDayIndexInPeriod(new Date(e.date), period) === day));
    const date = new Date(period.start);
    date.setDate(date.getDate() + day - 1);
    cumulative.push({
      label: date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }),
      spent: running,
      budget: totalAvailable !== null ? (totalAvailable * day) / period.daysTotal : null,
    });
  }

  return {
    isCurrent,
    daysCounted,
    expenses: compare(expensesTotal, hasPrevious ? sum(previousSlice(expenses)) : null),
    incomes: compare(incomesTotal, hasPrevious ? sum(previousSlice(incomes)) : null),
    pace: {
      perDay: daysCounted > 0 ? expensesTotal / daysCounted : 0,
      recommended: metrics ? metrics.dailyAllowance : null,
      zone: metrics ? metrics.healthZone : null,
    },
    savings: { net, rate: incomesTotal > 0 ? (net / incomesTotal) * 100 : null },
    average: { perPeriod: averagePerPeriod, periods: completed.length },
    caps,
    categories,
    trend,
    cumulative,
  };
};
