import { CircleMinus } from 'lucide-react';
import { dateInputToIso, todayInputValue } from '../../utils/period';
import React, { useState } from 'react';
import { toast } from 'react-toastify';
import { useBudgetStore } from '../../stores/budgetStore';
import { useExpenseStore } from '../../stores/expenseStore';
import { useFixedChargeStore } from '../../stores/fixedChargeStore';
import { useIncomeStore } from '../../stores/incomeStore';
import { useTransferStore } from '../../stores/transferStore';
import { useUserStore } from '../../stores/userStore';
import { cleanAmountInput, formatAmountInput, formatCurrency, amountInputMode, amountPlaceholder } from '../../utils';
import { runNotificationEngine } from '../notifications/notificationEngine';
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui';
import { BeforeLedgerNote, useIsBeforeLedger } from './BeforeLedgerNote';

interface AddExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AddExpenseModal: React.FC<AddExpenseModalProps> = ({ isOpen, onClose }) => {
  const { user } = useUserStore();
  const { budgets } = useBudgetStore();
  const { addExpense } = useExpenseStore();

  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [budgetId, setBudgetId] = useState('');
  const [date, setDate] = useState(todayInputValue());
  const beforeLedger = useIsBeforeLedger(date);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const resetForm = () => {
    setName('');
    setAmount('');
    setBudgetId('');
    setDate(todayInputValue());
    setError('');
  };

  const executeExpenseCreation = async (
    expenseName: string,
    amountNum: number,
    bId: string,
    expenseDate: string
  ) => {
    if (!user) return;
    await addExpense(user.id, {
      name: expenseName,
      amount: amountNum,
      budget: bId,
      date: dateInputToIso(expenseDate),
    });
    const currentBudgets = useBudgetStore.getState().budgets;
    const allExpenses = useExpenseStore.getState().expenses;
    const allIncomes = useIncomeStore.getState().incomes;
    const allTransfers = useTransferStore.getState().transfers;
    const allFixed = useFixedChargeStore.getState().fixedCharges;
    await runNotificationEngine(
      user.id,
      allExpenses,
      allIncomes,
      currentBudgets,
      allTransfers,
      allFixed
    );
    toast.success('Dépense ajoutée avec succès !');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const amountNum = cleanAmountInput(amount);

    if (!name.trim() || isNaN(amountNum) || amountNum <= 0) {
      setError('Veuillez saisir une description et un montant valide.');
      return;
    }

    try {
      setIsLoading(true);
      await executeExpenseCreation(name.trim(), amountNum, budgetId, date);
      resetForm();
      onClose();
    } catch (err) {
      console.error('Error adding expense:', err);
      setError("Erreur lors de l'ajout de la dépense. Veuillez réessayer.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="pb-4 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-danger/10 border border-danger/20 text-danger">
              <CircleMinus className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-danger block">
                Sortie d'argent
              </span>
              <DialogTitle className="text-xl font-bold text-foreground">
                Nouvelle dépense
              </DialogTitle>
            </div>
          </div>
        </DialogHeader>

        {error && (
          <div className="p-3 bg-danger/10 border border-danger/30 rounded-xl text-danger text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div>
            <label htmlFor="addexpensemodal-description" className="block text-xs font-semibold text-muted-foreground mb-1.5 ml-1">
              Description
            </label>
            <input
              id="addexpensemodal-description"
              type="text"
              placeholder="Ex : Courses, Restaurant, Transport..."
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full h-12 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-4 text-base sm:text-sm text-foreground placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-danger/60 focus:border-transparent transition-all"
            />
          </div>

          <div>
            <label htmlFor="addexpensemodal-montant" className="block text-xs font-semibold text-muted-foreground mb-1.5 ml-1">
              Montant
            </label>
            <input
              id="addexpensemodal-montant"
              type="text"
              inputMode={amountInputMode()}
              placeholder={amountPlaceholder()}
              value={amount}
              onChange={e => setAmount(formatAmountInput(e.target.value))}
              className="w-full h-12 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-4 text-base sm:text-sm text-foreground placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-danger/60 focus:border-transparent transition-all"
            />
          </div>

          <div>
            <label htmlFor="addexpensemodal-categorie-facultatif" className="block text-xs font-semibold text-muted-foreground mb-1.5 ml-1">
              Catégorie (facultatif)
            </label>
            <select
              id="addexpensemodal-categorie-facultatif"
              value={budgetId}
              onChange={e => setBudgetId(e.target.value)}
              className="w-full h-12 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-input px-4 text-base sm:text-sm text-foreground appearance-none focus:outline-none focus:ring-2 focus:ring-danger/60 focus:border-transparent transition-all cursor-pointer"
            >
              <option value="">Sélectionner une catégorie...</option>
              {budgets
                .filter(b => b.type !== 'savings')
                .map(b => (
                  <option
                    key={b.id}
                    value={b.id}
                    className="text-foreground bg-card"
                  >
                    {b.name}
                    {b.type === 'capped'
                      ? ` - Plafond ${formatCurrency(b.amount || 0)}`
                      : b.type === 'savings'
                        ? ' - Épargne'
                        : ' - Suivi libre'}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label htmlFor="addexpensemodal-date" className="block text-xs font-semibold text-muted-foreground mb-1.5 ml-1">
              Date
            </label>
            <input
              id="addexpensemodal-date"
              type="date"
              value={date}
              onChange={e => setDate(e.target.value)}
              className="w-full h-12 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-4 text-base sm:text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-danger/60 focus:border-transparent transition-all"
            />
          </div>

          {beforeLedger ? (
            <BeforeLedgerNote kind="expense" />
          ) : (
            <div className="p-3 bg-danger/8 border border-danger/20 rounded-xl text-danger text-xs leading-relaxed">
              <strong>Fonctionnement :</strong> Cette dépense sera déduite de votre Reste à Vivre.
              Pour une catégorie plafonnée, elle s'ajoute aussi au suivi du plafond; le dépasser ne
              crée aucun transfert automatique.
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1 rounded-xl">
              Annuler
            </Button>
            <Button
              type="submit"
              variant="outline-destructive"
              disabled={isLoading}
              className="flex-1 rounded-xl"
            >
              {isLoading ? 'Ajout...' : 'Ajouter la dépense'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
