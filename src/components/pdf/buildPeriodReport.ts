import type { BudgetInterface } from '../../stores/budgetStore';
import type { ExpenseInterface } from '../../stores/expenseStore';
import type { FixedChargeInterface } from '../../stores/fixedChargeStore';
import type { IncomeInterface } from '../../stores/incomeStore';
import { getEnvelopeAllocation, calculateEnvelopeSpent, type TransferInterface } from '../../stores/transferStore';
import {
  calculateLivingAllowance,
  getNextFixedChargeDueDate,
} from '../../utils/livingAllowanceCalculator';
import { filterByPeriod, getPreviousPeriod, isInLedger, type PeriodType } from '../../utils/period';

/**
 * Données du rapport d'une période, calculées sans rendu (testable).
 * Le rapport est un relevé du grand livre (§3.1) :
 *   Reste à Vivre au début + revenus − dépenses − charges fixes − versements + retraits = Reste à Vivre
 * Les deux bornes viennent du même moteur que le Dashboard.
 */

export interface PeriodReportInput {
  period: PeriodType;
  expenses: ExpenseInterface[];
  incomes: IncomeInterface[];
  transfers: TransferInterface[];
  fixedCharges: FixedChargeInterface[];
  budgets: BudgetInterface[];
  initialBalance: number;
  ledgerStartDate?: string;
}

export interface PeriodReport {
  period: PeriodType;
  generatedAt: Date;
  isCurrent: boolean; // période en cours : le solde de fin est celui d'aujourd'hui
  opening: number;
  totals: {
    incomes: number;
    expenses: number;
    fixedCharges: number;
    deposits: number;
    withdrawals: number;
    adjustment: number; // écart résiduel avec le moteur (données anciennes), normalement 0
  };
  closing: number;
  dailyAllowance: number;
  daysElapsed: number;
  daysRemaining: number;
  categories: { name: string; spent: number; cap?: number }[];
  incomeSources: { name: string; amount: number }[];
  fixedChargeRows: { name: string; amount: number; dueDate: Date }[];
  savings: { name: string; deposited: number; withdrawn: number; balance: number; goal?: number }[];
}

const sum = (values: number[]) => values.reduce((total, v) => total + (Number(v) || 0), 0);

export const buildPeriodReport = (input: PeriodReportInput, now: Date = new Date()): PeriodReport => {
  const { period, budgets, initialBalance, ledgerStartDate } = input;
  const isCurrent = period.end >= now;
  const cutoff = isCurrent ? now : period.end;

  const inLedger = <T extends { date: string }>(items: T[]) =>
    items.filter(item => isInLedger(item.date, ledgerStartDate));
  const before = <T extends { date: string }>(items: T[], limit: Date) =>
    items.filter(item => new Date(item.date) < limit);
  const upTo = <T extends { date: string }>(items: T[]) =>
    items.filter(item => new Date(item.date) <= cutoff);

  // Solde d'ouverture : le grand livre arrêté à la veille du premier jour de la période
  const previous = getPreviousPeriod(period.startDay, period.start);
  const opening = calculateLivingAllowance(
    initialBalance,
    previous,
    before(input.incomes, period.start),
    before(input.expenses, period.start),
    before(input.transfers, period.start),
    input.fixedCharges,
    budgets,
    ledgerStartDate
  ).livingAllowance;

  // Solde de clôture : même moteur que le Dashboard
  const closingMetrics = calculateLivingAllowance(
    initialBalance,
    period,
    upTo(input.incomes),
    upTo(input.expenses),
    upTo(input.transfers),
    input.fixedCharges,
    budgets,
    ledgerStartDate
  );

  const expenses = upTo(inLedger(filterByPeriod(input.expenses, period)));
  const incomes = upTo(inLedger(filterByPeriod(input.incomes, period)));
  const savingsIds = new Set(budgets.filter(b => b.type === 'savings').map(b => b.id));
  const transfers = upTo(inLedger(filterByPeriod(input.transfers, period))).filter(t =>
    savingsIds.has(t.budgetId)
  );

  // Charges fixes dues dans la période (jamais avant le démarrage du grand livre ni la création)
  const ledgerStart = ledgerStartDate ? new Date(ledgerStartDate) : null;
  if (ledgerStart) ledgerStart.setHours(0, 0, 0, 0);
  const fixedChargeRows = input.fixedCharges
    .map(charge => {
      const created = charge.createdAt ? new Date(charge.createdAt) : null;
      if (created) created.setHours(0, 0, 0, 0);
      const anchors = [period.start, ledgerStart, created].filter(
        (d): d is Date => d !== null && !Number.isNaN(d.getTime())
      );
      const from = new Date(Math.max(...anchors.map(d => d.getTime())));
      const ended = charge.endedAt ? new Date(charge.endedAt) : null;
      const until = ended && ended < period.end ? ended : period.end;
      const dueDate = getNextFixedChargeDueDate(charge.dueDay, from, until);
      return dueDate ? { name: charge.name, amount: Number(charge.amount) || 0, dueDate } : null;
    })
    .filter((row): row is { name: string; amount: number; dueDate: Date } => row !== null)
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());

  const totals = {
    incomes: sum(incomes.map(i => i.amount)),
    expenses: sum(expenses.map(e => e.amount)),
    fixedCharges: sum(fixedChargeRows.map(r => r.amount)),
    deposits: sum(transfers.filter(t => t.direction === 'pot_to_envelope').map(t => t.amount)),
    withdrawals: sum(transfers.filter(t => t.direction === 'envelope_to_pot').map(t => t.amount)),
    adjustment: 0,
  };
  const computed =
    opening + totals.incomes - totals.expenses - totals.fixedCharges - totals.deposits + totals.withdrawals;
  const gap = closingMetrics.livingAllowance - computed;
  // Une ligne d'ajustement n'apparaît que si d'anciennes données (charge sans date de création…)
  // font diverger le relevé du moteur : on l'affiche plutôt que de le cacher.
  totals.adjustment = Math.abs(gap) >= 0.5 ? gap : 0;

  const byCategory = new Map<string, number>();
  for (const e of expenses) byCategory.set(e.budget || '', (byCategory.get(e.budget || '') ?? 0) + e.amount);
  const categories = [...byCategory.entries()]
    .map(([id, spent]) => {
      const budget = budgets.find(b => b.id === id);
      return {
        name: budget?.name ?? 'Sans catégorie',
        spent,
        cap: budget?.type === 'capped' && Number(budget.amount) > 0 ? Number(budget.amount) : undefined,
      };
    })
    .sort((a, b) => b.spent - a.spent);

  const bySource = new Map<string, number>();
  for (const i of incomes) {
    const key = i.source || i.name || 'Revenu';
    bySource.set(key, (bySource.get(key) ?? 0) + i.amount);
  }
  const incomeSources = [...bySource.entries()]
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount);

  const savings = budgets
    .filter(b => b.type === 'savings')
    .map(budget => ({
      name: budget.name,
      deposited: sum(transfers.filter(t => t.budgetId === budget.id && t.direction === 'pot_to_envelope').map(t => t.amount)),
      withdrawn: sum(transfers.filter(t => t.budgetId === budget.id && t.direction !== 'pot_to_envelope').map(t => t.amount)),
      balance:
        getEnvelopeAllocation(budget.id, budgets, upTo(input.transfers), ledgerStartDate) -
        calculateEnvelopeSpent(budget.id, upTo(input.expenses), ledgerStartDate),
      goal: Number(budget.amount) > 0 ? Number(budget.amount) : undefined,
    }))
    .filter(s => s.deposited > 0 || s.withdrawn > 0 || s.balance !== 0);

  return {
    period,
    generatedAt: now,
    isCurrent,
    opening,
    totals,
    closing: closingMetrics.livingAllowance,
    dailyAllowance: closingMetrics.dailyAllowance,
    daysElapsed: isCurrent ? period.daysElapsed : period.daysTotal,
    daysRemaining: isCurrent ? period.daysRemaining : 0,
    categories,
    incomeSources,
    fixedChargeRows,
    savings,
  };
};
