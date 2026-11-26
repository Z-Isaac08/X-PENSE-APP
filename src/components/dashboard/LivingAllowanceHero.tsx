import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  HelpCircle,
  PiggyBank,
  Plus,
  Zap,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useBudgetStore } from '../../stores/budgetStore';
import { useExpenseStore } from '../../stores/expenseStore';
import { useFixedChargeStore } from '../../stores/fixedChargeStore';
import { useIncomeStore } from '../../stores/incomeStore';
import { usePreferencesStore } from '../../stores/preferencesStore';
import { useTransferStore } from '../../stores/transferStore';
import { formatCurrency } from '../../utils';
import { calculateLivingAllowance } from '../../utils/livingAllowanceCalculator';
import { getCurrentPeriod } from '../../utils/period';
import { Badge, Card, Progress, AnimatedAmount } from '../ui';

interface LivingAllowanceHeroProps {
  onOpenExpenseForm?: () => void;
  onOpenIncomeForm?: () => void;
  onOpenTransferModal?: () => void;
  onOpenPeriodModal?: () => void;
}

export const LivingAllowanceHero: React.FC<LivingAllowanceHeroProps> = ({
  onOpenExpenseForm,
  onOpenIncomeForm,
  onOpenTransferModal,
  onOpenPeriodModal,
}) => {
  const [showPeriodExplainer, setShowPeriodExplainer] = useState(false);

  const { budgets } = useBudgetStore();
  const { expenses } = useExpenseStore();
  const { incomes } = useIncomeStore();
  const { transfers } = useTransferStore();
  const { fixedCharges } = useFixedChargeStore();
  const { fiscalMonthStart, initialBalance, ledgerStartDate } = usePreferencesStore();

  const currentPeriod = useMemo(
    () => getCurrentPeriod(fiscalMonthStart || 1),
    [fiscalMonthStart]
  );

  const metrics = useMemo(() => {
    return calculateLivingAllowance(
      initialBalance || 0,
      currentPeriod,
      incomes,
      expenses,
      transfers,
      fixedCharges,
      budgets,
      ledgerStartDate
    );
  }, [initialBalance, currentPeriod, incomes, expenses, transfers, fixedCharges, budgets, ledgerStartDate]);

  // Formatage des dates du bandeau
  const formatDateLabel = (d: Date) =>
    d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });

  const periodLabel = `Période du ${formatDateLabel(currentPeriod.start)} au ${formatDateLabel(currentPeriod.end)}`;
  const daysProgressText = `Jour ${currentPeriod.daysElapsed}/${currentPeriod.daysTotal}`;

  return (
    <Card className="relative overflow-hidden p-6 md:p-8 bg-gradient-to-br from-white/95 via-white/90 to-blue-50/30 dark:from-neutral-900/90 dark:via-neutral-900/80 dark:to-blue-950/20 border border-neutral-200/80 dark:border-white/10 shadow-xl backdrop-blur-2xl rounded-3xl">
      {/* Halo lumineux d'ambiance en arrière-plan */}
      <div className="absolute -top-24 -right-24 w-72 h-72 bg-blue-500/10 dark:bg-blue-500/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-indigo-500/10 dark:bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 space-y-6">
        {/* Bandeau Permanent de Période (§3.2bis) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl bg-neutral-100/80 dark:bg-white/5 border border-neutral-200/60 dark:border-white/10 backdrop-blur-md">
          <div className="flex items-center gap-2.5 text-xs md:text-sm font-semibold text-neutral-700 dark:text-neutral-300">
            <span className="p-1.5 rounded-lg bg-[#3170dd]/10 text-[#3170dd] dark:text-blue-400">
              <Calendar className="w-4 h-4" />
            </span>
            <span>{periodLabel}</span>
            <span className="text-neutral-400">•</span>
            <span className="flex items-center gap-1 text-[#3170dd] dark:text-blue-400 font-bold">
              <Clock className="w-3.5 h-3.5" />
              {daysProgressText} ({currentPeriod.daysRemaining}j restants)
            </span>
            <button
              onClick={() => setShowPeriodExplainer(!showPeriodExplainer)}
              className="p-1 text-neutral-400 hover:text-neutral-600 dark:hover:text-white transition-colors"
              title="Comprendre le fonctionnement de votre période"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            {metrics.healthZone === 'healthy' && (
              <Badge variant="success" className="gap-1.5 py-1 px-3">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Rythme serein
              </Badge>
            )}
            {metrics.healthZone === 'warning' && (
              <Badge variant="warning" className="gap-1.5 py-1 px-3">
                <Zap className="w-3.5 h-3.5" />
                Vigilance rythme
              </Badge>
            )}
            {metrics.healthZone === 'critical' && (
              <Badge variant="critical" className="gap-1.5 py-1 px-3">
                <AlertTriangle className="w-3.5 h-3.5" />
                Attention découvert
              </Badge>
            )}
            {onOpenPeriodModal && (
              <button
                onClick={onOpenPeriodModal}
                className="text-xs text-neutral-400 hover:text-[#3170dd] dark:hover:text-blue-400 font-medium underline transition-colors ml-2"
              >
                Changer le début
              </button>
            )}
          </div>
        </div>

        {/* Bulle explicative de la période */}
        {showPeriodExplainer && (
          <div className="p-4 rounded-2xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/40 text-xs text-neutral-700 dark:text-neutral-300 animate-fadeIn space-y-1.5">
            <p className="font-bold text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
              Comment fonctionne votre période ?
            </p>
            <p className="leading-relaxed">
              Votre argent ne repart pas de zéro chaque mois : vos revenus et vos dépenses se cumulent naturellement en continu.
            </p>
            <p className="leading-relaxed">
              Cette période ({periodLabel} inclus) sert simplement de repère pour diviser votre argent disponible et vous recommander un <strong>budget quotidien sécurisé</strong> ({formatCurrency(metrics.dailyAllowance)}/jour).
            </p>
          </div>
        )}

        {/* Section Principale : Reste à Vivre & Budget Quotidien */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Bloc Reste à Vivre */}
          <div className="lg:col-span-7 space-y-2">
            <span className="text-xs font-semibold uppercase tracking-widest text-neutral-400 dark:text-neutral-500">
              Reste à Vivre Réel Disponible
            </span>
            <div className="flex items-baseline gap-3 flex-wrap">
              <AnimatedAmount
                value={metrics.livingAllowance}
                className="text-4xl md:text-6xl font-black tracking-tight text-neutral-900 dark:text-white"
              />
              <span className="text-xs md:text-sm font-medium text-neutral-500 dark:text-neutral-400">
                sur le pot commun
              </span>
            </div>

            <p className="text-xs md:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed pt-1">
              Charges fixes ({formatCurrency(metrics.totalFixedCharges)}) et transferts vers enveloppes déjà déduits.
            </p>
          </div>

          {/* Bloc Budget Quotidien & Hebdomadaire */}
          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-white/70 dark:bg-neutral-800/60 border border-neutral-200/60 dark:border-white/5 backdrop-blur-md shadow-sm">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 block mb-1">
                Budget / Jour
              </span>
              <AnimatedAmount
                value={metrics.dailyAllowance}
                className="text-xl md:text-2xl font-bold text-[#3170dd] dark:text-blue-400 tracking-tight block"
              />
              <span className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-1 block">
                Recommandé aujourd'hui
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-white/70 dark:bg-neutral-800/60 border border-neutral-200/60 dark:border-white/5 backdrop-blur-md shadow-sm">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 block mb-1">
                Budget / Semaine
              </span>
              <AnimatedAmount
                value={metrics.weeklyAllowance}
                className="text-xl md:text-2xl font-bold text-indigo-600 dark:text-indigo-400 tracking-tight block"
              />
              <span className="text-[10px] text-neutral-500 dark:text-neutral-400 mt-1 block">
                Pour les 7 prochains jours
              </span>
            </div>
          </div>
        </div>

        {/* Jauge de progression & Rythme */}
        <div className="space-y-2 pt-2 border-t border-neutral-100 dark:border-neutral-800/80">
          <div className="flex justify-between text-xs font-semibold text-neutral-600 dark:text-neutral-400">
            <span>
              Revenus totaux :{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">
                {formatCurrency(metrics.totalIncomes)}
              </strong>
            </span>
            <span>
              Dépenses variables de la période :{' '}
              <strong className="text-rose-600 dark:text-rose-400">
                {formatCurrency(metrics.totalVariableExpensesInPeriod)}
              </strong>{' '}
              ({metrics.spentRatio}%)
            </span>
          </div>
          <Progress
            value={metrics.spentRatio}
            variant={
              metrics.healthZone === 'critical'
                ? 'critical'
                : metrics.healthZone === 'warning'
                  ? 'warning'
                  : 'default'
            }
          />
        </div>

        {/* Boutons d'Action Rapide */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-2 flex-wrap">
            {onOpenExpenseForm && (
              <button
                onClick={onOpenExpenseForm}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition-all duration-200 active:scale-[0.98] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Ajouter Dépense</span>
              </button>
            )}
            {onOpenIncomeForm && (
              <button
                onClick={onOpenIncomeForm}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 transition-all duration-200 active:scale-[0.98] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Ajouter Revenu</span>
              </button>
            )}
            {onOpenTransferModal && (
              <button
                onClick={onOpenTransferModal}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 transition-all duration-200 active:scale-[0.98] cursor-pointer"
              >
                <PiggyBank className="w-4 h-4" aria-hidden="true" />
                <span>Épargne</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
};
