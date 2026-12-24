import { describe, expect, it } from 'vitest';
import type { BudgetInterface } from '../stores/budgetStore';
import type { ExpenseInterface } from '../stores/expenseStore';
import type { FixedChargeInterface } from '../stores/fixedChargeStore';
import type { IncomeInterface } from '../stores/incomeStore';
import type { TransferInterface } from '../stores/transferStore';
import {
  calculateLivingAllowance,
  dueDateInMonth,
  getNextFixedChargeDueDate,
  getPassedDueDate,
  simulateExpenseImpact,
} from './livingAllowanceCalculator';
import { getCurrentPeriod } from './period';

const iso = (y: number, m: number, day: number) => new Date(y, m - 1, day, 12).toISOString();

// Period: 5 Sept -> 4 Oct 2026, today = 12 Sept (day 8/30, 23 days remaining)
const period = getCurrentPeriod(5, new Date(2026, 8, 12));
const ledgerStart = new Date(2026, 8, 6).toISOString();

const budgets: BudgetInterface[] = [
  { id: 'fun', name: 'Loisirs', type: 'capped', amount: 20000 },
  { id: 'food', name: 'Courses', type: 'tracking' },
  { id: 'pc', name: 'Ordinateur', type: 'savings', amount: 200000 },
];

const income = (amount: number, date = iso(2026, 9, 10)): IncomeInterface => ({
  id: `i${amount}`,
  source: 'Salaire',
  amount,
  date,
});
const expense = (amount: number, budget = '', date = iso(2026, 9, 10)): ExpenseInterface => ({
  id: `e${amount}${budget}`,
  name: 'x',
  amount,
  budget,
  date,
});
const transfer = (
  amount: number,
  direction: TransferInterface['direction'],
  budgetId = 'pc'
): TransferInterface => ({ id: `t${amount}${direction}`, amount, direction, budgetId, date: iso(2026, 9, 10) });

const run = (opts: {
  initial?: number;
  incomes?: IncomeInterface[];
  expenses?: ExpenseInterface[];
  transfers?: TransferInterface[];
  charges?: FixedChargeInterface[];
}) =>
  calculateLivingAllowance(
    opts.initial ?? 100000,
    period,
    opts.incomes ?? [],
    opts.expenses ?? [],
    opts.transfers ?? [],
    opts.charges ?? [],
    budgets,
    ledgerStart
  );

describe('calculateLivingAllowance — ledger', () => {
  it('initial + incomes − expenses, whatever the category', () => {
    const r = run({
      incomes: [income(50000)],
      expenses: [expense(5000), expense(3000, 'fun'), expense(2000, 'food')],
    });
    expect(r.livingAllowance).toBe(140000);
  });

  it('ignores transactions before the ledger start', () => {
    const r = run({ incomes: [income(50000, iso(2026, 9, 1))], expenses: [expense(9000, '', iso(2026, 9, 2))] });
    expect(r.livingAllowance).toBe(100000);
  });

  it('a capped ceiling never moves money', () => {
    expect(run({}).livingAllowance).toBe(100000);
  });

  it('savings: deposit −, withdraw +, withdraw+spend = 0 net', () => {
    expect(run({ transfers: [transfer(10000, 'pot_to_envelope')] }).livingAllowance).toBe(90000);
    expect(
      run({ transfers: [transfer(10000, 'pot_to_envelope'), transfer(4000, 'envelope_to_pot')] })
        .livingAllowance
    ).toBe(94000);
    expect(
      run({
        transfers: [transfer(10000, 'pot_to_envelope'), transfer(4000, 'envelope_to_pot')],
        expenses: [expense(4000, 'food')],
      }).livingAllowance
    ).toBe(90000);
  });

  it('daily allowance divides by remaining days, today included', () => {
    const r = run({ initial: 23000 });
    expect(r.daysRemaining).toBe(23);
    expect(r.dailyAllowance).toBe(1000);
    expect(r.weeklyDays).toBe(7);
    expect(r.weeklyAllowance).toBe(7000);
  });

  it('weekly allowance never exceeds the Reste à Vivre near the end of the period', () => {
    // 1 Oct 2026 : derniers jours de la période 5 sept -> 4 oct (4 jours restants)
    const endPeriod = getCurrentPeriod(5, new Date(2026, 9, 1));
    const r = calculateLivingAllowance(100000, endPeriod, [], [], [], [], budgets, ledgerStart);
    expect(r.daysRemaining).toBe(4);
    expect(r.dailyAllowance).toBe(25000);
    expect(r.weeklyDays).toBe(4);
    expect(r.weeklyAllowance).toBe(100000);
  });
});

describe('calculateLivingAllowance — fixed charges', () => {
  const charge = (dueDay: number): FixedChargeInterface => ({
    id: `c${dueDay}`,
    name: 'Loyer',
    amount: 30000,
    dueDay,
    isPaid: false,
    createdAt: ledgerStart,
  });

  it('deducts an upcoming due date in the period up front', () => {
    expect(run({ charges: [charge(10)] }).livingAllowance).toBe(70000);
    expect(run({ charges: [charge(2)] }).livingAllowance).toBe(70000); // 2 Oct
  });

  it('an ended charge keeps past due dates but stops afterwards', () => {
    // Ledger started 6 Sept; ended 8 Sept, before the 10 Sept due date
    const ended = { ...charge(10), endedAt: new Date(2026, 8, 8).toISOString() };
    expect(run({ charges: [ended] }).livingAllowance).toBe(100000);

    // A charge started in July and ended today still counts the past months
    const longRunning: FixedChargeInterface = {
      ...charge(1),
      createdAt: new Date(2026, 6, 1).toISOString(),
      endedAt: new Date(2026, 8, 12).toISOString(),
    };
    const r = calculateLivingAllowance(100000, period, [], [], [], [longRunning], budgets);
    expect(r.livingAllowance).toBe(100000 - 3 * 30000); // 1 July, 1 Aug, 1 Sept
  });

  it('does not deduct a due date already passed before the ledger start', () => {
    // Due on the 5th: 5 Sept is before ledger start, 5 Oct is after period end
    expect(run({ charges: [charge(5)] }).livingAllowance).toBe(100000);
  });
});

describe('getNextFixedChargeDueDate', () => {
  it('crosses month boundaries', () => {
    const next = getNextFixedChargeDueDate(2, new Date(2026, 8, 29), new Date(2026, 9, 4));
    expect(next).toEqual(new Date(2026, 9, 2));
  });
  it('returns null when nothing is due before the period end', () => {
    expect(getNextFixedChargeDueDate(5, new Date(2026, 8, 12), new Date(2026, 9, 4))).toBeNull();
  });
});

describe('simulateExpenseImpact', () => {
  it('never mutates and computes the new daily rate', () => {
    const r = simulateExpenseImpact(4000, 24000, 10);
    expect(r.newRemaining).toBe(20000);
    expect(r.newDailyRate).toBe(2000);
    expect(r.isSafe).toBe(true);
  });
});

describe('getPassedDueDate (charge créée après son échéance)', () => {
  // période du 5 sept. au 4 oct., aujourd'hui le 12 sept.
  it('détecte une échéance déjà passée dans la période', () => {
    const r = getPassedDueDate(10, period, new Date(2026, 8, 12), ledgerStart);
    expect(r?.dueDate).toEqual(new Date(2026, 8, 10));
    expect(r?.beforeLedger).toBe(false);
  });
  it('rien à demander si l’échéance est à venir ou aujourd’hui', () => {
    expect(getPassedDueDate(20, period, new Date(2026, 8, 12), ledgerStart)).toBeNull();
    expect(getPassedDueDate(12, period, new Date(2026, 8, 12), ledgerStart)).toBeNull();
    expect(getPassedDueDate(2, period, new Date(2026, 8, 12), ledgerStart)).toBeNull(); // 2 oct., à venir
  });
  it('signale une échéance antérieure au démarrage du grand livre', () => {
    const r = getPassedDueDate(5, period, new Date(2026, 8, 12), ledgerStart); // ledger : 6 sept.
    expect(r?.beforeLedger).toBe(true);
  });
  it('une charge datée du début de période compte son échéance passée', () => {
    const charge: FixedChargeInterface = { id: 'x', name: 'Loyer', amount: 30000, dueDay: 10, createdAt: period.start.toISOString() };
    expect(calculateLivingAllowance(100000, period, [], [], [], [charge], budgets, ledgerStart).livingAllowance).toBe(70000);
  });
});

describe('échéances du 29, 30 et 31 (dernier jour du mois si le mois est plus court)', () => {
  const day = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

  it('le 31 tombe le 30 dans un mois de 30 jours', () => {
    expect(day(dueDateInMonth(2027, 3, 31))).toBe('2027-4-30'); // avril
    expect(day(dueDateInMonth(2027, 4, 31))).toBe('2027-5-31'); // mai
  });

  it('février : le 28, ou le 29 les années bissextiles', () => {
    expect(day(dueDateInMonth(2027, 1, 31))).toBe('2027-2-28');
    expect(day(dueDateInMonth(2027, 1, 29))).toBe('2027-2-28');
    expect(day(dueDateInMonth(2028, 1, 30))).toBe('2028-2-29');
    expect(day(dueDateInMonth(2028, 1, 29))).toBe('2028-2-29');
  });

  it('un mois au-delà de décembre passe à l’année suivante', () => {
    expect(day(dueDateInMonth(2026, 13, 31))).toBe('2027-2-28');
  });

  it('prochaine échéance d’une charge du 31 en février', () => {
    const next = getNextFixedChargeDueDate(31, new Date(2027, 1, 1), new Date(2027, 1, 28));
    expect(next && day(next)).toBe('2027-2-28');
  });

  it('une charge du 31 est comptée une fois par mois, mois courts compris', () => {
    // Suivi depuis le 1er janvier 2027, période en cours : 1er au 30 avril 2027
    const april = getCurrentPeriod(1, new Date(2027, 3, 15));
    const charge: FixedChargeInterface = {
      id: 'r',
      name: 'Loyer',
      amount: 1000,
      dueDay: 31,
      createdAt: new Date(2027, 0, 1).toISOString(),
    };
    const r = calculateLivingAllowance(10000, april, [], [], [], [charge], [], new Date(2027, 0, 1).toISOString());
    // 31 janv., 28 févr., 31 mars, 30 avr. : 4 échéances
    expect(r.livingAllowance).toBe(6000);
  });
});
