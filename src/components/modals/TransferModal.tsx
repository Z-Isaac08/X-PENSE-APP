import { ArrowDownCircle, ArrowLeftRight, ArrowUpCircle, ChevronDown, Repeat } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useBudgetStore } from '../../stores/budgetStore';
import { useExpenseStore } from '../../stores/expenseStore';
import { useFixedChargeStore } from '../../stores/fixedChargeStore';
import { useIncomeStore } from '../../stores/incomeStore';
import { useTransferStore } from '../../stores/transferStore';
import { useUserStore } from '../../stores/userStore';
import { cleanAmountInput, formatAmountInput, amountInputMode, amountPlaceholder } from '../../utils';
import { runNotificationEngine } from '../notifications/notificationEngine';
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui';

interface TransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialEnvelopeId?: string;
  initialDirection?: TransferDirection;
}

export type TransferDirection =
  | 'deposit'
  | 'withdraw'
  | 'move_between_savings'
  | 'withdraw_and_spend';

export const TransferModal: React.FC<TransferModalProps> = ({
  isOpen,
  onClose,
  initialEnvelopeId,
  initialDirection = 'deposit',
}) => {
  const { user } = useUserStore();
  const { budgets, getAllBudgets } = useBudgetStore();
  const { addTransfer, updateTransfer, deleteTransfer } = useTransferStore();
  const { addExpense, deleteExpense } = useExpenseStore();

  const [selectedEnvelope, setSelectedEnvelope] = useState<string>(initialEnvelopeId || '');
  const [amount, setAmount] = useState<string>('');
  const [direction, setDirection] = useState<TransferDirection>(initialDirection);
  const [targetCategory, setTargetCategory] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');

  // Synchroniser les props initiales lors de l'ouverture
  useEffect(() => {
    if (isOpen) {
      if (initialEnvelopeId) setSelectedEnvelope(initialEnvelopeId);
      if (initialDirection) setDirection(initialDirection);
    }
  }, [isOpen, initialEnvelopeId, initialDirection]);

  // Recharger les catégories depuis la DB dès que la modal s'ouvre
  useEffect(() => {
    if (isOpen && user?.id) {
      getAllBudgets(user.id);
    }
  }, [isOpen, user?.id, getAllBudgets]);

  // Les transferts déplacent uniquement les fonds des cagnottes d'épargne.
  const categories = budgets.filter(b => b.type === 'savings');

  const targetSavings = categories.filter(b => b.id !== selectedEnvelope);
  const spendingCategories = budgets.filter(b => b.type === 'capped' || b.type === 'tracking');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const amountNum = cleanAmountInput(amount);

    if (!selectedEnvelope || !amount || isNaN(amountNum) || amountNum <= 0) {
      setError('Veuillez sélectionner une catégorie et indiquer un montant valide');
      return;
    }

    if (
      (direction === 'move_between_savings' || direction === 'withdraw_and_spend') &&
      !targetCategory
    ) {
      setError('Veuillez sélectionner une catégorie de destination');
      return;
    }

    try {
      setIsLoading(true);
      const today = new Date().toISOString();

      if (!user) {
        throw new Error('Utilisateur non connecté');
      }

      const transferDirection: 'pot_to_envelope' | 'envelope_to_pot' | 'envelope_to_envelope' =
        direction === 'deposit'
          ? 'pot_to_envelope'
          : direction === 'move_between_savings'
            ? 'envelope_to_envelope'
            : 'envelope_to_pot';

      const sourceCatName = categories.find(e => e.id === selectedEnvelope)?.name || 'Catégorie';
      const targetCategories =
        direction === 'move_between_savings' ? targetSavings : spendingCategories;
      const destCatName = targetCategories.find(e => e.id === targetCategory)?.name || 'Catégorie';

      const transferData = {
        amount: amountNum,
        direction: transferDirection,
        budgetId: selectedEnvelope,
        targetBudgetId: direction === 'move_between_savings' ? targetCategory : undefined,
        description:
          direction === 'deposit'
            ? `Versement vers ${sourceCatName}`
            : direction === 'withdraw'
              ? `Retrait de ${sourceCatName}`
              : direction === 'move_between_savings'
                ? `Déplacement de ${sourceCatName} vers ${destCatName}`
                : `Retrait de ${sourceCatName} pour ${destCatName}`,
        date: today,
      };

      const createdTransfer = await addTransfer(user.id, transferData);

      if (direction === 'withdraw_and_spend') {
        let linkedExpenseId: string | undefined;
        try {
          const createdExpense = await addExpense(user.id, {
            name: `Dépense depuis l'épargne ${sourceCatName}`,
            amount: amountNum,
            budget: targetCategory,
            date: today,
          });
          linkedExpenseId = createdExpense.id;
          await updateTransfer(user.id, createdTransfer.id, {
            linkedExpenseId,
          });
        } catch (error) {
          if (linkedExpenseId) await deleteExpense(user.id, linkedExpenseId);
          await deleteTransfer(user.id, createdTransfer.id);
          throw error;
        }

        try {
          await runNotificationEngine(
            user.id,
            useExpenseStore.getState().expenses,
            useIncomeStore.getState().incomes,
            useBudgetStore.getState().budgets,
            useTransferStore.getState().transfers,
            useFixedChargeStore.getState().fixedCharges
          );
        } catch (error) {
          console.error('Erreur lors du déclenchement des notifications:', error);
        }
      }

      // Reset form
      setSelectedEnvelope('');
      setAmount('');
      setDirection('deposit');
      setTargetCategory('');
      onClose();
    } catch (err) {
      console.error('Error creating transfer:', err);
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Erreur lors du transfert. Veuillez réessayer.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const selectedCategoryName =
    categories.find(e => e.id === selectedEnvelope)?.name || 'la catégorie';

  const actionOptions = [
    {
      id: 'deposit' as TransferDirection,
      title: 'Verser dans la catégorie',
      subtitle: `Alloue du budget à ${selectedEnvelope ? selectedCategoryName : 'la catégorie'} depuis le Reste à Vivre`,
      icon: ArrowDownCircle,
    },
    {
      id: 'withdraw' as TransferDirection,
      title: 'Récupérer dans le Reste à Vivre',
      subtitle: `Retire de ${selectedEnvelope ? selectedCategoryName : 'la catégorie'} pour augmenter le Reste à Vivre`,
      icon: ArrowUpCircle,
    },
    {
      id: 'move_between_savings' as TransferDirection,
      title: 'Déplacer entre cagnottes',
      subtitle: `Déplace des fonds de ${selectedEnvelope ? selectedCategoryName : 'la cagnotte source'} vers une autre épargne`,
      icon: ArrowLeftRight,
    },
    {
      id: 'withdraw_and_spend' as TransferDirection,
      title: 'Retirer et dépenser',
      subtitle: `Retire de ${selectedEnvelope ? selectedCategoryName : 'l’épargne'} pour enregistrer une dépense réelle`,
      icon: ArrowLeftRight,
    },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={open => !open && onClose()}>
      <DialogContent className="w-full max-w-lg max-h-[92vh] overflow-y-auto p-6 bg-card rounded-3xl shadow-2xl border border-border">
        <DialogHeader className="pb-4 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-savings/10 dark:bg-cyan-500/20 text-savings border border-savings/20">
              <Repeat className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold text-foreground">
                Verser / Déplacer de l'argent
              </DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Gérez les mouvements entre votre Reste à Vivre et vos catégories.
              </p>
            </div>
          </div>
        </DialogHeader>

        {error && (
          <div className="my-3 p-3 bg-danger/10 border border-danger/30 rounded-xl text-danger text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {/* Action Selection (Radio Cards au design soigné) */}
          <div>
            <p id="transfermodal-type-d-operation-groupe" className="block text-xs font-semibold text-muted-foreground mb-2 ml-1">
              Type d'opération
            </p>
            <div role="group" aria-labelledby="transfermodal-type-d-operation-groupe" className="space-y-2">
              {actionOptions.map(option => {
                const isSelected = direction === option.id;
                const IconComponent = option.icon;
                return (
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    key={option.id}
                    onClick={() => setDirection(option.id)}
                    className={`group relative flex items-center gap-3.5 p-3.5 rounded-2xl border transition-all duration-150 cursor-pointer select-none ${
                      isSelected
                        ? 'border-savings/70 bg-savings/10 dark:bg-cyan-500/15 ring-1 ring-savings/30 shadow-sm shadow-cyan-500/10'
                        : 'border-neutral-200/90 dark:border-white/10 bg-neutral-50/50 dark:bg-white/[0.02] hover:bg-neutral-100/70 dark:hover:bg-white/[0.05] hover:border-neutral-300 dark:hover:border-white/20'
                    }`}
                  >
                    {/* Indicateur Radio Personnalisé */}
                    <span
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-150 ${
                        isSelected
                          ? 'border-cyan-500 bg-cyan-500 shadow-sm shadow-cyan-500/40'
                          : 'border-neutral-300 dark:border-neutral-600 bg-transparent group-hover:border-neutral-400'
                      }`}
                    >
                      {isSelected && <span className="block w-2 h-2 rounded-full bg-white" />}
                    </span>

                    {/* Icône thématique */}
                    <span
                      className={`p-2 rounded-xl shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-savings/20 text-savings'
                          : 'bg-neutral-200/60 dark:bg-neutral-800 text-muted-foreground'
                      }`}
                    >
                      <IconComponent className="w-4 h-4" />
                    </span>

                    {/* Textes */}
                    <span className="block flex-1 min-w-0">
                      <span
                        className={`text-sm font-semibold transition-colors ${
                          isSelected
                            ? 'text-cyan-950 dark:text-cyan-100'
                            : 'text-foreground'
                        }`}
                      >
                        {option.title}
                      </span>
                      <span className="block text-xs text-muted-foreground truncate">
                        {option.subtitle}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Catégories : Source & Destination (groupées pour que le select s'ouvre vers le bas) */}
          <div className="space-y-3 pt-1">
            {/* Catégorie source ou concernée */}
            <div>
              <label htmlFor="transfermodal-champ" className="block text-xs font-semibold text-muted-foreground mb-1.5 ml-1">
                {direction === 'deposit'
                  ? 'Épargne à alimenter'
                  : direction === 'withdraw'
                    ? 'Épargne à débiter'
                    : 'Épargne source'}
              </label>
              <div className="relative">
                <select
                  id="transfermodal-champ"
                  value={selectedEnvelope}
                  onChange={e => {
                    setSelectedEnvelope(e.target.value);
                    if (targetCategory === e.target.value) {
                      setTargetCategory('');
                    }
                  }}
                  className="w-full h-12 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-input px-4 text-sm text-foreground appearance-none focus:outline-none focus:ring-2 focus:ring-savings/60 focus:border-transparent transition-all cursor-pointer"
                >
                  <option value="">Sélectionner une catégorie...</option>
                  {categories.map(env => (
                    <option
                      key={env.id}
                      value={env.id}
                      className="text-foreground bg-card"
                    >
                      {env.name} (Épargne)
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3.5 top-3.5 w-5 h-5 text-muted-foreground pointer-events-none" />
              </div>
              {categories.length === 0 && (
                <p className="text-xs text-warning mt-1 ml-1">
                  Aucune cagnotte d'épargne n'a été créée.
                </p>
              )}
            </div>

            {/* Catégorie de destination (placée ici, bien au milieu de la modal pour toujours s'ouvrir vers le bas) */}
            {(direction === 'move_between_savings' || direction === 'withdraw_and_spend') && (
              <div>
                <label htmlFor="transfermodal-champ-2" className="block text-xs font-semibold text-muted-foreground mb-1.5 ml-1">
                  {direction === 'move_between_savings'
                    ? 'Cagnotte de destination'
                    : 'Catégorie de la dépense'}
                </label>
                <div className="relative">
                  <select
                    id="transfermodal-champ-2"
                    value={targetCategory}
                    onChange={e => setTargetCategory(e.target.value)}
                    className="w-full h-12 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-input px-4 text-sm text-foreground appearance-none focus:outline-none focus:ring-2 focus:ring-savings/60 focus:border-transparent transition-all cursor-pointer"
                  >
                    <option value="">Choisir la catégorie de destination...</option>
                    {(direction === 'move_between_savings'
                      ? targetSavings
                      : spendingCategories
                    ).map(cat => (
                      <option
                        key={cat.id}
                        value={cat.id}
                        className="text-foreground bg-card"
                      >
                        {cat.name} (
                        {cat.type === 'savings'
                          ? 'Épargne'
                          : cat.type === 'capped'
                            ? 'Plafonné'
                            : 'Suivi libre'}
                        )
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3.5 top-3.5 w-5 h-5 text-muted-foreground pointer-events-none" />
                </div>
              </div>
            )}
          </div>

          {/* Amount Input */}
          <div>
            <label htmlFor="transfermodal-montant" className="block text-xs font-semibold text-muted-foreground mb-1.5 ml-1">
              Montant
            </label>
            <input
              id="transfermodal-montant"
              type="text"
              inputMode={amountInputMode()}
              placeholder={amountPlaceholder()}
              value={amount}
              onChange={e => setAmount(formatAmountInput(e.target.value))}
              className="w-full h-12 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-4 text-sm text-foreground placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-savings/60 focus:border-transparent transition-all"
            />
          </div>

          {/* Action Buttons (Style outline harmonisé avec Annuler) */}
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1 rounded-xl">
              Annuler
            </Button>
            <Button
              type="submit"
              variant="outline-transfer"
              disabled={isLoading}
              className="flex-1 rounded-xl"
            >
              {isLoading ? 'Transfert...' : 'Confirmer le Mouvement'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
