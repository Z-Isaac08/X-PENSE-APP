import { CirclePlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { useBudgetStore, type BudgetInterface } from '../../stores/budgetStore';
import { useExpenseStore } from '../../stores/expenseStore';
import { useFixedChargeStore } from '../../stores/fixedChargeStore';
import { useIncomeStore } from '../../stores/incomeStore';
import { usePreferencesStore } from '../../stores/preferencesStore';
import { useTransferStore } from '../../stores/transferStore';
import { useUserStore } from '../../stores/userStore';
import { cleanAmountInput, formatAmountInput, amountInputMode, amountPlaceholder } from '../../utils';
import { getCurrentPeriod, isDateInPeriod } from '../../utils/period';
import { notifyIfHighExpense, runNotificationEngine } from '../notifications/notificationEngine';
import { Button, Card } from '../ui';

const ExpenseForm = ({
  budget,
  bare = false,
}: {
  budget: BudgetInterface | null;
  bare?: boolean;
}) => {
  const [newExpense, setNewExpense] = useState({
    name: '',
    amount: '',
    budgetId: budget ? budget.id : '',
  });

  const { addExpense } = useExpenseStore();
  const { budgets } = useBudgetStore();
  const { fiscalMonthStart } = usePreferencesStore();
  const { user } = useUserStore();

  const currentPeriod = useMemo(() => getCurrentPeriod(fiscalMonthStart || 1), [fiscalMonthStart]);

  const executeExpenseCreation = async (
    expenseName: string,
    amountNum: number,
    budgetId: string
  ) => {
    if (!user) return;

    const expenseData = {
      name: expenseName,
      amount: amountNum,
      budget: budgetId,
      date: new Date().toISOString(),
    };

    const createdExpense = await addExpense(user.id, expenseData);

    const currentBudgets = useBudgetStore.getState().budgets;
    const targetBudget = currentBudgets.find(b => b.id === expenseData.budget);
    const allIncomes = useIncomeStore.getState().incomes;
    const allExpenses = useExpenseStore.getState().expenses;
    const allTransfers = useTransferStore.getState().transfers;
    const allFixedCharges = useFixedChargeStore.getState().fixedCharges;

    const totalPeriodIncome = allIncomes
      .filter(i => isDateInPeriod(new Date(i.date), currentPeriod))
      .reduce((s, i) => s + (i.amount || 0), 0);

    await notifyIfHighExpense(user.id, createdExpense, targetBudget, totalPeriodIncome);
    await runNotificationEngine(
      user.id,
      allExpenses,
      allIncomes,
      currentBudgets,
      allTransfers,
      allFixedCharges
    );

    toast.success('Dépense ajoutée avec succès !');
    setNewExpense({ name: '', amount: '', budgetId: budget ? budget.id : '' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = cleanAmountInput(newExpense.amount);
    const budgetId = newExpense.budgetId;

    if (newExpense.name.trim() === '' || isNaN(amountNum) || amountNum <= 0) {
      toast.error('Veuillez entrer une description et un montant valide.');
      return;
    }

    try {
      await executeExpenseCreation(newExpense.name, amountNum, budgetId);
    } catch (error) {
      console.error(error);
      toast.error("Erreur lors de l'ajout de la dépense.");
    }
  };

  return (
    <Card
      className={
        bare
          ? 'w-full h-full flex flex-col justify-between bg-white/40 dark:bg-white/5 backdrop-blur-md border border-border p-6 md:p-7 rounded-3xl shadow-sm'
          : 'w-full h-full flex flex-col justify-between p-6 md:p-8 rounded-3xl border border-border bg-card text-foreground shadow-xl'
      }
    >
      <form className="flex flex-col h-full justify-between gap-5" onSubmit={handleSubmit}>
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-danger block mb-1">
            Sortie d’argent
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Nouvelle dépense
          </h2>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="expenseform-description" className="block text-xs font-semibold text-muted-foreground mb-1.5 ml-1">
              Description
            </label>
            <input
              id="expenseform-description"
              type="text"
              className="w-full h-12 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-4 text-base sm:text-sm text-foreground placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-danger/60 focus:border-transparent transition-all"
              value={newExpense.name}
              placeholder="Ex : Courses du week-end"
              onChange={e => setNewExpense({ ...newExpense, name: e.target.value })}
              required
            />
          </div>

          <div>
            <label htmlFor="expenseform-montant" className="block text-xs font-semibold text-muted-foreground mb-1.5 ml-1">
              Montant
            </label>
            <input
              inputMode={amountInputMode()}
              id="expenseform-montant"
              type="text"
              className="w-full h-12 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-4 text-base sm:text-sm text-foreground placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-danger/60 focus:border-transparent transition-all"
              value={newExpense.amount}
              placeholder={amountPlaceholder()}
              onChange={e =>
                setNewExpense({ ...newExpense, amount: formatAmountInput(e.target.value) })
              }
              required
            />
          </div>

          {!budget && (
            <div>
              <label htmlFor="expenseform-categorie-associee-facultatif" className="block text-xs font-semibold text-muted-foreground mb-1.5 ml-1">
                Catégorie associée (facultatif)
              </label>
              <select
                id="expenseform-categorie-associee-facultatif"
                className="w-full h-12 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-input px-4 text-base sm:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-danger/60 focus:border-transparent transition-all cursor-pointer"
                value={newExpense.budgetId}
                onChange={e => setNewExpense({ ...newExpense, budgetId: e.target.value })}
              >
                <option value="">Aucune catégorie</option>
                {budgets
                  .filter(b => b.type !== 'savings')
                  .map(b => (
                    <option
                      key={b.id}
                      value={b.id}
                      className="text-foreground bg-card"
                    >
                      {b.name} (
                      {b.type === 'capped'
                        ? 'Plafonné'
                        : b.type === 'savings'
                          ? 'Cagnotte'
                          : 'Suivi libre'}
                      )
                    </option>
                  ))}
              </select>
            </div>
          )}
        </div>

        <Button variant="destructive" className="w-full h-12 mt-2 font-bold" type="submit">
          <CirclePlus className="w-5 h-5" />
          <span>Ajouter la dépense</span>
        </Button>
      </form>
    </Card>
  );
};

export default ExpenseForm;
