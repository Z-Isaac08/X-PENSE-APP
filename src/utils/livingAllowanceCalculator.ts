import type { BudgetInterface } from '../stores/budgetStore';
import type { ExpenseInterface } from '../stores/expenseStore';
import type { FixedChargeInterface } from '../stores/fixedChargeStore';
import type { IncomeInterface } from '../stores/incomeStore';
import type { TransferInterface } from '../stores/transferStore';
import { isInLedger, type PeriodType } from './period';

export type HealthZone = 'healthy' | 'warning' | 'critical';

export interface LivingAllowanceResult {
  livingAllowance: number; // Reste à Vivre Réel à l'instant T
  dailyAllowance: number; // Budget Quotidien recommandé
  weeklyAllowance: number; // Budget des prochains jours (daily × weeklyDays), jamais au-delà de la période
  weeklyDays: number; // 7, ou moins quand la période se termine avant
  currentPace: number; // Rythme actuel de dépense journalier
  healthZone: HealthZone; // Sérénité | Vigilance | Tension
  totalIncomes: number; // Somme de tous les revenus
  totalFixedCharges: number; // Somme des charges fixes dues
  totalVariableExpensesInPeriod: number; // Dépenses variables dans la période courante
  spentRatio: number; // Pourcentage de consommation (dépenses / ressources)
  daysElapsed: number;
  daysRemaining: number;
  daysTotal: number;
}

const startOfDay = (date: Date) => {
  const normalized = new Date(date);
  normalized.setHours(0, 0, 0, 0);
  return normalized;
};

/** Jour d'échéance accepté : 1 à 31. */
export const normalizeDueDay = (dueDay: number) => Math.max(1, Math.min(31, Math.round(Number(dueDay)) || 1));

/**
 * Date d'échéance dans un mois donné. Règle des prélèvements bancaires : si le mois est plus
 * court que le jour choisi, l'échéance tombe le dernier jour du mois (31 → 30 avril, 28/29 février).
 * `month` peut dépasser 11 : Date reporte sur l'année suivante.
 */
export const dueDateInMonth = (year: number, month: number, dueDay: number) => {
  const lastDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(normalizeDueDay(dueDay), lastDay));
};

export const getNextFixedChargeDueDate = (dueDay: number, referenceDate: Date, periodEnd: Date) => {
  const firstEligibleDate = startOfDay(referenceDate);
  const lastEligibleDate = startOfDay(periodEnd);
  if (firstEligibleDate > lastEligibleDate) return null;

  let year = firstEligibleDate.getFullYear();
  let month = firstEligibleDate.getMonth();

  while (new Date(year, month, 1) <= lastEligibleDate) {
    const dueDate = dueDateInMonth(year, month, dueDay);
    if (dueDate >= firstEligibleDate && dueDate <= lastEligibleDate) return dueDate;
    month += 1;
    if (month === 12) {
      month = 0;
      year += 1;
    }
  }

  return null;
};

export const calculateFixedChargeDeduction = (
  charges: Array<{ amount: number; dueDay: number }>,
  referenceDate: Date,
  periodEnd: Date
) =>
  charges.reduce(
    (total, charge) =>
      total +
      (getNextFixedChargeDueDate(charge.dueDay, referenceDate, periodEnd)
        ? Number(charge.amount) || 0
        : 0),
    0
  );

const getFixedChargeOccurrences = (
  charge: FixedChargeInterface,
  ledgerStart: Date | null,
  periodEnd: Date
) => {
  const createdAt = charge.createdAt ? new Date(charge.createdAt) : null;
  const validStartDates = [ledgerStart, createdAt]
    .filter((date): date is Date => date !== null && !Number.isNaN(date.getTime()))
    .map(startOfDay);
  const firstEligibleDate = validStartDates.length
    ? new Date(Math.max(...validStartDates.map(date => date.getTime())))
    : null;
  // Une charge clôturée garde ses échéances passées (grand livre) mais n'en génère plus
  const endedAt = charge.endedAt ? startOfDay(new Date(charge.endedAt)) : null;
  const periodLimit = startOfDay(periodEnd);
  const lastEligibleDate = endedAt && endedAt < periodLimit ? endedAt : periodLimit;

  // Legacy charges without a creation date have no reliable recurrence anchor.
  if (!firstEligibleDate) return 1;
  if (firstEligibleDate > lastEligibleDate) return 0;

  const year = firstEligibleDate.getFullYear();
  let month = firstEligibleDate.getMonth();
  let occurrences = 0;

  while (new Date(year, month, 1) <= lastEligibleDate) {
    const dueDate = dueDateInMonth(year, month, charge.dueDay);
    if (dueDate >= firstEligibleDate && dueDate <= lastEligibleDate) {
      occurrences += 1;
    }
    month += 1;
  }

  return occurrences;
};

/**
 * Calculateur central du Grand Livre Continu & Reste à Vivre (XPENSE V2)
 *
 * Formule du Grand Livre (§3.1) :
 * Reste à Vivre Réel = Solde Initial + Σ tous les revenus − Σ charges fixes − Σ toutes les dépenses ± Σ transferts d'épargne
 */
export const calculateLivingAllowance = (
  initialBalance: number = 0,
  period: PeriodType,
  allIncomes: IncomeInterface[] = [],
  allExpenses: ExpenseInterface[] = [],
  allTransfers: TransferInterface[] = [],
  allFixedCharges: FixedChargeInterface[] = [],
  budgets: BudgetInterface[] = [],
  ledgerStartDate?: string
): LivingAllowanceResult => {
  const periodStart = new Date(period.start);
  const periodEnd = new Date(period.end);

  // Date de démarrage du grand livre (migration V2 ou onboarding)
  // Les transactions antérieures à cette date font partie de l'ancien historique consultable
  // mais ne viennent pas ré-impacter le solde initial déclaré à la migration.
  const ledgerStart = ledgerStartDate ? new Date(ledgerStartDate) : null;
  if (ledgerStart) {
    ledgerStart.setHours(0, 0, 0, 0);
  }

  const isTxInLedger = (txDateStr: string) => isInLedger(txDateStr, ledgerStartDate);

  const activeIncomes = allIncomes.filter(inc => isTxInLedger(inc.date));
  const activeExpenses = allExpenses.filter(exp => isTxInLedger(exp.date));
  const savingsBudgetIds = new Set(
    budgets.filter(budget => budget.type === 'savings').map(budget => budget.id)
  );
  const activeTransfers = allTransfers.filter(
    transfer =>
      isTxInLedger(transfer.date) &&
      savingsBudgetIds.has(transfer.budgetId) &&
      (transfer.direction !== 'envelope_to_envelope' ||
        savingsBudgetIds.has(transfer.targetBudgetId || ''))
  );

  // 1. Somme des revenus du grand livre continu
  const sumIncomes = activeIncomes.reduce((acc, inc) => acc + (Number(inc.amount) || 0), 0);

  // 2. Charges fixes de la période (déduites en bloc dès le premier jour)
  const sumFixedCharges = allFixedCharges.reduce(
    (acc, charge) =>
      acc +
      (Number(charge.amount) || 0) * getFixedChargeOccurrences(charge, ledgerStart, periodEnd),
    0
  );

  // 3. Toute dépense réelle réduit le pot, quelle que soit sa catégorie.
  const sumExpenses = activeExpenses.reduce((acc, exp) => acc + (Number(exp.amount) || 0), 0);

  // 5. Mouvements de transferts (Pot ↔ Enveloppes)
  let netTransfersEffectOnPot = 0;
  activeTransfers.forEach(t => {
    const amount = Number(t.amount) || 0;
    if (t.direction === 'pot_to_envelope') {
      // Argent sorti du pot pour alimenter une enveloppe
      netTransfersEffectOnPot -= amount;
    } else if (t.direction === 'envelope_to_pot') {
      // Argent remis dans le pot depuis une enveloppe
      netTransfersEffectOnPot += amount;
    }
    // envelope_to_envelope n'affecte pas le pot
  });

  // 6. Reste à Vivre Réel Disponible (Grand livre)
  const livingAllowance =
    initialBalance + sumIncomes - sumFixedCharges - sumExpenses + netTransfersEffectOnPot;

  // 7. Budget Quotidien & Hebdomadaire
  const daysRemaining = Math.max(1, period.daysRemaining);
  const daysElapsed = Math.max(1, period.daysElapsed);

  const dailyAllowance = livingAllowance > 0 ? livingAllowance / daysRemaining : 0;
  // Pas plus de jours qu'il n'en reste dans la période : sinon on promet plus que le Reste à Vivre
  const weeklyDays = Math.min(7, daysRemaining);
  const weeklyAllowance = dailyAllowance * weeklyDays;

  // 8. Dépenses variables engagées dans la période courante (pour calcul du rythme)
  const expensesInPeriod = allExpenses.filter(e => {
    const d = new Date(e.date);
    return d >= periodStart && d <= periodEnd;
  });
  const totalVariableExpensesInPeriod = expensesInPeriod.reduce(
    (acc, exp) => acc + (Number(exp.amount) || 0),
    0
  );

  // Rythme Actuel = Dépenses de la période / Jours écoulés
  const currentPace = totalVariableExpensesInPeriod / daysElapsed;

  // 9. Zone de santé financière (§3.4)
  // 🟢 Sérénité : rythme actuel <= rythme recommandé
  // 🟠 Vigilance : dépassement de 1% à 20%
  // 🔴 Tension : dépassement > 20% ou Reste à Vivre <= 0 avec dépenses
  let healthZone: HealthZone = 'healthy';

  if (livingAllowance <= 0 && totalVariableExpensesInPeriod > 0) {
    healthZone = 'critical';
  } else if (dailyAllowance > 0) {
    const paceOverRatio = (currentPace - dailyAllowance) / dailyAllowance;
    if (paceOverRatio > 0.2) {
      healthZone = 'critical';
    } else if (paceOverRatio > 0) {
      healthZone = 'warning';
    } else {
      healthZone = 'healthy';
    }
  }

  // Ratio dépensé
  const totalResources = initialBalance + sumIncomes;
  const spentRatio =
    totalResources > 0
      ? Math.min(100, Math.round((totalVariableExpensesInPeriod / totalResources) * 100))
      : 0;

  return {
    livingAllowance,
    dailyAllowance,
    weeklyAllowance,
    weeklyDays,
    currentPace,
    healthZone,
    totalIncomes: sumIncomes,
    totalFixedCharges: sumFixedCharges,
    totalVariableExpensesInPeriod,
    spentRatio,
    daysElapsed: period.daysElapsed,
    daysRemaining: period.daysRemaining,
    daysTotal: period.daysTotal,
  };
};

/**
 * Fonction de simulation d'arbitrage isolée (pour le Chatbot / IA §10)
 * Ne modifie aucun store, calcule purement en mémoire.
 */
export const simulateExpenseImpact = (
  amount: number,
  currentRemaining: number,
  daysRemainingInPeriod: number
) => {
  const newRemaining = currentRemaining - amount;
  const days = Math.max(1, daysRemainingInPeriod);
  const newDailyRate = newRemaining / days;
  return {
    newRemaining,
    newDailyRate,
    isSafe: newDailyRate >= 0,
    impactOnDailyRate: currentRemaining / days - newDailyRate,
  };
};

/**
 * Pour une charge fixe que l'on crée maintenant : son échéance de la période en cours
 * est-elle déjà passée ? Si oui, l'app ne peut pas savoir seule si ce paiement est déjà
 * compté (dépense saisie, solde de départ) : il faut le demander.
 * `beforeLedger` : l'échéance précède le démarrage du grand livre, elle est donc déjà
 * reflétée dans le solde de départ et ne doit jamais être déduite.
 */
export const getPassedDueDate = (
  dueDay: number,
  period: PeriodType,
  today: Date,
  ledgerStartDate?: string
): { dueDate: Date; beforeLedger: boolean } | null => {
  const dueDate = getNextFixedChargeDueDate(dueDay, period.start, period.end);
  if (!dueDate || dueDate >= startOfDay(today)) return null;
  const ledgerStart = ledgerStartDate ? startOfDay(new Date(ledgerStartDate)) : null;
  return { dueDate, beforeLedger: !!ledgerStart && dueDate < ledgerStart };
};
