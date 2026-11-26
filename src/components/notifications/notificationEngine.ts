import type { BudgetInterface } from '../../stores/budgetStore';
import type { ExpenseInterface } from '../../stores/expenseStore';
import {
  isFixedChargePaidForPeriod,
  type FixedChargeInterface,
} from '../../stores/fixedChargeStore';
import type { IncomeInterface } from '../../stores/incomeStore';
import {
  useNotificationStore,
  type NotificationCategory,
  type NotificationInterface,
} from '../../stores/notificationStore';
import { usePreferencesStore } from '../../stores/preferencesStore';
import {
  calculateEnvelopeSpent,
  getEnvelopeAllocation,
  type TransferInterface,
} from '../../stores/transferStore';
import { formatCurrency } from '../../utils';
import {
  calculateLivingAllowance,
  getNextFixedChargeDueDate,
} from '../../utils/livingAllowanceCalculator';
import {
  filterByPeriod,
  formatPeriodLabel,
  getCurrentPeriod,
  getPeriodForDate,
  getPeriodKey,
  getPreviousPeriod,
  isInLedger,
  type PeriodType,
} from '../../utils/period';

/**
 * Moteur unique de notifications (§6). Deux étapes :
 * 1. `computeNotificationCandidates` : fonction pure, sans écriture, testable ;
 * 2. `runNotificationEngine` : écrit les candidats qui n'ont pas déjà été envoyés.
 *
 * Chaque règle a une clé de dédoublonnage (`dedupeKey`) liée à sa période :
 * une même alerte n'est envoyée qu'une fois par période.
 */

export interface NotificationCandidate {
  dedupeKey: string;
  message: string;
  type: NotificationInterface['type'];
  category: NotificationCategory;
  severity: NonNullable<NotificationInterface['severity']>;
  actionLabel?: string;
  actionUrl?: string;
}

export interface EngineInput {
  now: Date;
  startDay: number;
  initialBalance: number;
  ledgerStartDate?: string;
  expenses: ExpenseInterface[];
  incomes: IncomeInterface[];
  budgets: BudgetInterface[];
  transfers: TransferInterface[];
  fixedCharges: FixedChargeInterface[];
}

// Format historique des tags (« 2026-9-5 ») conservé pour reconnaître les anciennes notifications
const legacyPeriodTag = (period: PeriodType) =>
  `${period.start.getFullYear()}-${period.start.getMonth() + 1}-${period.start.getDate()}`;

const startOfDay = (date: Date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const daysBetween = (from: Date, to: Date) =>
  Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / (1000 * 60 * 60 * 24));

/** Dernier jour ouvré (lundi-vendredi) de la période. */
export const getLastWorkingDay = (period: PeriodType) => {
  const day = startOfDay(period.end);
  while (day.getDay() === 0 || day.getDay() === 6) day.setDate(day.getDate() - 1);
  return day;
};

const getUsageBand = (usage: number): '80' | '90' | 'over' | null => {
  if (usage > 1) return 'over';
  if (usage >= 0.9) return '90';
  if (usage >= 0.8) return '80';
  return null;
};

const inLedger = isInLedger;

const cappedSummary = (budgets: BudgetInterface[], periodExpenses: ExpenseInterface[]) => {
  const capped = budgets.filter(b => b.type === 'capped' && Number(b.amount) > 0);
  const respected = capped.filter(budget => {
    const spent = periodExpenses
      .filter(e => e.budget === budget.id)
      .reduce((sum, e) => sum + (e.amount || 0), 0);
    return spent <= Number(budget.amount);
  }).length;
  return capped.length > 0 ? ` Plafonds respectés : ${respected}/${capped.length}.` : '';
};

export const computeNotificationCandidates = (input: EngineInput): NotificationCandidate[] => {
  const { now, startDay, ledgerStartDate, budgets, transfers, expenses } = input;
  const candidates: NotificationCandidate[] = [];
  const period = getCurrentPeriod(startDay, now);
  const tag = legacyPeriodTag(period);

  const ledgerExpenses = expenses.filter(e => inLedger(e.date, ledgerStartDate));
  const periodExpenses = filterByPeriod(ledgerExpenses, period);

  // ---------------------------------------------------------------
  // 1. Plafonds : paliers 80 % et 90 % (une fois chacun), puis dépassement (§6.2, D3)
  // ---------------------------------------------------------------
  // Les anciens budgets marqués « charge fixe » n'ont pas de rythme à surveiller (§4.1)
  for (const budget of budgets.filter(b => b.type === 'capped' && !b.isFixedCharge)) {
    const limit = Number(budget.amount) || 0;
    const spent = periodExpenses
      .filter(e => e.budget === budget.id)
      .reduce((sum, e) => sum + (e.amount || 0), 0);
    if (limit <= 0 || spent <= 0) continue;

    const usage = spent / limit;
    const band = getUsageBand(usage);
    if (!band) continue;
    const dedupeKey = `[Budget-${band}-${budget.id}-${tag}]`;

    if (band === 'over') {
      candidates.push({
        dedupeKey,
        message: `Plafond dépassé : « ${budget.name} » dépasse sa limite de ${formatCurrency(spent - limit)} (${formatCurrency(spent)} / ${formatCurrency(limit)}). Les dépenses sont déjà déduites de votre Reste à Vivre.`,
        type: 'alert',
        category: 'overspend',
        severity: 'critical',
        actionLabel: 'Augmenter le plafond',
        actionUrl: `/h/budgets/${budget.id}?edit=1`,
      });
      continue;
    }

    const perDay = Math.max(limit - spent, 0) / Math.max(1, period.daysRemaining);
    candidates.push({
      dedupeKey,
      message: `Plafond « ${budget.name} » utilisé à ${Math.round(usage * 100)} % (${formatCurrency(spent)} / ${formatCurrency(limit)}). Il reste ${formatCurrency(perDay)} par jour jusqu'à la fin de la période.`,
      type: 'alert',
      category: 'pace',
      severity: 'warning',
      actionLabel: 'Voir la catégorie',
      actionUrl: `/h/budgets/${budget.id}`,
    });
  }

  // ---------------------------------------------------------------
  // 2. Épargne : objectif atteint, ou recul après un retrait (une fois par période)
  // ---------------------------------------------------------------
  for (const budget of budgets.filter(b => b.type === 'savings' && Number(b.amount) > 0)) {
    const goal = Number(budget.amount);
    const netSaved =
      getEnvelopeAllocation(budget.id, budgets, transfers, ledgerStartDate) -
      calculateEnvelopeSpent(budget.id, expenses, ledgerStartDate);

    if (netSaved >= goal) {
      candidates.push({
        dedupeKey: `[SavingsGoal-${budget.id}-${tag}]`,
        message: `Objectif d'épargne « ${budget.name} » atteint : ${formatCurrency(netSaved)} / ${formatCurrency(goal)}.`,
        type: 'income',
        category: 'savings_goal',
        severity: 'success',
        actionLabel: "Voir l'épargne",
        actionUrl: `/h/budgets/${budget.id}`,
      });
      continue;
    }

    const withdrewThisPeriod = filterByPeriod(transfers, period).some(
      t =>
        t.budgetId === budget.id &&
        (t.direction === 'envelope_to_pot' || t.direction === 'envelope_to_envelope')
    );
    if (withdrewThisPeriod) {
      candidates.push({
        dedupeKey: `[SavingsDrop-${budget.id}-${tag}]`,
        message: `Retrait sur « ${budget.name} » : ${formatCurrency(Math.max(0, netSaved))} épargnés, soit ${Math.round((Math.max(0, netSaved) / goal) * 100)} % de l'objectif.`,
        type: 'alert',
        category: 'savings_drop',
        severity: 'warning',
        actionLabel: "Voir l'épargne",
        actionUrl: `/h/budgets/${budget.id}`,
      });
    }
  }

  // ---------------------------------------------------------------
  // 3. Charges fixes : rappel à J-3, aussi entre deux mois (§4.2, §6.2)
  //    Rattrapé jusqu'au jour J si l'app n'a pas été ouverte pile à J-3.
  // ---------------------------------------------------------------
  const today = startOfDay(now);
  const horizon = new Date(today);
  horizon.setDate(horizon.getDate() + 3);
  for (const charge of input.fixedCharges.filter(c => !c.endedAt)) {
    const dueDate = getNextFixedChargeDueDate(charge.dueDay, today, horizon);
    if (!dueDate) continue;
    const duePeriod = getPeriodForDate(startDay, dueDate);
    if (isFixedChargePaidForPeriod(charge, getPeriodKey(duePeriod))) continue;

    const daysLeft = daysBetween(today, dueDate);
    const when =
      daysLeft === 0 ? "aujourd'hui" : daysLeft === 1 ? 'demain' : `dans ${daysLeft} jours`;
    candidates.push({
      dedupeKey: `[FixedCharge-J3-${charge.id}-${legacyPeriodTag(duePeriod)}]`,
      message: `Charge fixe « ${charge.name} » (${formatCurrency(charge.amount)}) prélevée ${when}, le ${dueDate.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}.`,
      type: 'alert',
      category: 'fixed_charge_reminder',
      severity: 'info',
    });
  }

  // ---------------------------------------------------------------
  // 4. Bilan de période : le dernier jour ouvré (§6.2), avec le vrai Reste à Vivre.
  //    Si l'app n'a pas été ouverte ce jour-là, bilan de rattrapage en début de période suivante.
  // ---------------------------------------------------------------
  const ledgerStart = ledgerStartDate ? new Date(ledgerStartDate) : null;
  if (today >= getLastWorkingDay(period)) {
    const { livingAllowance, dailyAllowance } = calculateLivingAllowance(
      input.initialBalance,
      period,
      input.incomes,
      expenses,
      transfers,
      input.fixedCharges,
      budgets,
      ledgerStartDate
    );
    const spent = periodExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
    const daysLabel = period.daysRemaining > 1 ? `${period.daysRemaining} derniers jours` : 'dernier jour';
    candidates.push({
      dedupeKey: `[PeriodSummary-${tag}]`,
      message: `Bilan de la période ${formatPeriodLabel(period)} : ${formatCurrency(spent)} dépensés. Reste à Vivre : ${formatCurrency(livingAllowance)} pour le ${daysLabel} (${formatCurrency(dailyAllowance)} par jour).${cappedSummary(budgets, periodExpenses)}`,
      type: 'alert',
      category: 'weekly_summary',
      severity: 'info',
      actionLabel: 'Voir les analyses',
      actionUrl: '/h/dashboard',
    });
  } else if (period.daysElapsed <= 7) {
    const previous = getPreviousPeriod(startDay, now);
    const previousStarted = !ledgerStart || ledgerStart <= previous.end;
    const previousExpenses = filterByPeriod(ledgerExpenses, previous);
    const previousIncomes = filterByPeriod(
      input.incomes.filter(i => inLedger(i.date, ledgerStartDate)),
      previous
    );
    if (previousStarted && (previousExpenses.length > 0 || previousIncomes.length > 0)) {
      const spent = previousExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);
      const earned = previousIncomes.reduce((sum, i) => sum + (i.amount || 0), 0);
      candidates.push({
        dedupeKey: `[PeriodSummary-${legacyPeriodTag(previous)}]`,
        message: `Bilan de la période ${formatPeriodLabel(previous)} : ${formatCurrency(spent)} dépensés, ${formatCurrency(earned)} de revenus.${cappedSummary(budgets, previousExpenses)} Le rapport PDF est disponible dans les analyses.`,
        type: 'alert',
        category: 'weekly_summary',
        severity: 'info',
        actionLabel: 'Voir les analyses',
        actionUrl: '/h/dashboard',
      });
    }
  }

  return candidates;
};

/**
 * Dépense ponctuelle importante, dédoublonnée par identifiant de dépense (§6.2).
 */
export const computeHighExpenseCandidate = (
  expense: ExpenseInterface,
  budget: BudgetInterface | undefined,
  totalPeriodIncome: number
): NotificationCandidate | null => {
  const isHigh =
    budget?.type === 'capped' && budget.amount
      ? expense.amount >= budget.amount * 0.5
      : totalPeriodIncome > 0
        ? expense.amount >= totalPeriodIncome * 0.2
        : false;
  if (!isHigh) return null;

  return {
    dedupeKey: `[HighExpense-${expense.id}]`,
    message: `Dépense importante : ${formatCurrency(expense.amount)} pour « ${expense.name} »${budget ? ` (${budget.name})` : ''}.`,
    type: 'expense',
    category: 'high_expense',
    severity: 'warning',
  };
};

// Les exécutions sont mises en file : deux déclenchements simultanés
// (formulaire + page d'accueil) ne peuvent pas créer la même notification deux fois.
let queue: Promise<void> = Promise.resolve();

const writeCandidates = (userId: string, candidates: NotificationCandidate[]) => {
  const run = async () => {
    const store = useNotificationStore.getState();
    if (!store.loaded) return; // notifications pas encore chargées : on ne peut pas dédoublonner
    for (const candidate of candidates) {
      if (await useNotificationStore.getState().hasNotificationWithKey(userId, candidate.dedupeKey)) {
        continue;
      }
      await useNotificationStore.getState().addNotifications(userId, {
        ...candidate,
        date: new Date().toISOString(),
        read: false,
      });
    }
  };
  queue = queue.then(run, run);
  return queue;
};

export const runNotificationEngine = async (
  userId: string,
  expenses: ExpenseInterface[],
  incomes: IncomeInterface[],
  budgets: BudgetInterface[],
  transfers: TransferInterface[] = [],
  fixedCharges: FixedChargeInterface[] = []
) => {
  if (!userId) return;
  const { fiscalMonthStart, ledgerStartDate, initialBalance } = usePreferencesStore.getState();
  const candidates = computeNotificationCandidates({
    now: new Date(),
    startDay: fiscalMonthStart || 1,
    initialBalance: initialBalance || 0,
    ledgerStartDate,
    expenses,
    incomes,
    budgets,
    transfers,
    fixedCharges,
  });
  await writeCandidates(userId, candidates);
};

export const notifyIfHighExpense = async (
  userId: string,
  expense: ExpenseInterface,
  budget: BudgetInterface | undefined,
  totalPeriodIncome: number
) => {
  const candidate = computeHighExpenseCandidate(expense, budget, totalPeriodIncome);
  if (candidate) await writeCandidates(userId, [candidate]);
};
