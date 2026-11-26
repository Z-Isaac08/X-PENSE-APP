import { Save, X } from 'lucide-react';
import React, { useState } from 'react';
import { toast } from 'react-toastify';
import type { BudgetInterface, BudgetType } from '../../stores/budgetStore';
import { useBudgetStore } from '../../stores/budgetStore';
import { useUserStore } from '../../stores/userStore';
import { Button } from '../ui/button';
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
  const [amount, setAmount] = useState(budget.amount?.toString() || '');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (!name.trim()) {
      toast.error('Le nom est requis.');
      return;
    }

    if ((type === 'capped' || type === 'savings') && (!amount.trim() || isNaN(Number(amount)))) {
      toast.error(
        type === 'capped'
          ? 'Le plafond doit être un nombre valide.'
          : "L'objectif d'épargne doit être un nombre valide."
      );
      return;
    }

    try {
      setLoading(true);
      const updatedBudget: { name: string; type: BudgetType; amount?: number } = {
        name: name.trim(),
        type,
      };
      if (type === 'capped' || type === 'savings') updatedBudget.amount = Number(amount);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-neutral-900 w-full max-w-md p-6 sm:p-7 rounded-3xl border border-neutral-200/80 dark:border-white/10 shadow-2xl relative">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl text-neutral-400 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
          title="Fermer"
        >
          <X size={18} />
        </button>

        <div className="mb-6">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#3170dd]">
            Gestion du budget
          </span>
          <h2 className="text-2xl font-bold tracking-tight mt-0.5 text-neutral-900 dark:text-neutral-100">
            Modifier la catégorie
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              Nom de la catégorie *
            </label>
            <Input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Ex: Alimentation"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              Type de budget *
            </label>
            <select
              value={type}
              onChange={e => setType(e.target.value as BudgetType)}
              className="w-full h-11 rounded-xl border border-neutral-200/80 dark:border-white/10 bg-white/50 dark:bg-neutral-800/50 px-3.5 text-sm focus:border-[#3170dd] focus:ring-2 focus:ring-[#3170dd]/20 outline-none transition-all dark:text-white cursor-pointer"
            >
              <option value="capped">Budget plafonné (limite de dépense)</option>
              <option value="tracking">Suivi libre (sans plafond)</option>
              <option value="savings">Objectif d'épargne (cagnotte)</option>
            </select>
          </div>

          {(type === 'capped' || type === 'savings') && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                {type === 'capped' ? 'Plafond de dépense *' : "Objectif d'épargne *"}
              </label>
              <Input
                type="number"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder={
                  type === 'capped' ? 'Montant maximum (ex: 300)' : 'Montant cible (ex: 300)'
                }
                min="0"
                step="any"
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
      </div>
    </div>
  );
};

export default EditCategoryModal;
