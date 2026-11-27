import { useBudgetStore } from '../stores/budgetStore';
import { useExpenseStore } from '../stores/expenseStore';
import { useTransferStore } from '../stores/transferStore';

/**
 * Opérations du grand livre qui touchent plusieurs stores à la fois.
 * Elles garantissent que le Reste à Vivre reste cohérent (§3.1, §5.2).
 */

export class SavingsNotEmptyError extends Error {
  readonly balance: number;
  constructor(balance: number) {
    super("Cette épargne contient encore de l'argent. Retire d'abord son solde vers le pot.");
    this.name = 'SavingsNotEmptyError';
    this.balance = balance;
  }
}

/** Solde net d'une épargne (versements − retraits − dépenses directes héritées). */
export const getSavingsBalance = (budgetId: string) => {
  const { expenses } = useExpenseStore.getState();
  return useTransferStore.getState().getEnvelopeBalance(budgetId, expenses);
};

/**
 * Supprime une catégorie sans fausser le grand livre :
 * - ses dépenses sont conservées, sans catégorie (D4) ;
 * - une épargne ne peut être supprimée que vide (D1), sinon son argent
 *   reviendrait dans le pot sans que l'utilisateur le voie.
 */
export const deleteCategory = async (userId: string, budgetId: string) => {
  const budget = useBudgetStore.getState().getBudgetById(budgetId);
  if (!budget) return;

  if (budget.type === 'savings') {
    const balance = getSavingsBalance(budgetId);
    if (Math.abs(balance) > 0.005) throw new SavingsNotEmptyError(balance);
  }

  await useExpenseStore.getState().unassignExpensesFromBudget(userId, budgetId);
  await useBudgetStore.getState().deleteBudget(userId, budgetId);
};

/**
 * Supprime une épargne en rapatriant d'abord tout son solde dans le Reste à Vivre :
 * un retrait est enregistré (il reste visible dans l'historique), puis l'épargne est supprimée.
 * Renvoie le montant rapatrié.
 */
export const withdrawAllAndDeleteSavings = async (userId: string, budgetId: string) => {
  const budget = useBudgetStore.getState().getBudgetById(budgetId);
  if (!budget || budget.type !== 'savings') return 0;

  const balance = Math.round(getSavingsBalance(budgetId) * 100) / 100;
  if (balance > 0) {
    await useTransferStore.getState().addTransfer(userId, {
      amount: balance,
      direction: 'envelope_to_pot',
      budgetId,
      description: `Retrait avant suppression de ${budget.name}`,
      date: new Date().toISOString(),
    });
  }
  await deleteCategory(userId, budgetId);
  return Math.max(0, balance);
};

/**
 * Supprime une dépense. Si elle provient d'un « retrait + dépense » (§5.2),
 * le retrait lié est supprimé aussi : l'opération entière s'annule et le RAV ne bouge pas.
 */
export const deleteExpenseWithLinks = async (userId: string, expenseId: string) => {
  const linkedTransfers = useTransferStore
    .getState()
    .transfers.filter(t => t.linkedExpenseId === expenseId);

  await useExpenseStore.getState().deleteExpense(userId, expenseId);
  for (const transfer of linkedTransfers) {
    await useTransferStore.getState().deleteTransfer(userId, transfer.id);
  }
};

/** Supprime un transfert et, s'il y en a une, la dépense immédiate qui lui est liée. */
export const deleteTransferWithLinks = async (userId: string, transferId: string) => {
  const transfer = useTransferStore.getState().transfers.find(t => t.id === transferId);

  await useTransferStore.getState().deleteTransfer(userId, transferId);
  if (transfer?.linkedExpenseId) {
    const stillExists = useExpenseStore
      .getState()
      .expenses.some(e => e.id === transfer.linkedExpenseId);
    if (stillExists) {
      await useExpenseStore.getState().deleteExpense(userId, transfer.linkedExpenseId);
    }
  }
};

/** Une dépense issue d'un retrait d'épargne ne peut pas changer de montant seule. */
export const isExpenseLinkedToTransfer = (expenseId: string) =>
  useTransferStore.getState().transfers.some(t => t.linkedExpenseId === expenseId);
