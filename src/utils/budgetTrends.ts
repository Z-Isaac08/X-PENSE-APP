import type { ExpenseInterface } from '../stores/expenseStore';
import { filterByPeriod, getPeriodAt, type PeriodType } from './period';

const totalFor = (budgetId: string, expenses: ExpenseInterface[], period: PeriodType) =>
  filterByPeriod(
    expenses.filter(e => e.budget === budgetId),
    period
  ).reduce((sum, e) => sum + (e.amount || 0), 0);

/**
 * Tendance d'une catégorie de suivi, par période budgétaire (§3.2) :
 * la période analysée (celle qui contient `referenceDate`) comparée à la précédente
 * et à la moyenne des 3 périodes précédentes.
 */
export const calculateTrackingTrend = (
  budgetId: string,
  expenses: ExpenseInterface[],
  startDay: number,
  referenceDate: Date = new Date()
): {
  currentMonth: number;
  previousMonth: number;
  average3Months: number;
  variation: number;
  trend: 'up' | 'down' | 'stable';
} => {
  const currentTotal = totalFor(budgetId, expenses, getPeriodAt(startDay, 0, referenceDate));
  const previousTotals = [-1, -2, -3].map(offset =>
    totalFor(budgetId, expenses, getPeriodAt(startDay, offset, referenceDate))
  );
  const previousTotal = previousTotals[0];
  const average3Months = previousTotals.reduce((sum, v) => sum + v, 0) / previousTotals.length;

  const variation =
    previousTotal > 0
      ? ((currentTotal - previousTotal) / previousTotal) * 100
      : currentTotal > 0
        ? 100
        : 0;

  const trend: 'up' | 'down' | 'stable' =
    Math.abs(variation) < 10 ? 'stable' : variation > 0 ? 'up' : 'down';

  return {
    currentMonth: currentTotal,
    previousMonth: previousTotal,
    average3Months,
    variation,
    trend,
  };
};
