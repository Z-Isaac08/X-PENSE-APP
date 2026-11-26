import { create } from 'zustand';
import {
  filterByPeriod,
  formatPeriodShortLabel,
  getCurrentPeriod,
  getDayIndexInPeriod,
  getPeriodForDate,
  getPeriodKey,
  getPreviousPeriod,
  isDateInPeriod,
  type PeriodType,
} from '../utils/period';
import { useBudgetStore, type BudgetInterface } from './budgetStore';
import { useExpenseStore } from './expenseStore';
import { useIncomeStore } from './incomeStore';
import { usePreferencesStore } from './preferencesStore';
import { useTransferStore } from './transferStore';

export interface DashboardStore {
  getTotalExpenses: () => number;
  getTotalIncomes: () => number;
  getTopBudgets: () => BudgetInterface[];
  getTopExpensesCategories: () => { budget: string; total: number }[];
  getBudgetUsage: (budgetId: string) => {
    spent: number;
    remaining: number;
    percentage: number;
  };
  getMonthlyReport: () => {
    month: string;
    totalExpenses: number;
    totalIncomes: number;
  }[];
  getTotalTransactions: () => number;
  // New KPIs
  getSavingsRate: () => number;
  getMonthlyAverageSpending: () => number;
  getBudgetUtilizationRate: () => number;
  getExpenseGrowthRate: () => number;
  getCurrentMonthData: () => {
    expenses: number;
    incomes: number;
    balance: number;
    transactions: number;
  };
  getPreviousMonthData: () => {
    expenses: number;
    incomes: number;
    balance: number;
    transactions: number;
  };
  getMonthlyComparison: () => {
    expenses: { current: number; previous: number; change: number };
    incomes: { current: number; previous: number; change: number };
    balance: { current: number; previous: number; change: number };
  };
  getDailyExpenses: () => { day: number; label: string; amount: number }[];
  getCurrentUserPeriod: () => PeriodType;
}

const getStartDay = () => usePreferencesStore.getState().fiscalMonthStart || 1;

const summarize = (period: PeriodType) => {
  const expenses = filterByPeriod(useExpenseStore.getState().expenses, period);
  const incomes = filterByPeriod(useIncomeStore.getState().incomes, period);
  const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const totalIncomes = incomes.reduce((sum, i) => sum + (i.amount || 0), 0);
  return {
    expenses: totalExpenses,
    incomes: totalIncomes,
    balance: totalIncomes - totalExpenses,
    transactions: expenses.length + incomes.length,
  };
};

export const useDashboardStore = create<DashboardStore>(() => ({
  getCurrentUserPeriod: () => getCurrentPeriod(getStartDay()),

  getTotalExpenses: () => {
    const expenses = useExpenseStore.getState().expenses;
    return expenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);
  },

  getTotalIncomes: () => {
    const incomes = useIncomeStore.getState().incomes;
    return incomes.reduce((sum, inc) => sum + (inc.amount || 0), 0);
  },

  getTopBudgets: () => {
    const budgets = useBudgetStore.getState().budgets;
    return [...budgets].sort((a, b) => (b.amount || 0) - (a.amount || 0)).slice(0, 5);
  },

  getTopExpensesCategories: () => {
    const expenses = useExpenseStore.getState().expenses;
    const budgets = useBudgetStore.getState().budgets;

    const categoryMap: Record<string, number> = {};
    expenses.forEach(exp => {
      const budgetKey = exp.budget || 'uncategorized';
      categoryMap[budgetKey] = (categoryMap[budgetKey] || 0) + (exp.amount || 0);
    });

    return Object.entries(categoryMap)
      .map(([budgetId, total]) => {
        const budget = budgets.find(b => b.id === budgetId);
        return {
          budget: budget ? budget.name : budgetId === 'uncategorized' ? 'Dépense libre' : 'Inconnu',
          total,
        };
      })
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  },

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
        (!ledgerStartDate || new Date(expense.date) >= new Date(ledgerStartDate))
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

  // Totaux par période budgétaire (pas par mois calendaire), dans l'ordre chronologique
  getMonthlyReport: () => {
    const startDay = getStartDay();
    const reportMap = new Map<
      string,
      { period: PeriodType; totalExpenses: number; totalIncomes: number }
    >();

    const add = (date: string, field: 'totalExpenses' | 'totalIncomes', amount: number) => {
      const period = getPeriodForDate(startDay, date);
      const key = getPeriodKey(period);
      const entry = reportMap.get(key) || { period, totalExpenses: 0, totalIncomes: 0 };
      entry[field] += amount || 0;
      reportMap.set(key, entry);
    };

    useExpenseStore.getState().expenses.forEach(exp => add(exp.date, 'totalExpenses', exp.amount));
    useIncomeStore.getState().incomes.forEach(inc => add(inc.date, 'totalIncomes', inc.amount));

    return [...reportMap.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, { period, totalExpenses, totalIncomes }]) => ({
        month: formatPeriodShortLabel(period),
        totalExpenses,
        totalIncomes,
      }));
  },

  getTotalTransactions: () => {
    const expenses = useExpenseStore.getState().expenses;
    const incomes = useIncomeStore.getState().incomes;
    return expenses.length + incomes.length;
  },

  getSavingsRate: () => {
    const incomes = useIncomeStore.getState().incomes;
    const expenses = useExpenseStore.getState().expenses;
    const totalIncomes = incomes.reduce((sum, inc) => sum + (inc.amount || 0), 0);
    const totalExpenses = expenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);

    if (totalIncomes === 0) return 0;
    return Math.max(0, ((totalIncomes - totalExpenses) / totalIncomes) * 100);
  },

  getMonthlyAverageSpending: () => {
    const expenses = useExpenseStore.getState().expenses;
    if (expenses.length === 0) return 0;

    const startDay = getStartDay();
    const monthlyTotals: Record<string, number> = {};
    expenses.forEach(exp => {
      const periodKey = getPeriodKey(getPeriodForDate(startDay, exp.date));
      monthlyTotals[periodKey] = (monthlyTotals[periodKey] || 0) + (exp.amount || 0);
    });

    const months = Object.keys(monthlyTotals);
    if (months.length === 0) return 0;

    const totalSpending = Object.values(monthlyTotals).reduce((sum, amount) => sum + amount, 0);
    return totalSpending / months.length;
  },

  getBudgetUtilizationRate: () => {
    const budgets = useBudgetStore.getState().budgets;
    // Les plafonds valent pour la période en cours (§5.3)
    const expenses = filterByPeriod(
      useExpenseStore.getState().expenses,
      getCurrentPeriod(getStartDay())
    );
    const transfers = useTransferStore.getState().transfers;

    if (budgets.length === 0) return 0;

    let totalBudget = 0;
    let totalProgress = 0;

    budgets.forEach(budget => {
      if (budget.type === 'capped' && budget.amount) {
        totalBudget += budget.amount;
        const budgetExpenses = expenses
          .filter(exp => exp.budget === budget.id)
          .reduce((sum, exp) => sum + (exp.amount || 0), 0);
        totalProgress += budgetExpenses;
      }
      if (budget.type === 'savings' && budget.amount) {
        totalBudget += budget.amount;
        const deposits = transfers
          .filter(t => t.budgetId === budget.id && t.direction === 'pot_to_envelope')
          .reduce((sum, t) => sum + (t.amount || 0), 0);
        const withdrawals = transfers
          .filter(t => t.budgetId === budget.id && t.direction === 'envelope_to_pot')
          .reduce((sum, t) => sum + (t.amount || 0), 0);
        totalProgress += Math.max(0, deposits - withdrawals);
      }
    });

    if (totalBudget === 0) return 0;
    return Math.min(100, (totalProgress / totalBudget) * 100);
  },

  getExpenseGrowthRate: (): number => {
    const current = useDashboardStore.getState().getCurrentMonthData();
    const previous = useDashboardStore.getState().getPreviousMonthData();

    if (previous.expenses === 0) return current.expenses > 0 ? 100 : 0;
    return ((current.expenses - previous.expenses) / previous.expenses) * 100;
  },

  getCurrentMonthData: () => summarize(getCurrentPeriod(getStartDay())),

  getPreviousMonthData: () => summarize(getPreviousPeriod(getStartDay())),

  getMonthlyComparison: (): {
    expenses: { current: number; previous: number; change: number };
    incomes: { current: number; previous: number; change: number };
    balance: { current: number; previous: number; change: number };
  } => {
    const current = useDashboardStore.getState().getCurrentMonthData();
    const previous = useDashboardStore.getState().getPreviousMonthData();

    const calculateChange = (curr: number, prev: number) => {
      if (prev === 0) return curr > 0 ? 100 : 0;
      return ((curr - prev) / prev) * 100;
    };

    return {
      expenses: {
        current: current.expenses,
        previous: previous.expenses,
        change: calculateChange(current.expenses, previous.expenses),
      },
      incomes: {
        current: current.incomes,
        previous: previous.incomes,
        change: calculateChange(current.incomes, previous.incomes),
      },
      balance: {
        current: current.balance,
        previous: previous.balance,
        change: calculateChange(current.balance, previous.balance),
      },
    };
  },

  getDailyExpenses: () => {
    const currentPeriod = getCurrentPeriod(getStartDay());
    const expenses = useExpenseStore.getState().expenses;

    const daysLimit = Math.max(1, currentPeriod.daysElapsed);

    // Initialiser le tableau pour les jours écoulés de la période
    const dailyData = Array.from({ length: daysLimit }, (_, i) => {
      const date = new Date(currentPeriod.start);
      date.setDate(date.getDate() + i);
      return {
        day: i + 1,
        label: date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }),
        amount: 0,
      };
    });

    expenses.forEach(exp => {
      const expDate = new Date(exp.date);
      if (isDateInPeriod(expDate, currentPeriod)) {
        const dayOffset = getDayIndexInPeriod(expDate, currentPeriod);
        if (dayOffset >= 1 && dayOffset <= daysLimit && dailyData[dayOffset - 1]) {
          dailyData[dayOffset - 1].amount += exp.amount || 0;
        }
      }
    });

    return dailyData;
  },
}));
