import { FileDown } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CapsProgress } from '../components/dashboard/CapsProgress';
import { KPICardsContainer } from '../components/dashboard/cards/KPICardsContainer';
import CategorySpendingChart from '../components/dashboard/graphics/CategorySpendingChart';
import DailySpendingChart from '../components/dashboard/graphics/DailySpendingChart';
import MonthlyTrendsChart from '../components/dashboard/graphics/MonthlyTrendsChart';
import PageWrapper from '../components/layout/PageWrapper';
import { generateMonthlyReport } from '../components/pdf/generateMonthlyReport';
import SEO from '../components/SEO';
import { Button, GlassCard } from '../components/ui';
import { buildPeriodAnalytics } from '../services/analytics/periodAnalytics';
import { useBudgetStore } from '../stores/budgetStore';
import { useExpenseStore } from '../stores/expenseStore';
import { useFixedChargeStore } from '../stores/fixedChargeStore';
import { useIncomeStore } from '../stores/incomeStore';
import { usePreferencesStore } from '../stores/preferencesStore';
import { useTransferStore } from '../stores/transferStore';
import { formatPeriodLabel, getPeriodAt } from '../utils/period';

const DashboardPage = () => {
  const { incomes } = useIncomeStore();
  const { expenses } = useExpenseStore();
  const { transfers } = useTransferStore();
  const { fixedCharges } = useFixedChargeStore();
  const { budgets } = useBudgetStore();
  const { fiscalMonthStart, initialBalance, ledgerStartDate } = usePreferencesStore();

  // Une seule période choisie pour toute la page et le rapport PDF : l'en-cours et les 12 précédentes
  const [offset, setOffset] = useState(0);
  const periods = useMemo(
    () =>
      Array.from({ length: 13 }, (_, i) => {
        const period = getPeriodAt(fiscalMonthStart || 1, -i);
        return { offset: -i, period, label: i === 0 ? `${formatPeriodLabel(period)} (en cours)` : formatPeriodLabel(period) };
      }),
    [fiscalMonthStart]
  );
  const selected = periods.find(p => p.offset === offset) ?? periods[0];

  const analytics = useMemo(
    () =>
      buildPeriodAnalytics({
        period: selected.period,
        now: new Date(),
        initialBalance: initialBalance || 0,
        ledgerStartDate,
        expenses,
        incomes,
        transfers,
        fixedCharges,
        budgets,
      }),
    [selected, initialBalance, ledgerStartDate, expenses, incomes, transfers, fixedCharges, budgets]
  );

  return (
    <PageWrapper
      title="Analyses"
      description="Vos dépenses, vos revenus et votre rythme, période par période."
      action={
        <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center w-full sm:w-auto">
          <label htmlFor="analyses-periode" className="sr-only">
            Période analysée
          </label>
          <select
            id="analyses-periode"
            value={offset}
            onChange={e => setOffset(Number(e.target.value))}
            className="h-11 px-4 rounded-xl border border-input bg-card/80 text-base sm:text-sm font-semibold text-foreground cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {periods.map(({ offset: value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <Button
            onClick={() =>
              generateMonthlyReport({
                period: selected.period,
                expenses,
                incomes,
                transfers,
                fixedCharges,
                budgets,
                initialBalance: initialBalance || 0,
                ledgerStartDate,
              })
            }
            className="gap-2 h-11"
          >
            <FileDown size={16} aria-hidden="true" />
            <span>Rapport PDF</span>
          </Button>
        </div>
      }
    >
      <SEO title="Analyses - Xpense" description="Vos dépenses, vos revenus et votre rythme, période par période." />

      <div className="space-y-6 md:space-y-8">
        <KPICardsContainer analytics={analytics} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <GlassCard className="w-full p-5 md:p-7 rounded-3xl">
            <CategorySpendingChart categories={analytics.categories} total={analytics.expenses.total} />
          </GlassCard>
          <GlassCard className="w-full p-5 md:p-7 rounded-3xl">
            <CapsProgress caps={analytics.caps} />
          </GlassCard>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <GlassCard className="w-full p-5 md:p-7 rounded-3xl">
            <DailySpendingChart cumulative={analytics.cumulative} />
          </GlassCard>
          <GlassCard className="w-full p-5 md:p-7 rounded-3xl">
            <MonthlyTrendsChart trend={analytics.trend} />
          </GlassCard>
        </div>
      </div>
    </PageWrapper>
  );
};

export default DashboardPage;
