import React, { useState } from 'react';
import { dateInputToIso, todayInputValue } from '../../utils/period';
import { useIncomeStore } from '../../stores/incomeStore';
import { useUserStore } from '../../stores/userStore';
import { cleanAmountInput, formatAmountInput, amountInputMode, amountPlaceholder } from '../../utils';
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui';

interface AddIncomeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AddIncomeModal: React.FC<AddIncomeModalProps> = ({ isOpen, onClose }) => {
  const { user } = useUserStore();
  const { addIncome } = useIncomeStore();

  const [source, setSource] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [date, setDate] = useState<string>(todayInputValue());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const amountNum = cleanAmountInput(amount);

    if (!source.trim() || isNaN(amountNum) || amountNum <= 0) {
      setError('Veuillez remplir tous les champs correctement');
      return;
    }

    try {
      setIsLoading(true);

      if (!user) {
        throw new Error('User not found');
      }

      await addIncome(user.id, {
        source: source.trim(),
        amount: amountNum,
        date: dateInputToIso(date),
      });

      // Reset form
      setSource('');
      setAmount('');
      setDate(todayInputValue());
      onClose();
    } catch (err) {
      console.error('Error adding income:', err);
      setError("Erreur lors de l'ajout du revenu. Veuillez réessayer.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => !open && onClose()}>
      <DialogContent className="w-full max-w-md p-6 bg-card rounded-3xl shadow-xl border border-border">
        <DialogHeader className="pb-4 border-b border-neutral-100 dark:border-neutral-800">
          <DialogTitle className="text-xl font-bold text-foreground">
            Ajouter un Revenu
          </DialogTitle>
          <p className="text-xs text-muted-foreground mt-1">
            Enregistrez une entrée d'argent dans votre pot commun.
          </p>
        </DialogHeader>

        {error && (
          <div className="my-4 p-3 bg-danger/10 border border-danger/30 rounded-xl text-danger text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div>
            <label htmlFor="addincomemodal-source-du-revenu" className="block text-xs font-semibold text-muted-foreground mb-1.5 ml-1">
              Source du revenu
            </label>
            <input
              id="addincomemodal-source-du-revenu"
              type="text"
              placeholder="Ex: Salaire, Bourse, Aide familiale, Job..."
              value={source}
              onChange={e => setSource(e.target.value)}
              className="w-full h-12 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-4 text-sm text-foreground placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-success/60 focus:border-transparent transition-all"
            />
          </div>

          <div>
            <label htmlFor="addincomemodal-montant" className="block text-xs font-semibold text-muted-foreground mb-1.5 ml-1">
              Montant
            </label>
            <input
              id="addincomemodal-montant"
              type="text"
              inputMode={amountInputMode()}
              placeholder={amountPlaceholder()}
              value={amount}
              onChange={e => setAmount(formatAmountInput(e.target.value))}
              className="w-full h-12 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-4 text-sm text-foreground placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-success/60 focus:border-transparent transition-all"
            />
          </div>

          <div>
            <label htmlFor="addincomemodal-date" className="block text-xs font-semibold text-muted-foreground mb-1.5 ml-1">
              Date
            </label>
            <input
              id="addincomemodal-date"
              type="date"
              value={date}
              onChange={e => setDate(e.target.value)}
              className="w-full h-12 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-4 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-success/60 focus:border-transparent transition-all"
            />
          </div>

          <div className="p-3 bg-success/10 border border-success/20 rounded-xl text-success text-xs leading-relaxed">
            <strong>Fonctionnement :</strong> Ce revenu rejoint directement votre <strong>Reste à Vivre (pot commun)</strong>. Vous pourrez ensuite allouer des fonds à vos différentes catégories (Alimentation, Loisirs, Épargne) via le bouton <em>Verser / Déplacer</em>.
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1 rounded-xl">
              Annuler
            </Button>
            <Button type="submit" variant="outline-success" disabled={isLoading} className="flex-1 rounded-xl">
              {isLoading ? 'Ajout...' : 'Ajouter le Revenu'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
