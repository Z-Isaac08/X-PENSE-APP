import { create } from 'zustand';
import { getMonthLabel } from '../utils';
import { getCurrentPeriod, isDateInPeriod, type PeriodType } from '../utils/period';
import { useBudgetStore, type BudgetInterface } from './budgetStore';
import { useExpenseStore } from './expenseStore';
import { useFixedChargeStore } from './fixedChargeStore';
import { useIncomeStore } from './incomeStore';
import { usePreferencesStore } from './preferencesStore';
import { useTransferStore } from './transferStore';

export interface DashboardStore {
  getTotalExpenses: () => number;
  getTotalIncomes: () => number;
  getBalance: () => number;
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
  getDailyExpenses: () => { day: number; amount: number }[];
  getCurrentUserPeriod: () => PeriodType;
}

export const useDashboardStore = create<DashboardStore>(() => ({
  getCurrentUserPeriod: () => {
    const fiscalDay = usePreferencesStore.getState().fiscalMonthStart || 1;
    return getCurrentPeriod(fiscalDay);
  },

  getTotalExpenses: () => {
    const expenses = useExpenseStore.getState().expenses;
    return expenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);
  },

  getTotalIncomes: () => {
    const incomes = useIncomeStore.getState().incomes;
    return incomes.reduce((sum, inc) => sum + (inc.amount || 0), 0);
  },

  getBalance: () => {
    const incomes = useIncomeStore.getState().incomes;
    const expenses = useExpenseStore.getState().expenses;
    const fixedCharges = useFixedChargeStore.getState().fixedCharges;

    const totalIncomes = incomes.reduce((sum, inc) => sum + (inc.amount || 0), 0);
    const totalExpenses = expenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);
    const totalFixed = fixedCharges.reduce((sum, fc) => sum + (fc.amount || 0), 0);

    return totalIncomes - totalExpenses - totalFixed;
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

  getMonthlyReport: () => {
    const expenses = useExpenseStore.getState().expenses;
    const incomes = useIncomeStore.getState().incomes;

    const reportMap: Record<string, { totalExpenses: number; totalIncomes: number }> = {};

    expenses.forEach(exp => {
      const month = getMonthLabel(exp.date);
      reportMap[month] = reportMap[month] || {
        totalExpenses: 0,
        totalIncomes: 0,
      };
      reportMap[month].totalExpenses += exp.amount || 0;
    });

    incomes.forEach(inc => {
      const month = getMonthLabel(inc.date);
      reportMap[month] = reportMap[month] || {
        totalExpenses: 0,
        totalIncomes: 0,
      };
      reportMap[month].totalIncomes += inc.amount || 0;
    });

    return Object.entries(reportMap).map(([month, { totalExpenses, totalIncomes }]) => ({
      month,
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

    const monthlyTotals: Record<string, number> = {};
    expenses.forEach(exp => {
      const monthKey = getMonthLabel(exp.date);
      monthlyTotals[monthKey] = (monthlyTotals[monthKey] || 0) + (exp.amount || 0);
    });

    const months = Object.keys(monthlyTotals);
    if (months.length === 0) return 0;

    const totalSpending = Object.values(monthlyTotals).reduce((sum, amount) => sum + amount, 0);
    return totalSpending / months.length;
  },

  getBudgetUtilizationRate: () => {
    const budgets = useBudgetStore.getState().budgets;
    const expenses = useExpenseStore.getState().expenses;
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

  getCurrentMonthData: () => {
    const fiscalDay = usePreferencesStore.getState().fiscalMonthStart || 1;
    const currentPeriod = getCurrentPeriod(fiscalDay);
    const expenses = useExpenseStore.getState().expenses;
    const incomes = useIncomeStore.getState().incomes;

    const currentPeriodExpenses = expenses.filter(e =>
      isDateInPeriod(new Date(e.date), currentPeriod)
    );
    const currentPeriodIncomes = incomes.filter(i =>
      isDateInPeriod(new Date(i.date), currentPeriod)
    );

    const totalExpenses = currentPeriodExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
    const totalIncomes = currentPeriodIncomes.reduce((sum, i) => sum + (i.amount || 0), 0);

    return {
      expenses: totalExpenses,
      incomes: totalIncomes,
      balance: totalIncomes - totalExpenses,
      transactions: currentPeriodExpenses.length + currentPeriodIncomes.length,
    };
  },

  getPreviousMonthData: () => {
    const fiscalDay = usePreferencesStore.getState().fiscalMonthStart || 1;
    const now = new Date();
    // Reference date un mois avant
    const prevRefDate = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
    const previousPeriod = getCurrentPeriod(fiscalDay, prevRefDate);

    const expenses = useExpenseStore.getState().expenses;
    const incomes = useIncomeStore.getState().incomes;

    const previousPeriodExpenses = expenses.filter(e =>
      isDateInPeriod(new Date(e.date), previousPeriod)
    );
    const previousPeriodIncomes = incomes.filter(i =>
      isDateInPeriod(new Date(i.date), previousPeriod)
    );

    const totalExpenses = previousPeriodExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
    const totalIncomes = previousPeriodIncomes.reduce((sum, i) => sum + (i.amount || 0), 0);

    return {
      expenses: totalExpenses,
      incomes: totalIncomes,
      balance: totalIncomes - totalExpenses,
      transactions: previousPeriodExpenses.length + previousPeriodIncomes.length,
    };
  },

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
    const fiscalDay = usePreferencesStore.getState().fiscalMonthStart || 1;
    const currentPeriod = getCurrentPeriod(fiscalDay);
    const expenses = useExpenseStore.getState().expenses;

    const daysLimit = Math.max(1, currentPeriod.daysElapsed);

    // Initialiser le tableau pour les jours écoulés de la période
    const dailyData = Array.from({ length: daysLimit }, (_, i) => ({
      day: i + 1,
      amount: 0,
    }));

    expenses.forEach(exp => {
      const expDate = new Date(exp.date);
      if (isDateInPeriod(expDate, currentPeriod)) {
        const dayOffset =
          Math.floor((expDate.getTime() - currentPeriod.start.getTime()) / (1000 * 60 * 60 * 24)) +
          1;
        if (dayOffset >= 1 && dayOffset <= daysLimit && dailyData[dayOffset - 1]) {
          dailyData[dayOffset - 1].amount += exp.amount || 0;
        }
      }
    });

    return dailyData;
  },
}));
