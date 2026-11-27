import { CirclePlus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'react-toastify';
import { useBudgetStore, type BudgetInterface } from '../../stores/budgetStore';
import { useExpenseStore } from '../../stores/expenseStore';
import { useFixedChargeStore } from '../../stores/fixedChargeStore';
import { useIncomeStore } from '../../stores/incomeStore';
import { useTransferStore } from '../../stores/transferStore';
import { useUserStore } from '../../stores/userStore';
import { cleanAmountInput, formatAmountInput, amountInputMode, amountPlaceholder } from '../../utils';
import { runNotificationEngine } from '../notifications/notificationEngine';
import { Button, Card } from '../ui';

const IncomeForm = ({
  bare = false,
}: {
  budget?: BudgetInterface | null;
  bare?: boolean;
}) => {
  const [newIncome, setNewIncome] = useState({
    name: '',
    amount: '',
  });
  const { addIncome } = useIncomeStore();
  const { user } = useUserStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newIncome.name.trim() === '' || newIncome.amount.trim() === '') {
      toast.error('Veuillez entrer la source et le montant du revenu.');
      return;
    }

    try {
      const incomeData = {
        source: newIncome.name.trim(),
        amount: cleanAmountInput(newIncome.amount),
        date: new Date().toISOString(),
      };
      await addIncome(user!.id, incomeData);

      // Moteur unifié de notification
      const currentBudgets = useBudgetStore.getState().budgets;
      const currentIncomes = useIncomeStore.getState().incomes;
      const currentExpenses = useExpenseStore.getState().expenses;
      const currentTransfers = useTransferStore.getState().transfers;
      const currentFixed = useFixedChargeStore.getState().fixedCharges;

      await runNotificationEngine(
        user!.id,
        currentExpenses,
        currentIncomes,
        currentBudgets,
        currentTransfers,
        currentFixed
      );

      toast.success('Revenu ajouté avec succès au Pot Commun !');
      setNewIncome({ name: '', amount: '' });
    } catch (error) {
      console.error(error);
      toast.error("Erreur lors de l'ajout du revenu.");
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
          <span className="text-[11px] font-semibold uppercase tracking-wider text-success block mb-1">
            Entrée d’argent • Pot Commun
          </span>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Nouveau revenu
          </h2>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="incomeform-source-du-revenu" className="block text-xs font-semibold text-muted-foreground mb-1.5 ml-1">
              Source du revenu
            </label>
            <input
              id="incomeform-source-du-revenu"
              type="text"
              className="w-full h-12 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-4 text-base sm:text-sm text-foreground placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-success/60 focus:border-transparent transition-all"
              value={newIncome.name}
              placeholder="Ex : Salaire, Bourse, Freelance, Cadeau..."
              onChange={e => setNewIncome({ ...newIncome, name: e.target.value })}
              required
            />
          </div>

          <div>
            <label htmlFor="incomeform-montant" className="block text-xs font-semibold text-muted-foreground mb-1.5 ml-1">
              Montant
            </label>
            <input
              inputMode={amountInputMode()}
              id="incomeform-montant"
              type="text"
              className="w-full h-12 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-4 text-base sm:text-sm text-foreground placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-success/60 focus:border-transparent transition-all"
              value={newIncome.amount}
              placeholder={amountPlaceholder()}
              onChange={e =>
                setNewIncome({ ...newIncome, amount: formatAmountInput(e.target.value) })
              }
              required
            />
          </div>
        </div>

        <Button variant="success" className="w-full h-12 mt-2 font-bold" type="submit">
          <CirclePlus className="w-5 h-5" />
          <span>Ajouter au Reste à Vivre</span>
        </Button>
      </form>
    </Card>
  );
};

export default IncomeForm;
