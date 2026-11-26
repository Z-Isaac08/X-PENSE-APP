import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  Edit,
  Lock,
  PiggyBank,
  Trash,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'react-toastify';
import ExpenseForm from '../components/expenseForm/ExpenseForm';
import PageWrapper from '../components/layout/PageWrapper';
import EditCategoryModal from '../components/modals/EditCategoryModal';
import { TransferModal, type TransferDirection } from '../components/modals/TransferModal';
import Progressbar from '../components/progressBar/Progressbar';
import SEO from '../components/SEO';
import Table from '../components/table/Table';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { GlassCard } from '../components/ui/glass-card';
import { useBudgetStore } from '../stores/budgetStore';
import { useDashboardStore } from '../stores/dashboardStore';
import { useExpenseStore } from '../stores/expenseStore';
import { useIncomeStore } from '../stores/incomeStore';
import { useTransferStore } from '../stores/transferStore';
import { useUserStore } from '../stores/userStore';
import { deleteCategory, SavingsNotEmptyError } from '../services/ledgerActions';
import { formatCurrency } from '../utils';

const BudgetPage = () => {
  const [searchParams] = useSearchParams();
  const [isEditing, setIsEditing] = useState(searchParams.get('edit') === '1');
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferDirection, setTransferDirection] = useState<TransferDirection>('deposit');
  const { budgetID } = useParams();
  const { expenses } = useExpenseStore();
  const { incomes } = useIncomeStore();
  const { getNetTransfersForEnvelope, getEnvelopeSpent, transfers } = useTransferStore();
  const { getBudgetById } = useBudgetStore();
  const { getBudgetUsage } = useDashboardStore();
  const { user } = useUserStore();
  const navigate = useNavigate();

  const budget = getBudgetById(budgetID);
  const periodUsage = budget && budget.type !== 'savings' ? getBudgetUsage(budget.id) : null;
  const spent =
    budget?.type === 'savings'
      ? budgetID
        ? getEnvelopeSpent(budgetID, expenses)
        : 0
      : periodUsage?.spent || 0;
  const added = getNetTransfersForEnvelope(budgetID || '');
  const limit = budget?.type === 'capped' ? Number(budget.amount) || 0 : 0;
  const envelopeTransfers = transfers.filter(
    t => t.budgetId === budgetID || t.targetBudgetId === budgetID
  );

  if (!user) {
    return <Navigate to="/" />;
  }

  const handleDelete = async () => {
    try {
      if (!budgetID || !user) return;

      const confirmDelete = window.confirm(
        'Supprimer cette catégorie ? Ses dépenses sont conservées (sans catégorie) et continuent de compter dans votre Reste à Vivre.'
      );

      if (!confirmDelete) return;

      await deleteCategory(user.id, budgetID);

      toast.success('Catégorie supprimée, dépenses conservées');
      navigate(`/h`);
    } catch (error) {
      if (error instanceof SavingsNotEmptyError) {
        toast.error(
          `Cette épargne contient encore ${formatCurrency(error.balance)}. Retirez d'abord ce solde vers le pot.`
        );
        setTransferDirection('withdraw');
        setShowTransferModal(true);
        return;
      }
      console.error('Erreur lors de la suppression:', error);
      toast.error('Échec lors de la suppression');
    }
  };

  if (!budget) {
    return (
      <PageWrapper>
        <SEO title="Chargement..." description="Chargement des détails du budget." />
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <p className="text-lg font-medium">Chargement des informations...</p>
        </div>
      </PageWrapper>
    );
  }

  // Calculs selon le type
  const isCapped = budget.type === 'capped';
  const restant = isCapped ? limit - spent : 0;
  const isOverBudget = isCapped && restant < 0;

  return (
    <PageWrapper>
      <SEO
        title={`${budget.name} - Budget`}
        description={`Suivi des dépenses pour le budget ${budget.name}.`}
      />

      {/* Header with back button */}
      <div className="flex items-center gap-4 mb-8">
        <button
          onClick={() => navigate(-1)}
          className="p-2.5 bg-card/80 backdrop-blur-md rounded-2xl border border-border hover:border-primary/50 hover:bg-muted transition-all text-neutral-700 dark:text-neutral-300 shadow-sm"
          title="Retour"
        >
          <ChevronLeft size={20} />
        </button>
        <div>
          <span className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">
            Détails de la catégorie
          </span>
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight">
            Aperçu de <span className="text-primary-text">{budget.name}</span>
          </h1>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
        {isCapped ? (
          // BUDGET PLAFONNÉ
          <GlassCard glow="blue" className="h-full p-6 flex flex-col justify-between gap-5">
            <div className="flex items-center justify-between">
              <Badge variant="info">Budget plafonné</Badge>
              {budget.isFixedCharge && (
                <Badge variant="neutral" className="gap-1">
                  <Lock className="w-2.5 h-2.5" /> Charge fixe
                </Badge>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-xl font-bold">{budget.name}</h3>

              {/* Plafond indicatif : il ne réserve aucun argent. */}
              <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-800/50 border border-border">
                <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground block mb-1">
                  Plafond de la période
                </span>
                <span
                  className={`text-3xl font-bold tracking-tight ${isOverBudget ? 'text-danger' : 'text-primary-text'}`}
                >
                  {formatCurrency(limit)}
                </span>
                <div className="mt-1 text-xs text-muted-foreground">
                  Ce plafond est indicatif et ne modifie pas votre Reste à Vivre.
                </div>
              </div>

              <Progressbar
                spent={limit > 0 ? (spent / limit) * 100 : spent > 0 ? 100 : 0}
                state={restant > 0}
                even
              />

              <div className="flex justify-between text-xs">
                <div className="flex flex-col gap-0.5">
                  <span className="text-muted-foreground">
                    Dépensé :{' '}
                    <span className="font-semibold text-foreground">
                      {formatCurrency(spent)}
                    </span>
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-muted-foreground block uppercase">Restant</span>
                  <span
                    className={`font-bold text-sm ${isOverBudget ? 'text-danger' : 'text-success'}`}
                  >
                    {formatCurrency(restant)}
                  </span>
                </div>
              </div>
            </div>

            <div
              className={`text-center py-2 px-3 rounded-xl text-xs font-bold ${
                restant > 0
                  ? 'bg-success/10 text-success border border-success/20'
                  : 'bg-danger/10 text-danger border border-danger/20'
              }`}
            >
              {restant > 0 ? 'DANS LES LIMITES' : 'BUDGET DÉPASSÉ'}
            </div>

            <div className="flex gap-2.5 pt-2 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(true)}
                className="flex-1 gap-1.5 text-xs font-semibold text-primary-text border-primary/30 hover:bg-primary/10 hover:border-primary"
              >
                <Edit className="w-3.5 h-3.5" />
                Modifier
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDelete}
                className="flex-1 gap-1.5 text-xs font-semibold text-danger border-danger/30 hover:bg-danger/10 hover:border-rose-500"
              >
                <Trash className="w-3.5 h-3.5" />
                Supprimer
              </Button>
            </div>
          </GlassCard>
        ) : budget.type === 'savings' ? (
          // BUDGET ÉPARGNE
          <GlassCard glow="emerald" className="h-full p-6 flex flex-col justify-between gap-5">
            <div className="flex items-center justify-between">
              <Badge variant="success">Objectif d'épargne</Badge>
              <span className="text-xs font-semibold text-success">
                Cible: {formatCurrency(budget.amount || 0)}
              </span>
            </div>

            <div>
              <div className="flex justify-between items-baseline mb-3">
                <h3 className="text-xl font-bold text-success">
                  {budget.name}
                </h3>
                <p className="text-xl font-bold text-success">
                  {formatCurrency(budget.amount || 0)}
                </p>
              </div>

              {/* Calculs Spécifiques Épargne */}
              {(() => {
                const currentSaved = added - spent;
                const goal = budget.amount || 0;
                const percentage =
                  goal > 0 ? Math.min(100, Math.max(0, (currentSaved / goal) * 100)) : 0;
                const remainingToGoal = Math.max(0, goal - currentSaved);

                return (
                  <>
                    <Progressbar
                      spent={percentage}
                      state={true}
                      even={false}
                      customColor="bg-emerald-500"
                    />
                    <div className="flex justify-between text-xs mt-3">
                      <div>
                        <p className="font-semibold text-success">
                          {formatCurrency(currentSaved)} épargnés
                        </p>
                        <p className="text-[10px] text-muted-foreground mt-0.5">
                          (+{formatCurrency(added)} / -{formatCurrency(spent)})
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-muted-foreground block uppercase">Manque</span>
                        <p className="font-bold text-sm text-muted-foreground">
                          {formatCurrency(remainingToGoal)}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 text-center py-2 px-3 rounded-xl bg-success/10 border border-success/20 text-xs font-bold text-success">
                      {currentSaved >= goal ? 'OBJECTIF ATTEINT !' : 'CONTINUEZ COMME ÇA !'}
                    </div>
                  </>
                );
              })()}
            </div>

            <div className="flex gap-2.5 pt-2 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(true)}
                className="flex-1 gap-1.5 text-xs font-semibold text-primary-text border-primary/30 hover:bg-primary/10 hover:border-primary"
              >
                <Edit className="w-3.5 h-3.5" />
                Modifier
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDelete}
                className="flex-1 gap-1.5 text-xs font-semibold text-danger border-danger/30 hover:bg-danger/10 hover:border-rose-500"
              >
                <Trash className="w-3.5 h-3.5" />
                Supprimer
              </Button>
            </div>
          </GlassCard>
        ) : (
          // CATÉGORIE DE SUIVI
          <GlassCard glow="none" className="h-full p-6 flex flex-col justify-between gap-5">
            <div className="flex items-center justify-between">
              <Badge variant="outline">Catégorie de suivi</Badge>
              <span className="text-xs text-muted-foreground">Sans plafond</span>
            </div>

            <div>
              <h3 className="text-xl font-bold mb-4">{budget.name}</h3>

              <div className="text-center py-5 bg-neutral-100/70 dark:bg-neutral-800/50 rounded-2xl border border-border">
                <p className="text-4xl font-bold text-primary-text tracking-tight">
                  {formatCurrency(spent)}
                </p>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mt-1.5">
                  dépensés sur la période
                </p>
              </div>

              {added > 0 && (
                <div className="mt-3 text-center text-xs font-medium">
                  <p className="text-success">
                    + {formatCurrency(added)} ajoutés
                  </p>
                </div>
              )}

              <p className="mt-3 text-[11px] text-center text-muted-foreground bg-neutral-50 dark:bg-neutral-800/30 p-2.5 rounded-xl leading-relaxed">
                Cette catégorie sert à suivre vos flux sans contrainte budgétaire.
              </p>
            </div>

            <div className="flex gap-2.5 pt-2 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(true)}
                className="flex-1 gap-1.5 text-xs font-semibold text-primary-text border-primary/30 hover:bg-primary/10 hover:border-primary"
              >
                <Edit className="w-3.5 h-3.5" />
                Modifier
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDelete}
                className="flex-1 gap-1.5 text-xs font-semibold text-danger border-danger/30 hover:bg-danger/10 hover:border-rose-500"
              >
                <Trash className="w-3.5 h-3.5" />
                Supprimer
              </Button>
            </div>
          </GlassCard>
        )}

        {/* Panneaux d'action selon le type : Épargne vs Dépenses */}
        {budget.type === 'savings' ? (
          <>
            <div className="lg:col-span-1 h-full">
              <GlassCard
                glow="emerald"
                className="h-full p-6 flex flex-col justify-between gap-4 border border-success/20"
              >
                <div>
                  <div className="flex items-center gap-2.5 mb-2 text-success">
                    <PiggyBank className="w-5 h-5" />
                    <h3 className="font-bold text-lg text-foreground">
                      Alimenter l'épargne
                    </h3>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Prélevez des fonds de votre <strong>Reste à Vivre (pot commun)</strong> pour les
                    mettre en sécurité dans cette cagnotte.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setTransferDirection('deposit');
                    setShowTransferModal(true);
                  }}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-sm bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg shadow-emerald-500/20 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>Verser des fonds</span>
                </button>
              </GlassCard>
            </div>

            <div className="lg:col-span-1 h-full">
              <GlassCard
                glow="none"
                className="h-full p-6 flex flex-col justify-between gap-4 border border-warning/20 hover:border-warning/40 hover:shadow-lg hover:shadow-amber-500/5 transition-all"
              >
                <div>
                  <div className="flex items-center gap-2.5 mb-2 text-warning">
                    <Wallet className="w-5 h-5" />
                    <h3 className="font-bold text-lg text-foreground">
                      Récupérer des fonds
                    </h3>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Besoin d'utiliser votre épargne ? Rapatriez des fonds de cette cagnotte vers
                    votre <strong>Reste à Vivre</strong>.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setTransferDirection('withdraw');
                    setShowTransferModal(true);
                  }}
                  className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl font-bold text-sm border border-warning/40 text-warning hover:bg-warning/10 active:scale-[0.98] transition-all cursor-pointer"
                >
                  <ArrowDownLeft className="w-4 h-4" />
                  <span>Retirer vers le pot</span>
                </button>
              </GlassCard>
            </div>
          </>
        ) : (
          <div className="lg:col-span-1 h-full">
            <ExpenseForm budget={budget} />
          </div>
        )}
      </div>

      <div className="mt-12 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">Transactions récentes</h2>
          {(expenses.length > 5 || incomes.length > 5) && (
            <Link
              to="/h/transactions"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-text hover:underline transition-colors"
            >
              Toutes les transactions
              <ArrowRight size={14} />
            </Link>
          )}
        </div>

        <Table
          expenses={expenses.filter(e => e.budget === budgetID)}
          incomes={[]}
          transfers={envelopeTransfers}
          currentBudgetId={budgetID}
        />
      </div>

      {isEditing && budget && (
        <EditCategoryModal budget={budget} onClose={() => setIsEditing(false)} />
      )}

      {/* Modal de transfert rapide pré-configuré pour cette catégorie */}
      {budget && (
        <TransferModal
          isOpen={showTransferModal}
          onClose={() => setShowTransferModal(false)}
          initialEnvelopeId={budget.id}
          initialDirection={transferDirection}
        />
      )}
    </PageWrapper>
  );
};

export default BudgetPage;
