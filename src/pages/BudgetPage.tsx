import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  Edit,
  Lock,
  Trash,
} from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'react-toastify';
import ExpenseForm from '../components/expenseForm/ExpenseForm';
import PageWrapper from '../components/layout/PageWrapper';
import EditCategoryModal from '../components/modals/EditCategoryModal';
import { TransferModal, type TransferDirection } from '../components/modals/TransferModal';
import SEO from '../components/SEO';
import Table from '../components/table/Table';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { GlassCard } from '../components/ui/glass-card';
import { useBudgetStore } from '../stores/budgetStore';
import { useDashboardStore } from '../stores/dashboardStore';
import { useExpenseStore } from '../stores/expenseStore';
import { useTransferStore } from '../stores/transferStore';
import { useUserStore } from '../stores/userStore';
import { deleteCategory, SavingsNotEmptyError } from '../services/ledgerActions';
import { formatCurrency } from '../utils';

const BudgetPage = () => {
  const [searchParams] = useSearchParams();
  const [isEditing, setIsEditing] = useState(searchParams.get('edit') === '1');
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferDirection, setTransferDirection] = useState<TransferDirection>('deposit');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { budgetID } = useParams();
  const { expenses } = useExpenseStore();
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
    if (!budgetID || !user) return;
    try {
      setDeleting(true);
      await deleteCategory(user.id, budgetID);
      toast.success('Catégorie supprimée, dépenses conservées');
      navigate(`/h`);
    } catch (error) {
      setConfirmDelete(false);
      if (error instanceof SavingsNotEmptyError) {
        toast.error(
          `Cette épargne contient encore ${formatCurrency(error.balance)}. Retirez d'abord ce solde vers le Reste à Vivre.`
        );
        setTransferDirection('withdraw');
        setShowTransferModal(true);
        return;
      }
      console.error('Erreur lors de la suppression:', error);
      toast.error('Échec lors de la suppression');
    } finally {
      setDeleting(false);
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

  const isCapped = budget.type === 'capped';
  const isSavings = budget.type === 'savings';
  const typeLabel = isCapped ? 'Catégorie plafonnée' : isSavings ? 'Épargne' : 'Catégorie de suivi';

  // Plafond : mêmes seuils que les alertes et les Analyses (vigilance dès 80 %)
  const ratio = limit > 0 ? spent / limit : spent > 0 ? 1 : 0;
  const restant = limit - spent;
  const capStatus =
    spent > limit
      ? { tone: 'danger', bar: 'bg-danger', label: `Dépassé de ${formatCurrency(spent - limit)}`, Icon: AlertTriangle }
      : limit > 0 && spent === limit
        ? { tone: 'danger', bar: 'bg-danger', label: 'Plafond atteint', Icon: AlertTriangle }
        : ratio >= 0.8
          ? { tone: 'warning', bar: 'bg-warning', label: 'Plafond bientôt atteint', Icon: AlertTriangle }
          : { tone: 'success', bar: 'bg-primary', label: 'Dans les limites', Icon: CheckCircle2 };
  const toneClasses = {
    danger: 'bg-danger/10 border-danger/25 text-danger',
    warning: 'bg-warning/10 border-warning/25 text-warning',
    success: 'bg-success/10 border-success/25 text-success',
  }[capStatus.tone];
  const StatusIcon = capStatus.Icon;

  // Épargne
  const currentSaved = added - spent;
  const goal = budget.amount || 0;
  const savedPct = goal > 0 ? Math.min(100, Math.max(0, (currentSaved / goal) * 100)) : 0;
  const remainingToGoal = Math.max(0, goal - currentSaved);

  return (
    <PageWrapper
      title={
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Retour"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {typeLabel}
            </span>
            <h1 className="truncate text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-foreground">
              {budget.name}
            </h1>
          </div>
        </div>
      }
      action={
        <>
          <Button variant="outline" onClick={() => setIsEditing(true)} className="h-11 gap-2">
            <Edit className="w-4 h-4" aria-hidden="true" />
            Modifier
          </Button>
          <Button
            variant="outline-destructive"
            onClick={() => setConfirmDelete(true)}
            className="h-11 gap-2"
          >
            <Trash className="w-4 h-4" aria-hidden="true" />
            Supprimer
          </Button>
        </>
      }
    >
      <SEO
        title={`${budget.name} - Budget`}
        description={`Suivi des dépenses pour le budget ${budget.name}.`}
      />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
        <GlassCard
          glow={isCapped ? 'blue' : isSavings ? 'cyan' : 'none'}
          className="lg:col-span-3 p-6 md:p-7 rounded-3xl space-y-5"
        >
          {isCapped && (
            <>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Dépensé sur la période
                  </span>
                  <p className="mt-1 text-3xl md:text-4xl font-bold tracking-tight tabular-nums text-foreground">
                    {formatCurrency(spent)}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    sur un plafond de{' '}
                    <span className="font-semibold text-foreground">{formatCurrency(limit)}</span>
                  </p>
                </div>
                {budget.isFixedCharge && (
                  <Badge variant="neutral" className="gap-1 shrink-0">
                    <Lock className="w-3 h-3" aria-hidden="true" /> Charge fixe
                  </Badge>
                )}
              </div>

              <div>
                <div
                  role="progressbar"
                  aria-label={`Plafond ${budget.name}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.min(100, Math.round(ratio * 100))}
                  className="h-3 rounded-full bg-muted overflow-hidden"
                >
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none ${capStatus.bar}`}
                    style={{ width: `${Math.min(100, ratio * 100)}%` }}
                  />
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-muted-foreground tabular-nums">
                    {Math.round(ratio * 100)} % utilisés
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    {restant >= 0 ? (
                      <>
                        Reste{' '}
                        <span className="font-semibold text-foreground">{formatCurrency(restant)}</span>
                      </>
                    ) : (
                      <span className="font-semibold text-danger">{formatCurrency(restant)}</span>
                    )}
                  </span>
                </div>
              </div>

              <div
                className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold ${toneClasses}`}
              >
                <StatusIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                {capStatus.label}
              </div>

              <p className="text-xs text-muted-foreground leading-relaxed">
                Le plafond est un repère : il ne met pas d'argent de côté et ne change pas votre Reste
                à Vivre.
              </p>
            </>
          )}

          {isSavings && (
            <>
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Épargné
                </span>
                <p className="mt-1 text-3xl md:text-4xl font-bold tracking-tight tabular-nums text-savings">
                  {formatCurrency(currentSaved)}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  sur un objectif de{' '}
                  <span className="font-semibold text-foreground">{formatCurrency(goal)}</span>
                </p>
              </div>

              <div>
                <div
                  role="progressbar"
                  aria-label={`Objectif ${budget.name}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(savedPct)}
                  className="h-3 rounded-full bg-muted overflow-hidden"
                >
                  <div
                    className="h-full rounded-full bg-savings transition-[width] duration-500 motion-reduce:transition-none"
                    style={{ width: `${savedPct}%` }}
                  />
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-muted-foreground tabular-nums">
                    {Math.round(savedPct)} % de l'objectif
                  </span>
                  <span className="text-muted-foreground tabular-nums">
                    {remainingToGoal > 0 ? (
                      <>
                        Manque{' '}
                        <span className="font-semibold text-foreground">
                          {formatCurrency(remainingToGoal)}
                        </span>
                      </>
                    ) : (
                      <span className="font-semibold text-success">Objectif atteint</span>
                    )}
                  </span>
                </div>
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl border border-border bg-muted/60 px-4 py-3">
                  <dt className="text-xs text-muted-foreground">Versé (net)</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-foreground">
                    {formatCurrency(added)}
                  </dd>
                </div>
                <div className="rounded-xl border border-border bg-muted/60 px-4 py-3">
                  <dt className="text-xs text-muted-foreground">Dépensé depuis l'épargne</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-foreground">
                    {formatCurrency(spent)}
                  </dd>
                </div>
              </dl>
            </>
          )}

          {!isCapped && !isSavings && (
            <>
              <div>
                <span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Dépensé sur la période
                </span>
                <p className="mt-1 text-3xl md:text-4xl font-bold tracking-tight tabular-nums text-foreground">
                  {formatCurrency(spent)}
                </p>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Sans plafond : cette catégorie sert à voir où part votre argent, sans limite à
                respecter.
              </p>
            </>
          )}
        </GlassCard>

        <div className="lg:col-span-2">
          {isSavings ? (
            <GlassCard className="p-6 md:p-7 rounded-3xl space-y-5">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Mouvements</h2>
                <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
                  Verser baisse votre Reste à Vivre d'autant ; retirer le remonte.
                </p>
              </div>
              <div className="flex flex-col gap-2.5">
                <Button
                  variant="transfer"
                  className="h-12 w-full gap-2"
                  onClick={() => {
                    setTransferDirection('deposit');
                    setShowTransferModal(true);
                  }}
                >
                  <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  Verser dans l'épargne
                </Button>
                <Button
                  variant="outline"
                  className="h-12 w-full gap-2"
                  onClick={() => {
                    setTransferDirection('withdraw');
                    setShowTransferModal(true);
                  }}
                >
                  <ArrowDownLeft className="w-4 h-4" aria-hidden="true" />
                  Retirer vers le Reste à Vivre
                </Button>
              </div>
            </GlassCard>
          ) : (
            <ExpenseForm budget={budget} />
          )}
        </div>
      </div>

      <div className="mt-10 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl md:text-2xl font-bold tracking-tight">Opérations de la catégorie</h2>
          <Link
            to="/h/transactions"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary-text hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
          >
            Toutes
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>

        <Table
          expenses={expenses.filter(e => e.budget === budgetID)}
          incomes={[]}
          transfers={envelopeTransfers}
          currentBudgetId={budgetID}
        />
      </div>

      {isEditing && <EditCategoryModal budget={budget} onClose={() => setIsEditing(false)} />}

      <Dialog open={confirmDelete} onOpenChange={open => !deleting && setConfirmDelete(open)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Supprimer « {budget.name} » ?</DialogTitle>
            <DialogDescription>
              {isSavings
                ? "Une épargne ne peut être supprimée que vide. S'il reste de l'argent dedans, on vous proposera de le retirer d'abord."
                : 'Ses dépenses sont conservées, sans catégorie, et continuent de compter dans votre Reste à Vivre.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)} disabled={deleting}>
              Annuler
            </Button>
            <Button variant="destructive" onClick={handleDelete} isLoading={deleting}>
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <TransferModal
        isOpen={showTransferModal}
        onClose={() => setShowTransferModal(false)}
        initialEnvelopeId={budget.id}
        initialDirection={transferDirection}
      />
    </PageWrapper>
  );
};

export default BudgetPage;
