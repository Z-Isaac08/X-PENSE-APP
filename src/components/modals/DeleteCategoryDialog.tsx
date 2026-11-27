import { useState } from 'react';
import { toast } from 'react-toastify';
import { deleteCategory, getSavingsBalance, withdrawAllAndDeleteSavings } from '../../services/ledgerActions';
import type { BudgetInterface } from '../../stores/budgetStore';
import { useUserStore } from '../../stores/userStore';
import { formatCurrency } from '../../utils';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';

/**
 * Confirmation de suppression d'une catégorie.
 * - Catégorie de dépenses : ses dépenses restent, sans catégorie (D4).
 * - Épargne : le solde restant est retiré automatiquement vers le Reste à Vivre, puis
 *   l'épargne est supprimée (D1), sans passer par la fenêtre Épargne.
 */
export const DeleteCategoryDialog = ({
  budget,
  onClose,
  onDeleted,
}: {
  budget: BudgetInterface | null;
  onClose: () => void;
  onDeleted?: () => void;
}) => {
  const { user } = useUserStore();
  const [deleting, setDeleting] = useState(false);

  const isSavings = budget?.type === 'savings';
  const balance = budget && isSavings ? Math.max(0, getSavingsBalance(budget.id)) : 0;

  const handleDelete = async () => {
    if (!budget || !user) return;
    try {
      setDeleting(true);
      if (isSavings) {
        const withdrawn = await withdrawAllAndDeleteSavings(user.id, budget.id);
        toast.success(
          withdrawn > 0
            ? `Épargne supprimée : ${formatCurrency(withdrawn)} reviennent dans votre Reste à Vivre`
            : 'Épargne supprimée'
        );
      } else {
        await deleteCategory(user.id, budget.id);
        toast.success('Catégorie supprimée, dépenses conservées');
      }
      onClose();
      onDeleted?.();
    } catch (error) {
      console.error('Erreur lors de la suppression:', error);
      toast.error('Échec lors de la suppression. Réessayez.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog open={!!budget} onOpenChange={open => !open && !deleting && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Supprimer « {budget?.name} » ?</DialogTitle>
          <DialogDescription>
            {isSavings
              ? balance > 0
                ? `Cette épargne contient encore ${formatCurrency(balance)}. Ils seront retirés et reviendront dans votre Reste à Vivre (le retrait reste visible dans l'historique), puis l'épargne sera supprimée.`
                : "L'épargne est vide : elle sera simplement supprimée."
              : 'Ses dépenses sont conservées, sans catégorie, et continuent de compter dans votre Reste à Vivre.'}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={deleting}>
            Annuler
          </Button>
          <Button variant="destructive" onClick={handleDelete} isLoading={deleting}>
            {balance > 0 ? `Retirer ${formatCurrency(balance)} et supprimer` : 'Supprimer'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
