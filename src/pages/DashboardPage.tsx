import { FileDown } from 'lucide-react';
import { useState } from 'react';
import { KPICardsContainer } from '../components/dashboard/cards/KPICardsContainer';
import CategorySpendingChart from '../components/dashboard/graphics/CategorySpendingChart';
import DailySpendingChart from '../components/dashboard/graphics/DailySpendingChart';
import MonthlyTrendsChart from '../components/dashboard/graphics/MonthlyTrendsChart';
import { generateMonthlyReport } from '../components/pdf/generateMonthlyReport';
import { useBudgetStore } from '../stores/budgetStore';
import { useExpenseStore } from '../stores/expenseStore';
import { useFixedChargeStore } from '../stores/fixedChargeStore';
import { useIncomeStore } from '../stores/incomeStore';
import { usePreferencesStore } from '../stores/preferencesStore';
import { useTransferStore } from '../stores/transferStore';
import { formatPeriodLabel, getPeriodAt } from '../utils/period';
import PageWrapper from '../components/layout/PageWrapper';
import { Button, GlassCard } from '../components/ui';
import SEO from '../components/SEO';

const DashboardPage = () => {
  const { incomes } = useIncomeStore();
  const { expenses } = useExpenseStore();
  const { transfers } = useTransferStore();
  const { fixedCharges } = useFixedChargeStore();
  const { budgets } = useBudgetStore();
  const { fiscalMonthStart, initialBalance, ledgerStartDate } = usePreferencesStore();

  // PDF report: the current budget period and the 12 before it (§3.2)
  const [selectedPeriodOffset, setSelectedPeriodOffset] = useState(0);
  const availablePeriods = Array.from({ length: 13 }, (_, i) => {
    const period = getPeriodAt(fiscalMonthStart || 1, -i);
    return { offset: -i, period, label: formatPeriodLabel(period) };
  });

  return (
    <PageWrapper
      title="Tableau de bord"
      description="Analysez vos habitudes de dépenses, l'évolution de votre budget et vos tendances mensuelles."
      action={
        <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center w-full sm:w-auto">
          <select
            aria-label="Période du rapport"
            value={selectedPeriodOffset}
            onChange={e => setSelectedPeriodOffset(Number(e.target.value))}
            className="h-10 px-4 rounded-xl border border-neutral-200/80 dark:border-white/10 bg-white/80 dark:bg-neutral-900 text-xs font-semibold text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#3170dd]/60 cursor-pointer transition-all"
          >
            {availablePeriods.map(({ offset, label }) => (
              <option key={offset} value={offset}>
                {label}
              </option>
            ))}
          </select>

          <Button
            onClick={() => {
              const selected =
                availablePeriods.find(p => p.offset === selectedPeriodOffset) ?? availablePeriods[0];
              generateMonthlyReport({
                period: selected.period,
                expenses,
                incomes,
                transfers,
                fixedCharges,
                budgets,
                initialBalance: initialBalance || 0,
                ledgerStartDate,
              });
            }}
            className="gap-2 text-xs"
          >
            <FileDown size={16} />
            <span>Télécharger le rapport</span>
          </Button>
        </div>
      }
    >
      <SEO
        title="Analyses - Xpense"
        description="Analysez vos habitudes de dépenses, l'évolution de votre budget et vos tendances mensuelles."
      />

      <div className="space-y-8">
        <KPICardsContainer />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <GlassCard className="w-full p-6 md:p-8 rounded-3xl border border-neutral-200/80 dark:border-white/10">
            <MonthlyTrendsChart />
          </GlassCard>
          <GlassCard className="w-full p-6 md:p-8 rounded-3xl border border-neutral-200/80 dark:border-white/10">
            <CategorySpendingChart />
          </GlassCard>
        </div>

        <GlassCard className="w-full p-6 md:p-8 rounded-3xl border border-neutral-200/80 dark:border-white/10">
          <DailySpendingChart />
        </GlassCard>
      </div>
    </PageWrapper>
  );
};

export default DashboardPage;
