import { Save } from 'lucide-react';
import React, { useState } from 'react';
import { toast } from 'react-toastify';
import type { BudgetInterface, BudgetType } from '../../stores/budgetStore';
import { useBudgetStore } from '../../stores/budgetStore';
import { useUserStore } from '../../stores/userStore';
import { amountInputMode, amountPlaceholder, cleanAmountInput, formatAmountInput } from '../../utils';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog';
import { Input } from '../ui/input';

interface EditCategoryModalProps {
  budget: BudgetInterface;
  onClose: () => void;
}

const EditCategoryModal: React.FC<EditCategoryModalProps> = ({ budget, onClose }) => {
  const { updateBudget } = useBudgetStore();
  const { user } = useUserStore();

  const [name, setName] = useState(budget.name);
  const [type, setType] = useState<BudgetType>(budget.type);
  const [amount, setAmount] = useState(() => (budget.amount ? formatAmountInput(String(budget.amount)) : ''));
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (!name.trim()) {
      toast.error('Le nom est requis.');
      return;
    }

    if ((type === 'capped' || type === 'savings') && !(cleanAmountInput(amount) > 0)) {
      toast.error(
        type === 'capped'
          ? 'Le plafond doit être un montant supérieur à 0.'
          : "L'objectif d'épargne doit être un montant supérieur à 0."
      );
      return;
    }

    try {
      setLoading(true);
      const updatedBudget: { name: string; type: BudgetType; amount?: number } = {
        name: name.trim(),
        type,
      };
      if (type === 'capped' || type === 'savings') updatedBudget.amount = cleanAmountInput(amount);
      else if (budget.type === 'savings' || budget.type === 'capped') updatedBudget.amount = 0;
      await updateBudget(user.id, budget.id, updatedBudget);
      toast.success('Catégorie mise à jour avec succès !');
      onClose();
    } catch (error) {
      console.error(error);
      toast.error('Erreur lors de la mise à jour de la catégorie.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open onOpenChange={open => !open && onClose()}>
      <DialogContent className="sm:max-w-md">

        <div className="mb-6">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary-text">
            Gestion du budget
          </span>
          <DialogTitle className="text-2xl font-bold tracking-tight mt-0.5 text-foreground">
            Modifier la catégorie
          </DialogTitle>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="space-y-1.5">
            <label htmlFor="editcategorymodal-nom-de-la-categorie" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              Nom de la catégorie *
            </label>
            <Input
              id="editcategorymodal-nom-de-la-categorie"
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Ex: Alimentation"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="editcategorymodal-type-de-budget" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              Type de budget *
            </label>
            <select
              id="editcategorymodal-type-de-budget"
              value={type}
              onChange={e => setType(e.target.value as BudgetType)}
              className="w-full h-11 rounded-xl border border-input bg-white/50 dark:bg-neutral-800/50 px-3.5 text-base sm:text-sm focus:border-primary focus:ring-2 focus:ring-ring/20 outline-none transition-all dark:text-white cursor-pointer"
            >
              <option value="capped">Budget plafonné (limite de dépense)</option>
              <option value="tracking">Suivi libre (sans plafond)</option>
              <option value="savings">Objectif d'épargne (cagnotte)</option>
            </select>
          </div>

          {(type === 'capped' || type === 'savings') && (
            <div className="space-y-1.5">
              <label htmlFor="editcategorymodal-champ" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                {type === 'capped' ? 'Plafond de dépense *' : "Objectif d'épargne *"}
              </label>
              <Input
                id="editcategorymodal-champ"
                type="text"
                inputMode={amountInputMode()}
                value={amount}
                onChange={e => setAmount(formatAmountInput(e.target.value))}
                placeholder={amountPlaceholder()}
                required
              />
            </div>
          )}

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

export default EditCategoryModal;
