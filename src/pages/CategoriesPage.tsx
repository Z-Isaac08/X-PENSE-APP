import { ArrowRight, Filter, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import BudgetForm from '../components/budgetForm/budgetForm';
import PageWrapper from '../components/layout/PageWrapper';
import EditCategoryModal from '../components/modals/EditCategoryModal';
import Progressbar from '../components/progressBar/Progressbar';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  GlassCard,
  Input,
} from '../components/ui';
import type { BudgetInterface, BudgetType } from '../stores/budgetStore';
import { useBudgetStore } from '../stores/budgetStore';
import { useDashboardStore } from '../stores/dashboardStore';
import { useExpenseStore } from '../stores/expenseStore';
import { useTransferStore } from '../stores/transferStore';
import { useUserStore } from '../stores/userStore';
import { formatCurrency } from '../utils';
import { toast } from 'react-toastify';
import { deleteCategory, SavingsNotEmptyError } from '../services/ledgerActions';

const CategoriesPage = () => {
  const navigate = useNavigate();
  const { budgets } = useBudgetStore();
  const { expenses } = useExpenseStore();
  const { getNetTransfersForEnvelope, getEnvelopeSpent } = useTransferStore();
  const { getBudgetUsage } = useDashboardStore();
  const { user } = useUserStore();

  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<BudgetType | 'all'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingBudget, setEditingBudget] = useState<BudgetInterface | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const handleDelete = async (e: React.MouseEvent, budgetId: string) => {
    e.stopPropagation();
    if (!user) return;
    try {
      await deleteCategory(user.id, budgetId);
      setConfirmDeleteId(null);
      toast.success('Catégorie supprimée, dépenses conservées');
    } catch (error) {
      setConfirmDeleteId(null);
      if (error instanceof SavingsNotEmptyError) {
        toast.error(
          `Cette épargne contient encore ${formatCurrency(error.balance)}. Retirez d'abord ce solde vers le pot.`
        );
        navigate(`/h/budgets/${budgetId}`);
        return;
      }
      console.error('Erreur lors de la suppression:', error);
      toast.error('Échec lors de la suppression');
    }
  };

  const filteredBudgets = useMemo(() => {
    return budgets
      .filter(b => {
        const matchesSearch = b.name.toLowerCase().includes(search.toLowerCase());
        const matchesType = filterType === 'all' || b.type === filterType;
        return matchesSearch && matchesType;
      })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }, [budgets, search, filterType]);

  const typeLabels: Record<BudgetType, string> = {
    capped: 'Plafonné',
    tracking: 'Suivi',
    savings: 'Épargne',
  };

  return (
    <PageWrapper
      title="Catégories de budget"
      description="Gérez et suivez tous vos plafonds de dépenses et vos cagnottes d'épargne."
      action={
        <Button onClick={() => setIsCreateOpen(true)} className="gap-2">
          <Plus size={18} /> <span>Nouvelle catégorie</span>
        </Button>
      }
    >
      {/* Filtres et Recherche */}
      <GlassCard className="mb-6 flex flex-col gap-4 p-4 md:flex-row items-center rounded-2xl">
        <div className="relative w-full md:w-[69%] md:shrink-0">
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400"
            size={18}
          />
          <Input
            type="text"
            placeholder="Rechercher une catégorie..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-10 h-11"
          />
        </div>
        <div className="flex gap-2 w-full md:w-auto overflow-x-auto no-scrollbar pb-1 md:pb-0">
          {(['all', 'capped', 'tracking', 'savings'] as const).map(type => (
            <button
              key={type}
              onClick={() => setFilterType(type)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                filterType === type
                  ? 'bg-[#3170dd] text-white shadow-md shadow-blue-500/20'
                  : 'bg-neutral-100 dark:bg-white/5 text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-white/10'
              }`}
            >
              {type === 'all' ? 'Toutes' : typeLabels[type as BudgetType]}
            </button>
          ))}
        </div>
      </GlassCard>

      {/* Liste des catégories en grille responsive */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredBudgets.length > 0 ? (
          filteredBudgets.map(budget => {
            const cappedUsage = budget.type === 'capped' ? getBudgetUsage(budget.id) : null;
            const trackingUsage = budget.type === 'tracking' ? getBudgetUsage(budget.id) : null;
            const spent =
              budget.type === 'savings'
                ? getEnvelopeSpent(budget.id, expenses)
                : (cappedUsage || trackingUsage)!.spent;
            const added = getNetTransfersForEnvelope(budget.id);
            const effectiveLimit = budget.type === 'capped' ? budget.amount || 0 : 0;
            const remaining = effectiveLimit - spent;
            const isCapped = budget.type === 'capped';
            const isSavings = budget.type === 'savings';

            const percentage =
              effectiveLimit > 0 ? Math.min(100, Math.round((spent / effectiveLimit) * 100)) : 0;
            const savingsPercentage =
              (budget.amount || 0) > 0
                ? Math.min(100, Math.round(((added - spent) / (budget.amount || 1)) * 100))
                : 0;

            return (
              <GlassCard
                key={budget.id}
                glow="blue"
                interactive={true}
                onClick={() => navigate(`/h/budgets/${budget.id}`)}
                className="p-5 rounded-2xl group border border-neutral-200/80 dark:border-white/10 flex flex-col justify-between transition-all hover:border-[#3170dd]/40 hover:shadow-lg hover:shadow-[#3170dd]/5"
              >
                {/* En-tête de la carte */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold tracking-wide ${
                          isCapped
                            ? 'bg-blue-500/10 text-[#3170dd] dark:text-blue-400 border border-blue-500/20'
                            : isSavings
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                              : 'bg-neutral-500/10 text-neutral-600 dark:text-neutral-400 border border-neutral-500/20'
                        }`}
                      >
                        {typeLabels[budget.type]}
                      </span>
                      {budget.isFixedCharge && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400">
                          Fixe
                        </span>
                      )}
                    </div>

                    {/* Actions d'édition / suppression discrètes */}
                    <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                      {confirmDeleteId === budget.id ? (
                        <div className="flex items-center gap-1 bg-red-100 dark:bg-red-900/40 rounded-xl p-1 border border-red-200 dark:border-red-800 animate-in fade-in zoom-in duration-150">
                          <button
                            onClick={e => handleDelete(e, budget.id)}
                            className="p-1 text-red-600 dark:text-red-400 hover:bg-red-200/70 dark:hover:bg-red-800/70 rounded-lg transition-colors cursor-pointer"
                            title="Confirmer"
                          >
                            <Trash2 size={14} />
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="p-1 text-neutral-500 hover:bg-neutral-200/70 dark:hover:bg-neutral-800/70 rounded-lg transition-colors cursor-pointer"
                            title="Annuler"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => setEditingBudget(budget)}
                            className="p-1.5 text-neutral-400 hover:text-[#3170dd] hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors cursor-pointer"
                            title="Modifier"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(budget.id)}
                            className="p-1.5 text-neutral-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors cursor-pointer"
                            title="Supprimer"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Nom du budget & Flèche d'accès */}
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <h3 className="text-lg font-bold text-neutral-900 dark:text-neutral-100 group-hover:text-[#3170dd] transition-colors truncate">
                      {budget.name}
                    </h3>
                    <ArrowRight
                      size={16}
                      className="text-neutral-400 group-hover:text-[#3170dd] group-hover:translate-x-1 transition-all shrink-0"
                    />
                  </div>

                  {/* Barre de progression */}
                  {isCapped && (
                    <div className="space-y-1.5 mb-4">
                      <div className="flex justify-between text-xs text-neutral-500">
                        <span>Utilisé : {percentage}%</span>
                        <span
                          className={
                            remaining < 0
                              ? 'text-red-500 font-semibold'
                              : 'text-emerald-600 dark:text-emerald-400 font-semibold'
                          }
                        >
                          {remaining < 0 ? 'Dépassé' : `${formatCurrency(remaining)} restant`}
                        </span>
                      </div>
                      <Progressbar spent={percentage} state={remaining >= 0} even={true} />
                    </div>
                  )}

                  {isSavings && (
                    <div className="space-y-1.5 mb-4">
                      <div className="flex justify-between text-xs text-neutral-500">
                        <span>Objectif : {savingsPercentage}%</span>
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          {formatCurrency(added - spent)} épargné
                        </span>
                      </div>
                      <Progressbar spent={savingsPercentage} state={true} even={true} />
                    </div>
                  )}
                </div>

                {/* Micro-indicateurs bas de carte */}
                <div className="pt-3.5 mt-2 border-t border-neutral-200/60 dark:border-white/5 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="text-neutral-400 block text-[10px] uppercase font-medium tracking-wider">
                      Dépensé
                    </span>
                    <span className="font-semibold text-neutral-800 dark:text-neutral-200 truncate block mt-0.5">
                      {formatCurrency(spent)}
                    </span>
                  </div>

                  {isCapped && (
                    <>
                      <div>
                        <span className="text-neutral-400 block text-[10px] uppercase font-medium tracking-wider">
                          Plafond
                        </span>
                        <span className="font-semibold text-[#3170dd] truncate block mt-0.5">
                          {formatCurrency(effectiveLimit)}
                        </span>
                      </div>
                      <div>
                        <span className="text-neutral-400 block text-[10px] uppercase font-medium tracking-wider">
                          Reste
                        </span>
                        <span
                          className={`font-semibold truncate block mt-0.5 ${
                            remaining < 0
                              ? 'text-red-500'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {formatCurrency(remaining)}
                        </span>
                      </div>
                    </>
                  )}

                  {isSavings && (
                    <>
                      <div>
                        <span className="text-neutral-400 block text-[10px] uppercase font-medium tracking-wider">
                          Objectif
                        </span>
                        <span className="font-semibold text-[#3170dd] truncate block mt-0.5">
                          {formatCurrency(budget.amount || 0)}
                        </span>
                      </div>
                      <div>
                        <span className="text-neutral-400 block text-[10px] uppercase font-medium tracking-wider">
                          Solde net
                        </span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400 truncate block mt-0.5">
                          {formatCurrency(added - spent)}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </GlassCard>
            );
          })
        ) : (
          <div className="col-span-full text-center py-20">
            <Filter className="mx-auto text-neutral-300 mb-4" size={48} />
            <p className="text-neutral-500 font-medium">
              Aucune catégorie ne correspond à votre recherche.
            </p>
            <button
              onClick={() => {
                setSearch('');
                setFilterType('all');
              }}
              className="mt-4 text-[#3170dd] font-semibold hover:underline cursor-pointer text-sm"
            >
              Réinitialiser les filtres
            </button>
          </div>
        )}
      </div>

      {editingBudget && (
        <EditCategoryModal budget={editingBudget} onClose={() => setEditingBudget(null)} />
      )}

      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Nouvelle catégorie</DialogTitle>
            <DialogDescription>
              Créez un type de budget pour organiser vos dépenses, vos plafonds ou votre épargne.
            </DialogDescription>
          </DialogHeader>
          <BudgetForm standalone={false} onSuccess={() => setIsCreateOpen(false)} />
        </DialogContent>
      </Dialog>
    </PageWrapper>
  );
};

export default CategoriesPage;
