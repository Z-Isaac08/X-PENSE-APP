import { type BudgetInterface } from '../../stores/budgetStore';
import { type ExpenseInterface } from '../../stores/expenseStore';
import { type FixedChargeInterface } from '../../stores/fixedChargeStore';
import { type IncomeInterface } from '../../stores/incomeStore';
import { useNotificationStore, type NotificationCategory } from '../../stores/notificationStore';
import { usePreferencesStore } from '../../stores/preferencesStore';
import {
  calculateEnvelopeSpent,
  getEnvelopeAllocation,
  type TransferInterface,
} from '../../stores/transferStore';
import { formatCurrency } from '../../utils';
import { getCurrentPeriod, isDateInPeriod } from '../../utils/period';

const getUsageBand = (usage: number): '80' | '90' | 'over' | null => {
  if (usage >= 1) return 'over';
  if (usage >= 0.9) return '90';
  if (usage >= 0.8) return '80';
  return null;
};

/**
 * Point d'entrée unique du moteur de déclencheurs de notifications (XPENSE V2).
 * Dédoublonnage par tag de période : chaque règle n'est notifiée qu'une seule fois par période.
 */
export const runNotificationEngine = async (
  userId: string,
  expenses: ExpenseInterface[],
  incomes: IncomeInterface[],
  budgets: BudgetInterface[],
  transfers: TransferInterface[] = [],
  fixedCharges: FixedChargeInterface[] = []
) => {
  if (!userId) return;

  const { addNotifications, notifications } = useNotificationStore.getState();
  const { fiscalMonthStart, ledgerStartDate } = usePreferencesStore.getState();
  const fiscalStartDay = fiscalMonthStart || 1;
  const currentPeriod = getCurrentPeriod(fiscalStartDay);

  const periodTag = `${currentPeriod.start.getFullYear()}-${currentPeriod.start.getMonth() + 1}-${currentPeriod.start.getDate()}`;
  const now = new Date();

  const hasFired = (tag: string) => notifications.some(n => n.message.includes(tag));

  const notifyOnce = async (
    tag: string,
    payload: {
      message: string;
      type: 'budget' | 'expense' | 'income' | 'alert';
      category: NotificationCategory;
      severity?: 'critical' | 'warning' | 'success' | 'info';
      actionLabel?: string;
      actionUrl?: string;
    }
  ) => {
    if (hasFired(tag)) return;
    await addNotifications(userId, {
      ...payload,
      date: now.toISOString(),
      read: false,
      message: `${payload.message} ${tag}`,
    });
  };

  // Filtrer les dépenses et revenus dans la période courante
  const periodExpenses = expenses.filter(
    e =>
      isDateInPeriod(new Date(e.date), currentPeriod) &&
      (!ledgerStartDate || new Date(e.date) >= new Date(ledgerStartDate))
  );
  const periodIncomes = incomes.filter(
    i =>
      isDateInPeriod(new Date(i.date), currentPeriod) &&
      (!ledgerStartDate || new Date(i.date) >= new Date(ledgerStartDate))
  );

  const totalPeriodExpenses = periodExpenses.reduce((s, e) => s + (e.amount || 0), 0);
  const totalPeriodIncomes = periodIncomes.reduce((s, i) => s + (i.amount || 0), 0);

  // ---------------------------------------------------------------
  // RÈGLE 1 - Plafonds Capped : Rythme & Dépassement
  // ---------------------------------------------------------------
  for (const budget of budgets.filter(b => b.type === 'capped')) {
    const limit = Number(budget.amount) || 0;

    const spent = periodExpenses
      .filter(e => e.budget === budget.id)
      .reduce((s, e) => s + (e.amount || 0), 0);

    if (limit <= 0 || spent <= 0) continue;

    const usage = spent / limit;
    const band = getUsageBand(usage);
    if (!band) continue;

    const tag = `[Budget-${band}-${budget.id}-${periodTag}]`;

    if (band === 'over') {
      const overspent = spent - limit;
      await notifyOnce(tag, {
        message: `🚨 Plafond dépassé : "${budget.name}" dépasse sa limite de ${formatCurrency(overspent)}. La dépense est enregistrée et déduite du Reste à Vivre.`,
        type: 'alert',
        category: 'overspend',
        severity: 'critical',
        actionLabel: 'Voir le budget',
        actionUrl: `/h/budgets/${budget.id}`,
      });
      continue;
    }

    // Paliers 80% / 90%
    const isEarlyInPeriod = currentPeriod.daysElapsed / currentPeriod.daysTotal < 0.6;
    const remaining = Math.max(limit - spent, 0);
    const perDay = (remaining / Math.max(1, currentPeriod.daysRemaining)).toFixed(0);
    const paceHint = isEarlyInPeriod
      ? ` Il te reste ~${formatCurrency(Number(perDay))}/jour avant d'atteindre ce plafond.`
      : '';

    await notifyOnce(tag, {
      message: `${band === '90' ? '⚠️' : 'Attention'} : le plafond de "${budget.name}" est utilisé à ${Math.round(usage * 100)}% (${formatCurrency(spent)} / ${formatCurrency(limit)}).${paceHint}`,
      type: 'alert',
      category: 'pace',
      severity: 'warning',
      actionLabel: 'Modifier le plafond',
      actionUrl: `/h/budgets/${budget.id}`,
    });
  }

  // ---------------------------------------------------------------
  // RÈGLE 2 - Objectifs d'épargne (Savings)
  // ---------------------------------------------------------------
  for (const budget of budgets.filter(b => b.type === 'savings' && b.amount)) {
    const goal = budget.amount!;

    // Calcul de l'épargne nette via transferts (dépôts − retraits)
    const netSaved =
      getEnvelopeAllocation(budget.id, budgets, transfers, ledgerStartDate) -
      calculateEnvelopeSpent(budget.id, expenses, ledgerStartDate);
    const withdrawals = transfers
      .filter(
        t =>
          t.budgetId === budget.id &&
          t.direction === 'envelope_to_pot' &&
          (!ledgerStartDate || new Date(t.date) >= new Date(ledgerStartDate))
      )
      .reduce((s, t) => s + (t.amount || 0), 0);

    if (netSaved >= goal) {
      await notifyOnce(`[SavingsGoal-${budget.id}-${periodTag}]`, {
        message: `🎉 Objectif d'épargne "${budget.name}" atteint (${formatCurrency(netSaved)} / ${formatCurrency(goal)}) !`,
        type: 'income',
        category: 'savings_goal',
        severity: 'success',
        actionLabel: 'Voir mes cagnottes',
        actionUrl: `/h/budgets/${budget.id}`,
      });
    } else if (netSaved >= 0 && netSaved / goal < 0.5 && withdrawals > 0) {
      await notifyOnce(`[SavingsDrop-${budget.id}-${periodTag}]`, {
        message: `⚠️ Retrait sur "${budget.name}" : il ne reste que ${formatCurrency(netSaved)} épargnés (${Math.round((netSaved / goal) * 100)}% de l'objectif).`,
        type: 'alert',
        category: 'savings_drop',
        severity: 'warning',
        actionLabel: 'Voir mes cagnottes',
        actionUrl: `/h/budgets/${budget.id}`,
      });
    }
  }

  // ---------------------------------------------------------------
  // RÈGLE 3 - Rappel Charges Fixes (J-3 avant échéance)
  // ---------------------------------------------------------------
  const currentDay = now.getDate();
  for (const fc of fixedCharges) {
    if (!fc.isPaid && fc.dueDay) {
      const daysUntilDue = fc.dueDay - currentDay;
      if (daysUntilDue === 3) {
        await notifyOnce(`[FixedCharge-J3-${fc.id}-${periodTag}]`, {
          message: `📅 Échéance proche : votre charge fixe "${fc.name}" (${formatCurrency(fc.amount)}) est prévue dans 3 jours (le ${fc.dueDay}).`,
          type: 'alert',
          category: 'fixed_charge_reminder',
          severity: 'info',
        });
      }
    }
  }

  // ---------------------------------------------------------------
  // RÈGLE 4 - Bilan Périodique (Dernier jour ou Fin de semaine)
  // ---------------------------------------------------------------
  if (now.getDay() === 0 && (totalPeriodExpenses > 0 || totalPeriodIncomes > 0)) {
    const rawLivingAllowance = totalPeriodIncomes - totalPeriodExpenses;
    const dailyPace =
      rawLivingAllowance > 0
        ? (rawLivingAllowance / Math.max(1, currentPeriod.daysRemaining)).toFixed(0)
        : '0';

    await notifyOnce(`[WeeklySummary-${currentDay}-${periodTag}]`, {
      message: `Bilan hebdomadaire : il vous reste ${formatCurrency(rawLivingAllowance)} pour les ${currentPeriod.daysRemaining} prochains jours (~${formatCurrency(Number(dailyPace))}/jour).`,
      type: 'alert',
      category: 'weekly_summary',
      severity: 'info',
      actionLabel: 'Voir le Dashboard',
      actionUrl: '/h',
    });
  }
};

/**
 * Notification ponctuelle pour une dépense individuellement importante.
 */
export const notifyIfHighExpense = async (
  userId: string,
  expense: ExpenseInterface,
  budget: BudgetInterface,
  totalMonthIncome: number
) => {
  const { addNotifications, notifications } = useNotificationStore.getState();
  const tag = `[HighExpense-${expense.id}]`;
  if (notifications.some(n => n.message.includes(tag))) return;

  let isHigh = false;
  if ((budget.type === 'capped' || budget.type === 'savings') && budget.amount) {
    isHigh = expense.amount >= budget.amount * 0.5;
  } else if (budget.type === 'tracking') {
    isHigh = totalMonthIncome > 0 ? expense.amount >= totalMonthIncome * 0.2 : expense.amount > 500;
  }

  if (isHigh) {
    await addNotifications(userId, {
      message: `Dépense importante de ${formatCurrency(expense.amount)} détectée pour "${budget.name}". ${tag}`,
      type: 'expense',
      category: 'high_expense',
      severity: 'warning',
      date: new Date().toISOString(),
      read: false,
    });
  }
};
