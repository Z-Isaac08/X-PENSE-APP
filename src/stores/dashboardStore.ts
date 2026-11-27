import { create } from 'zustand';
import { getCurrentPeriod, isDateInPeriod, isInLedger } from '../utils/period';
import { useBudgetStore } from './budgetStore';
import { useExpenseStore } from './expenseStore';
import { usePreferencesStore } from './preferencesStore';
import { useTransferStore } from './transferStore';

/**
 * Usage d'une catégorie sur la période en cours (Accueil, Budgets, page d'une catégorie).
 * Les métriques de la page Analyses sont calculées par services/analytics/periodAnalytics.
 */
export interface DashboardStore {
  getBudgetUsage: (budgetId: string) => {
    spent: number;
    remaining: number;
    percentage: number;
  };
}

export const useDashboardStore = create<DashboardStore>(() => ({
  getBudgetUsage: budgetId => {
    const budgets = useBudgetStore.getState().budgets;
    const expenses = useExpenseStore.getState().expenses;
    const transferStore = useTransferStore.getState();

    const budget = budgets.find(b => b.id === budgetId);
    if (!budget) return { spent: 0, remaining: 0, percentage: 0 };

    const { fiscalMonthStart, ledgerStartDate } = usePreferencesStore.getState();
    const currentPeriod = getCurrentPeriod(fiscalMonthStart || 1);
    const periodExpenses = expenses.filter(
      expense =>
        isDateInPeriod(new Date(expense.date), currentPeriod) &&
        isInLedger(expense.date, ledgerStartDate)
    );

    // Logique pour les cagnottes ÉPARGNE
    if (budget.type === 'savings') {
      const currentSaved = Math.max(0, transferStore.getEnvelopeBalance(budget.id, expenses));
      const goal = budget.amount || 0;
      const percentage = goal === 0 ? 0 : (currentSaved / goal) * 100;

      return {
        spent: currentSaved,
        remaining: Math.max(0, goal - currentSaved),
        percentage: Math.min(100, percentage),
      };
    }

    // Catégorie tracking : pas de limite
    if (budget.type === 'tracking') {
      const spent = periodExpenses
        .filter(expense => expense.budget === budget.id)
        .reduce((sum, exp) => sum + (exp.amount || 0), 0);
      return { spent, remaining: 0, percentage: 0 };
    }

    const spent = periodExpenses
      .filter(expense => expense.budget === budget.id)
      .reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0);
    const limit = Number(budget.amount) || 0;
    const remaining = limit - spent;
    const percentage = limit > 0 ? (spent / limit) * 100 : spent > 0 ? 100 : 0;

    return { spent, remaining, percentage };
  },
}));
