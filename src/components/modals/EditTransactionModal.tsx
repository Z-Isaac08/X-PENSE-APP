import { Save } from 'lucide-react';
import React, { useState } from 'react';
import { toast } from 'react-toastify';
import { useBudgetStore } from '../../stores/budgetStore';
import { useExpenseStore, type ExpenseInterface } from '../../stores/expenseStore';
import { useIncomeStore, type IncomeInterface } from '../../stores/incomeStore';
import { useUserStore } from '../../stores/userStore';
import { useTransferStore } from '../../stores/transferStore';
import { amountInputMode, amountPlaceholder, cleanAmountInput, formatAmountInput } from '../../utils';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { Input } from '../ui/input';
import { BeforeLedgerNote, useIsBeforeLedger } from './BeforeLedgerNote';

export type TransactionType = 'expense' | 'income';

interface EditTransactionModalProps {
  transaction: ExpenseInterface | IncomeInterface;
  type: TransactionType;
  onClose: () => void;
}

const EditTransactionModal: React.FC<EditTransactionModalProps> = ({
  transaction,
  type,
  onClose,
}) => {
  const { updateExpense } = useExpenseStore();
  const { updateIncome } = useIncomeStore();
  const { budgets } = useBudgetStore();
  const { user } = useUserStore();
  const { transfers } = useTransferStore();

  const isExpense = type === 'expense';
  // Une dépense payée par un retrait d'épargne (§5.2) : montant et date verrouillés,
  // sinon le retrait et la dépense ne s'annulent plus dans le Reste à Vivre.
  const isLinkedToSavings = isExpense && transfers.some(t => t.linkedExpenseId === transaction.id);
  const initialName =
    'source' in transaction && transaction.source
      ? transaction.source
      : 'name' in transaction && transaction.name
        ? transaction.name
        : '';
  const initialBudget = 'budget' in transaction && transaction.budget ? transaction.budget : '';
  // Déclarée après initialBudget : elle en dépend (une ancienne dépense rattachée à une épargne reste sélectionnable)
  const spendingBudgets = budgets.filter(b => b.type !== 'savings' || b.id === initialBudget);

  const [name, setName] = useState(initialName);
  const [amount, setAmount] = useState(() => formatAmountInput(String(transaction.amount)));
  const [budgetId, setBudgetId] = useState(initialBudget);
  const [loading, setLoading] = useState(false);

  // Convert ISO string to YYYY-MM-DDTHH:mm format for datetime-local input
  const dateObj = new Date(transaction.date);
  const tzOffset = dateObj.getTimezoneOffset() * 60000;
  const localISOTime = new Date(dateObj.getTime() - tzOffset).toISOString().slice(0, 16);
  const [date, setDate] = useState(localISOTime);
  const beforeLedger = useIsBeforeLedger(date);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (!name.trim() || !amount.trim() || !date || false) {
      toast.error('Veuillez remplir tous les champs obligatoires.');
      return;
    }

    try {
      setLoading(true);

      if (type === 'expense') {
        const updatedData = isLinkedToSavings
          ? { name: name.trim(), budget: budgetId }
          : {
              name: name.trim(),
              amount: cleanAmountInput(amount),
              budget: budgetId,
              date: new Date(date).toISOString(),
            };
        await updateExpense(user.id, transaction.id, updatedData);
        toast.success('Dépense mise à jour avec succès !');
      } else {
        const updatedData = {
          source: name.trim(),
          amount: cleanAmountInput(amount),
          date: new Date(date).toISOString(),
        };
        await updateIncome(user.id, transaction.id, updatedData);
        toast.success('Revenu mis à jour avec succès !');
      }
      onClose();
    } catch (error) {
      console.error(error);
      toast.error('Erreur lors de la mise à jour de la transaction.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent className="sm:max-w-md">

        <div className="mb-6">
          <span
            className={`text-xs font-semibold uppercase tracking-wider ${isExpense ? 'text-danger' : 'text-success'}`}
          >
            {isExpense ? 'Dépense' : 'Revenu'}
          </span>
          <DialogTitle className="text-2xl font-bold tracking-tight mt-0.5 text-foreground">
            Modifier la transaction
          </DialogTitle>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="space-y-1.5">
            <label htmlFor="edittransactionmodal-champ" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              {isExpense ? 'Description *' : 'Source du revenu *'}
            </label>
            <Input
              id="edittransactionmodal-champ"
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder={isExpense ? 'Ex: Courses supermarché' : 'Ex: Salaire, Bourse'}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="edittransactionmodal-montant" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              Montant *
            </label>
            <Input
              id="edittransactionmodal-montant"
              type="text"
              value={amount}
              onChange={e => setAmount(formatAmountInput(e.target.value))}
              inputMode={amountInputMode()}
              placeholder={amountPlaceholder()}
              disabled={isLinkedToSavings}
              aria-describedby={isLinkedToSavings ? 'linked-savings-hint' : undefined}
              required
            />
            {isLinkedToSavings && (
              <p id="linked-savings-hint" className="text-xs text-muted-foreground">
                Payée par un retrait d'épargne : pour changer le montant ou la date, supprimez
                l'opération et refaites-la.
              </p>
            )}
          </div>

          {isExpense && (
            <div className="space-y-1.5">
              <label htmlFor="edittransactionmodal-categorie" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Catégorie
              </label>
              <select
                id="edittransactionmodal-categorie"
                value={budgetId}
                onChange={e => setBudgetId(e.target.value)}
                className="w-full h-11 rounded-xl border border-input bg-white/50 dark:bg-neutral-800/50 px-3.5 text-base sm:text-sm focus:border-primary focus:ring-2 focus:ring-ring/20 outline-none transition-all dark:text-white cursor-pointer"
              >
                <option value="">Sans catégorie</option>
                {spendingBudgets.map(b => (
                  <option key={b.id} value={b.id} className="text-[#1f1f1f]">
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="edittransactionmodal-date-heure" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              Date & Heure *
            </label>
            <Input
              id="edittransactionmodal-date-heure"
              type="datetime-local"
              value={date}
              onChange={e => setDate(e.target.value)}
              disabled={isLinkedToSavings}
              required
            />
          </div>

          {beforeLedger && <BeforeLedgerNote kind={isExpense ? 'expense' : 'income'} />}

          <div className="pt-3 flex gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              className="flex-1 text-sm font-semibold"
            >
              Annuler
            </Button>
            <Button
              type="submit"
              variant="glow"
              isLoading={loading}
              className="flex-1 gap-2 text-sm font-semibold"
            >
              <Save size={16} />
              Enregistrer
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditTransactionModal;
