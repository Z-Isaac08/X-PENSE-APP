import { ArrowRight, Lock, Plus, Tag, Wallet } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import BudgetForm from '../components/budgetForm/budgetForm';
import { LivingAllowanceHero } from '../components/dashboard/LivingAllowanceHero';
import PageWrapper from '../components/layout/PageWrapper';
import { AddExpenseModal } from '../components/modals/AddExpenseModal';
import { AddIncomeModal } from '../components/modals/AddIncomeModal';
import { PeriodSetupModal } from '../components/modals/PeriodSetupModal';
import { TransferModal } from '../components/modals/TransferModal';
import { checkMonthlyTriggers } from '../components/notifications/checkMonthlyTriggers';
import { runNotificationEngine } from '../components/notifications/notificationEngine';
import SEO from '../components/SEO';
import Table from '../components/table/Table';
import { Button, GlassCard, Progress } from '../components/ui';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { useBudgetStore } from '../stores/budgetStore';
import { useDashboardStore } from '../stores/dashboardStore';
import { useExpenseStore } from '../stores/expenseStore';
import { useFixedChargeStore } from '../stores/fixedChargeStore';
import { useIncomeStore } from '../stores/incomeStore';
import { useTransferStore } from '../stores/transferStore';
import { useUserStore } from '../stores/userStore';
import { formatCurrency } from '../utils';

const HomePage = () => {
  const { budgets } = useBudgetStore();
  const { expenses } = useExpenseStore();
  const { incomes } = useIncomeStore();
  const { transfers, getNetTransfersForEnvelope, getEnvelopeSpent } = useTransferStore();
  const { getBudgetUsage } = useDashboardStore();
  const { fixedCharges } = useFixedChargeStore();
  const { user } = useUserStore();
  const navigate = useNavigate();

  const [showCategoryStudio, setShowCategoryStudio] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showIncomeModal, setShowIncomeModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [selectedSavingsId, setSelectedSavingsId] = useState<string>('');
  const [showPeriodModal, setShowPeriodModal] = useState(false);

  // Combiner et trier toutes les transactions par date (dépenses, revenus, transferts)
  const allTransactions = [
    ...expenses.map(expense => ({ ...expense, type: 'expense' as const })),
    ...incomes.map(income => ({ ...income, type: 'income' as const })),
    ...transfers.map(transfer => ({ ...transfer, type: 'transfer' as const })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5);

  const visibleExpenses = allTransactions
    .filter(tx => tx.type === 'expense')
    .map(({ type, ...expense }) => expense);

  const visibleIncomes = allTransactions
    .filter(tx => tx.type === 'income')
    .map(({ type, ...income }) => income);

  const visibleTransfers = allTransactions
    .filter(tx => tx.type === 'transfer')
    .map(({ type, ...transfer }) => transfer);

  const displayBudgets = useMemo(() => {
    if (!budgets || budgets.length === 0) return [];
    const sorted = [...budgets].sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || '')
    );
    return sorted.slice(0, 3);
  }, [budgets]);

  const isRunningCheck = useRef(false);

  useEffect(() => {
    const runAllChecks = async () => {
      if (!user || isRunningCheck.current) return;

      const lastCheck = localStorage.getItem('lastMonthlyCheck');
      const today = new Date().toDateString();

      // Moteur unifié de notification proactif et dédoublonné
      await runNotificationEngine(user.id, expenses, incomes, budgets, transfers, fixedCharges);

      if (lastCheck === today) return;
      isRunningCheck.current = true;

      try {
        localStorage.setItem('lastMonthlyCheck', today);
        await checkMonthlyTriggers(user.id, expenses, incomes);
      } catch (error) {
        console.error('Erreur lors du check mensuel :', error);
        localStorage.removeItem('lastMonthlyCheck');
      } finally {
        isRunningCheck.current = false;
      }
    };

    runAllChecks();
  }, [user, expenses, incomes, budgets]);

  const handleBudgetClick = (id: string) => {
    navigate(`/h/budgets/${id}`);
  };

  if (!user) return null;

  return (
    <PageWrapper>
      <SEO
        title="Tableau de bord - Xpense"
        description="Vue d'ensemble de vos finances personnelles, Reste à Vivre et dernières transactions."
      />

      <div className="space-y-8">
        {/* En-tête Living Dashboard */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-neutral-200/60 dark:border-white/5">
          <div>
            <h1 className="text-3xl md:text-5xl font-black tracking-tight text-neutral-900 dark:text-white">
              Bonjour, <span className="text-[#3170dd]">{user.name}</span>
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              Votre situation financière pour le mois en cours.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <Button
              variant="default"
              size="default"
              onClick={() => setShowCategoryStudio(true)}
              className="gap-2"
            >
              <Plus className="h-4 w-4" /> Nouvelle catégorie
            </Button>
            <Link
              to="/h/budgets"
              className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold text-neutral-600 dark:text-neutral-300 transition-colors hover:bg-neutral-100 dark:hover:bg-white/5 hover:text-[#3170dd]"
            >
              Toutes <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Hero Glass Banner (Reste à Vivre) */}
        <LivingAllowanceHero
          onOpenExpenseForm={() => setShowExpenseModal(true)}
          onOpenIncomeForm={() => setShowIncomeModal(true)}
          onOpenTransferModal={() => setShowTransferModal(true)}
          onOpenPeriodModal={() => setShowPeriodModal(true)}
        />

        {/* Section Catégories & Plafonds */}
        {/* Section Catégories de Budget */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-blue-500/10 text-[#3170dd] border border-blue-500/20">
                <Tag className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white">
                  Catégories de budget
                </h2>
                <p className="text-xs text-neutral-500">Plafonds actifs et cagnottes d'épargne</p>
              </div>
            </div>

            <span className="text-xs font-semibold text-neutral-400">3 plus récentes</span>
          </div>

          {budgets.length === 0 ? (
            <GlassCard className="p-8 text-center flex flex-col items-center justify-center space-y-3 rounded-2xl">
              <div className="p-3 rounded-full bg-blue-500/10 text-[#3170dd]">
                <Tag className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-neutral-900 dark:text-white">
                Aucune catégorie configurée
              </h3>
              <p className="text-xs text-neutral-400 max-w-sm">
                Ajoutez une catégorie comme Alimentation, Transport ou Épargne pour commencer.
              </p>
              <Button
                variant="default"
                size="sm"
                onClick={() => setShowCategoryStudio(true)}
                className="mt-2 gap-2"
              >
                <Plus className="w-4 h-4" />
                <span>Créer une catégorie</span>
              </Button>
            </GlassCard>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {displayBudgets.map(budget => {
                const budgetUsage = budget.type === 'savings' ? null : getBudgetUsage(budget.id);
                const spent =
                  budget.type === 'savings'
                    ? getEnvelopeSpent(budget.id, expenses)
                    : budgetUsage!.spent;
                const added = getNetTransfersForEnvelope(budget.id);

                if (budget.type === 'capped') {
                  const effectiveCap = budget.amount || 0;
                  const remaining = budgetUsage!.remaining;
                  const ratio = budgetUsage!.percentage;
                  const isOver = remaining < 0;

                  return (
                    <GlassCard
                      key={budget.id}
                      glow="blue"
                      interactive={true}
                      onClick={() => handleBudgetClick(budget.id)}
                      className="rounded-2xl p-5 flex flex-col justify-between space-y-4"
                    >
                      {/* En-tête */}
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold">
                            <span className={isOver ? 'text-rose-500' : 'text-[#3170dd]'}>
                              Budget plafonné
                            </span>
                            {budget.isFixedCharge && (
                              <span className="flex items-center gap-0.5 text-neutral-400 border-l border-neutral-300 dark:border-white/10 pl-2">
                                <Lock className="w-2.5 h-2.5" />
                                <span>Fixe</span>
                              </span>
                            )}
                          </div>
                          <h3 className="font-bold text-base text-neutral-900 dark:text-white">
                            {budget.name}
                          </h3>
                        </div>

                        {/* Plafond de dépenses mis en avant */}
                        <div className="text-right shrink-0">
                          <span className="block text-[10px] text-neutral-400 uppercase tracking-wide">
                            Plafond
                          </span>
                          <span
                            className={`text-sm font-bold ${isOver ? 'text-rose-500' : 'text-neutral-800 dark:text-neutral-100'}`}
                          >
                            {formatCurrency(effectiveCap)}
                          </span>
                        </div>
                      </div>

                      {/* Suivi des dépenses par rapport au plafond */}
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-neutral-500 font-medium">
                            Dépensé :{' '}
                            <span className="font-bold text-neutral-700 dark:text-neutral-300">
                              {formatCurrency(spent)}
                            </span>
                          </span>
                          <span
                            className={`font-bold ${isOver ? 'text-rose-500' : 'text-neutral-500'}`}
                          >
                            {isOver
                              ? `Dépassé de ${formatCurrency(Math.abs(remaining))}`
                              : `Reste ${formatCurrency(remaining)}`}
                          </span>
                        </div>
                        <Progress
                          value={ratio}
                          variant={isOver ? 'critical' : ratio > 80 ? 'warning' : 'default'}
                        />
                      </div>
                    </GlassCard>
                  );
                } else if (budget.type === 'savings') {
                  const goal = budget.amount || 0;
                  const netSaved = added - spent;
                  const ratio = goal > 0 ? Math.min((netSaved / goal) * 100, 100) : 0;
                  const isAchieved = netSaved >= goal && goal > 0;

                  return (
                    <GlassCard
                      key={budget.id}
                      glow="blue"
                      interactive={true}
                      onClick={() => handleBudgetClick(budget.id)}
                      className="rounded-2xl p-5 flex flex-col justify-between space-y-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span
                            className={`mb-2 block text-xs font-bold ${isAchieved ? 'text-emerald-600 dark:text-emerald-400' : 'text-emerald-500'}`}
                          >
                            {isAchieved ? 'Objectif atteint 🎉' : 'Épargne'}
                          </span>
                          <h3 className="font-bold text-base text-neutral-900 dark:text-white">
                            {budget.name}
                          </h3>
                        </div>

                        <span className="text-xs font-bold text-neutral-400">
                          Cible : {formatCurrency(goal)}
                        </span>
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between text-xs">
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                            {formatCurrency(netSaved)} mis de côté
                          </span>
                          <span className="text-neutral-400 font-bold">{ratio.toFixed(0)}%</span>
                        </div>
                        <Progress value={ratio} variant="success" />
                      </div>

                      <div className="pt-2 flex justify-end" onClick={e => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSavingsId(budget.id);
                            setShowTransferModal(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 transition-all cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Alimenter</span>
                        </button>
                      </div>
                    </GlassCard>
                  );
                } else {
                  return (
                    <GlassCard
                      key={budget.id}
                      glow="blue"
                      interactive={true}
                      onClick={() => handleBudgetClick(budget.id)}
                      className="rounded-2xl p-5 flex flex-col justify-between space-y-4"
                    >
                      <div>
                        <span className="mb-2 block text-xs font-bold text-[#3170dd]">
                          Suivi libre
                        </span>
                        <h3 className="font-bold text-base text-neutral-900 dark:text-white">
                          {budget.name}
                        </h3>
                      </div>

                      <div className="text-center py-2">
                        <span className="text-2xl font-black text-[#3170dd] tracking-tight">
                          {formatCurrency(spent)}
                        </span>
                        <span className="text-[11px] text-neutral-500 block mt-0.5">
                          dépensé sur la période
                        </span>
                      </div>
                    </GlassCard>
                  );
                }
              })}
            </div>
          )}
        </div>

        {/* Section Transactions Récentes */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-blue-500/10 text-[#3170dd] border border-blue-500/20">
                <Wallet className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white">
                  Dernières Opérations
                </h2>
                <p className="text-xs text-neutral-500">Flux d'activité récent</p>
              </div>
            </div>

            <Link
              to="/h/transactions"
              className="text-xs font-bold text-[#3170dd] dark:text-blue-400 hover:underline flex items-center gap-1.5"
            >
              <span>Voir tout</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <Table expenses={visibleExpenses} incomes={visibleIncomes} transfers={visibleTransfers} />
        </div>
      </div>

      {/* Modal nouvelle catégorie */}
      <Dialog
        open={showCategoryStudio}
        onOpenChange={open => !open && setShowCategoryStudio(false)}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl p-0 overflow-hidden">
          <DialogHeader className="border-b border-neutral-200/70 dark:border-white/10 px-6 pt-6 pb-4">
            <DialogTitle>Nouvelle catégorie</DialogTitle>
            <DialogDescription>
              Créez un budget plafonné, un objectif d'épargne ou une catégorie de suivi libre.
            </DialogDescription>
          </DialogHeader>
          <div className="px-6 pb-6 pt-4">
            <BudgetForm standalone={false} onSuccess={() => setShowCategoryStudio(false)} />
          </div>
        </DialogContent>
      </Dialog>
      {/* Modale d'ajout de dépense */}
      <AddExpenseModal isOpen={showExpenseModal} onClose={() => setShowExpenseModal(false)} />

      {/* Modale d'ajout de revenu */}
      <AddIncomeModal isOpen={showIncomeModal} onClose={() => setShowIncomeModal(false)} />

      {/* Modale de transfert Pot ↔ Enveloppes */}
      <TransferModal
        isOpen={showTransferModal}
        onClose={() => {
          setShowTransferModal(false);
          setSelectedSavingsId('');
        }}
        initialEnvelopeId={selectedSavingsId || undefined}
        initialDirection="deposit"
      />

      {/* Modale de configuration de période */}
      <PeriodSetupModal isOpen={showPeriodModal} onClose={() => setShowPeriodModal(false)} />
    </PageWrapper>
  );
};

export default HomePage;
