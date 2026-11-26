import { ArrowDownLeft, ArrowRightLeft, ArrowUpRight, Calendar, Pencil, Tag, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import { toast } from 'react-toastify';
import { useBudgetStore } from '../../stores/budgetStore';
import type { ExpenseInterface } from '../../stores/expenseStore';
import { type IncomeInterface, useIncomeStore } from '../../stores/incomeStore';
import type { TransferInterface } from '../../stores/transferStore';
import { useUserStore } from '../../stores/userStore';
import { deleteExpenseWithLinks, deleteTransferWithLinks } from '../../services/ledgerActions';
import { formatCurrency, formatDateDisplay } from '../../utils';
import { usePreferencesStore } from '../../stores/preferencesStore';
import { isAddedToPastPeriod } from '../../utils/period';
import EditTransactionModal, { type TransactionType } from '../modals/EditTransactionModal';
import { Badge, GlassCard } from '../ui';

interface TableProps {
  expenses: ExpenseInterface[];
  incomes: IncomeInterface[];
  transfers?: TransferInterface[];
  currentBudgetId?: string;
  showCategory?: boolean;
  showActions?: boolean;
}

const Table: React.FC<TableProps> = ({
  expenses,
  incomes,
  transfers = [],
  currentBudgetId,
  showCategory = true,
  showActions = true,
}) => {
  const { deleteIncome } = useIncomeStore();
  const { getBudgetById } = useBudgetStore();
  const { user } = useUserStore();
  const { fiscalMonthStart } = usePreferencesStore();
  const retroLabel = 'Ajouté à une période précédente';
  const isRetro = (transaction: { date: string; createdAt?: string }) =>
    isAddedToPastPeriod(fiscalMonthStart || 1, transaction);

  const [editingTransaction, setEditingTransaction] = useState<{
    transaction: ExpenseInterface | IncomeInterface;
    type: TransactionType;
  } | null>(null);

  const transactions = [
    ...expenses.map(e => ({ ...e, type: 'expense' as const })),
    ...incomes.map(i => ({ ...i, type: 'income' as const })),
    ...transfers.map(t => ({ ...t, type: 'transfer' as const })),
  ];

  const sortedTransactions = [...transactions].sort((a, b) => {
    return new Date(b.date).getTime() - new Date(a.date).getTime();
  });

  const handleDelete = async (id: string, type: 'expense' | 'income' | 'transfer') => {
    if (!user) return;

    try {
      if (type === 'expense') {
        await deleteExpenseWithLinks(user.id, id);
        toast.success('Dépense supprimée');
      } else if (type === 'income') {
        await deleteIncome(user.id, id);
        toast.success('Revenu supprimé');
      } else {
        await deleteTransferWithLinks(user.id, id);
        toast.success('Transfert supprimé');
      }
    } catch (error) {
      console.error('Erreur lors de la suppression:', error);
      toast.error('Échec lors de la suppression');
    }
  };

  if (sortedTransactions.length === 0) {
    return (
      <GlassCard className="p-8 text-center text-neutral-400">
        <p className="text-sm">Aucune opération enregistrée pour le moment.</p>
      </GlassCard>
    );
  }

  return (
    <div className="w-full space-y-3">
      {/* Mobile Card View */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {sortedTransactions.map(transaction => {
          const isExpense = transaction.type === 'expense';
          const isIncome = transaction.type === 'income';
          const isTransfer = transaction.type === 'transfer';

          const budgetId =
            'budget' in transaction && typeof transaction.budget === 'string'
              ? transaction.budget
              : 'budgetId' in transaction && typeof transaction.budgetId === 'string'
                ? transaction.budgetId
                : undefined;
          const budget = budgetId ? getBudgetById(budgetId) : null;
          const targetBudgetId = 'targetBudgetId' in transaction ? transaction.targetBudgetId : undefined;
          const targetBudget = targetBudgetId ? getBudgetById(targetBudgetId) : null;

          // Déterminer la direction contextuelle si on est dans une catégorie spécifique
          let transferContext: 'in' | 'out' | 'neutral' = 'neutral';
          if (isTransfer && currentBudgetId) {
            const isDestination =
              ('targetBudgetId' in transaction && transaction.targetBudgetId === currentBudgetId) ||
              ('direction' in transaction && transaction.direction === 'pot_to_envelope' && transaction.budgetId === currentBudgetId);

            const isSource =
              ('direction' in transaction && transaction.direction === 'envelope_to_pot' && transaction.budgetId === currentBudgetId) ||
              ('direction' in transaction && transaction.direction === 'envelope_to_envelope' && transaction.budgetId === currentBudgetId);

            if (isDestination) transferContext = 'in';
            else if (isSource) transferContext = 'out';
          }

          const displayName = isTransfer
            ? (transaction.description || 'Transfert de fonds')
            : 'source' in transaction && transaction.source
              ? transaction.source
              : 'name' in transaction && transaction.name
                ? transaction.name
                : 'Opération';

          const categoryLabel = isTransfer
            ? targetBudget
              ? `${budget?.name || 'Catégorie'} → ${targetBudget.name}`
              : budget
                ? budget.name
                : 'Transfert'
            : budget
              ? budget.name
              : isExpense
                ? 'Général'
                : 'Pot Commun';

          return (
            <GlassCard
              key={`${transaction.type}-${transaction.id}`}
              className="p-4 space-y-3 rounded-2xl"
            >
              <div className="flex justify-between items-start gap-2">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                      isExpense || transferContext === 'out'
                        ? 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                        : isIncome || transferContext === 'in'
                          ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                          : 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20'
                    }`}
                  >
                    {isExpense || transferContext === 'out' ? (
                      <ArrowDownLeft className="w-4.5 h-4.5" />
                    ) : isIncome || transferContext === 'in' ? (
                      <ArrowUpRight className="w-4.5 h-4.5" />
                    ) : (
                      <ArrowRightLeft className="w-4.5 h-4.5" />
                    )}
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-neutral-900 dark:text-white">
                      {displayName}
                    </h4>
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      {formatDateDisplay(transaction.date)}
                    </span>
                    {isRetro(transaction) && (
                      <span className="block text-[11px] font-medium text-amber-700 dark:text-amber-400">
                        {retroLabel}
                      </span>
                    )}
                  </div>
                </div>

                <span
                  className={`text-base font-bold tracking-tight ${
                    isExpense || transferContext === 'out'
                      ? 'text-rose-600 dark:text-rose-400'
                      : isIncome || transferContext === 'in'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-indigo-600 dark:text-indigo-400'
                  }`}
                >
                  {isExpense || transferContext === 'out'
                    ? '-'
                    : isIncome || transferContext === 'in'
                      ? '+'
                      : '⇄'}{' '}
                  {formatCurrency(transaction.amount)}
                </span>
              </div>

              <div className="flex justify-between items-center pt-2.5 border-t border-neutral-200/50 dark:border-white/5 text-md">
                {showCategory && (
                  <Badge variant="neutral" className="px-3 py-1 gap-1.5 text-xs font-semibold">
                    <Tag className="w-3.5 h-3.5 text-[#3170dd] shrink-0" />
                    <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">{categoryLabel}</span>
                  </Badge>
                )}

                {showActions && (
                  <div className="flex items-center gap-1.5 ml-auto">
                    {!isTransfer && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingTransaction({
                            transaction: transaction as ExpenseInterface | IncomeInterface,
                            type: transaction.type as TransactionType,
                          })
                        }
                        className="p-1.5 rounded-lg text-neutral-400 hover:text-[#3170dd] hover:bg-blue-500/10 transition-colors cursor-pointer"
                        title="Modifier"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDelete(transaction.id, transaction.type)}
                      className="p-1.5 rounded-lg text-neutral-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      title="Supprimer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </GlassCard>
          );
        })}
      </div>

      {/* Desktop Glass Table View */}
      <GlassCard className="hidden md:block overflow-hidden p-0 border border-neutral-200/80 dark:border-white/10 rounded-2xl shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-neutral-200/80 dark:border-white/10 bg-neutral-100/60 dark:bg-white/[0.03] text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
              <th className="py-4 px-6">Opération</th>
              {showCategory && <th className="py-4 px-6">Catégorie</th>}
              <th className="py-4 px-6">Date</th>
              <th className="py-4 px-6 text-right">Montant</th>
              {showActions && <th className="py-4 px-6 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200/50 dark:divide-white/5 text-sm">
            {sortedTransactions.map(transaction => {
              const isExpense = transaction.type === 'expense';
              const isIncome = transaction.type === 'income';
              const isTransfer = transaction.type === 'transfer';

              const budgetId =
                'budget' in transaction && typeof transaction.budget === 'string'
                  ? transaction.budget
                  : 'budgetId' in transaction && typeof transaction.budgetId === 'string'
                    ? transaction.budgetId
                    : undefined;
              const budget = budgetId ? getBudgetById(budgetId) : null;
              const targetBudgetId = 'targetBudgetId' in transaction ? transaction.targetBudgetId : undefined;
              const targetBudget = targetBudgetId ? getBudgetById(targetBudgetId) : null;

              // Déterminer la direction contextuelle si on est dans une catégorie spécifique
              let transferContext: 'in' | 'out' | 'neutral' = 'neutral';
              if (isTransfer && currentBudgetId) {
                const isDestination =
                  ('targetBudgetId' in transaction && transaction.targetBudgetId === currentBudgetId) ||
                  ('direction' in transaction && transaction.direction === 'pot_to_envelope' && transaction.budgetId === currentBudgetId);

                const isSource =
                  ('direction' in transaction && transaction.direction === 'envelope_to_pot' && transaction.budgetId === currentBudgetId) ||
                  ('direction' in transaction && transaction.direction === 'envelope_to_envelope' && transaction.budgetId === currentBudgetId);

                if (isDestination) transferContext = 'in';
                else if (isSource) transferContext = 'out';
              }

              const displayName = isTransfer
                ? (transaction.description || 'Transfert de fonds')
                : 'source' in transaction && transaction.source
                  ? transaction.source
                  : 'name' in transaction && transaction.name
                    ? transaction.name
                    : 'Opération';

              const categoryLabel = isTransfer
                ? targetBudget
                  ? `${budget?.name || 'Catégorie'} → ${targetBudget.name}`
                  : budget
                    ? budget.name
                    : 'Transfert'
                : budget
                  ? budget.name
                  : isExpense
                    ? 'Général'
                    : 'Pot Commun';

              return (
                <tr
                  key={`${transaction.type}-${transaction.id}`}
                  className="hover:bg-neutral-50/80 dark:hover:bg-white/[0.02] transition-colors"
                >
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                          isExpense || transferContext === 'out'
                            ? 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                            : isIncome || transferContext === 'in'
                              ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                              : 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20'
                        }`}
                      >
                        {isExpense || transferContext === 'out' ? (
                          <ArrowDownLeft className="w-4.5 h-4.5" />
                        ) : isIncome || transferContext === 'in' ? (
                          <ArrowUpRight className="w-4.5 h-4.5" />
                        ) : (
                          <ArrowRightLeft className="w-4.5 h-4.5" />
                        )}
                      </div>
                      <span className="font-semibold text-neutral-900 dark:text-white">
                        {displayName}
                      </span>
                    </div>
                  </td>

                  {showCategory && (
                    <td className="py-4 px-6">
                      <Badge variant="neutral" className="px-3 py-1 gap-1.5 text-xs font-semibold">
                        <Tag className="w-3.5 h-3.5 text-[#3170dd] shrink-0" />
                        <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">{categoryLabel}</span>
                      </Badge>
                    </td>
                  )}

                  <td className="py-4 px-6 text-xs text-neutral-500 dark:text-neutral-400">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{formatDateDisplay(transaction.date)}</span>
                    </div>
                    {isRetro(transaction) && (
                      <span className="mt-1 block font-medium text-amber-700 dark:text-amber-400">
                        {retroLabel}
                      </span>
                    )}
                  </td>

                  <td className="py-4 px-6 text-right font-bold tracking-tight text-base">
                    <span
                      className={
                        isExpense || transferContext === 'out'
                          ? 'text-rose-600 dark:text-rose-400'
                          : isIncome || transferContext === 'in'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-indigo-600 dark:text-indigo-400'
                      }
                    >
                      {isExpense || transferContext === 'out'
                        ? '-'
                        : isIncome || transferContext === 'in'
                          ? '+'
                          : '⇄'}{' '}
                      {formatCurrency(transaction.amount)}
                    </span>
                  </td>

                  {showActions && (
                    <td className="py-4 px-6 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {!isTransfer && (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingTransaction({
                                transaction: transaction as ExpenseInterface | IncomeInterface,
                                type: transaction.type as TransactionType,
                              })
                            }
                            className="p-2 rounded-xl text-neutral-400 hover:text-[#3170dd] hover:bg-blue-500/10 transition-colors cursor-pointer"
                            title="Modifier"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(transaction.id, transaction.type)}
                          className="p-2 rounded-xl text-neutral-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          title="Supprimer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </GlassCard>

      {/* Modal d'édition */}
      {editingTransaction && (
        <EditTransactionModal
          onClose={() => setEditingTransaction(null)}
          transaction={editingTransaction.transaction}
          type={editingTransaction.type}
        />
      )}
    </div>
  );
};

export default Table;
