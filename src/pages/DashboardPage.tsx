import { FileDown } from 'lucide-react';
import { useState } from 'react';
import { KPICardsContainer } from '../components/dashboard/cards/KPICardsContainer';
import CategorySpendingChart from '../components/dashboard/graphics/CategorySpendingChart';
import DailySpendingChart from '../components/dashboard/graphics/DailySpendingChart';
import MonthlyTrendsChart from '../components/dashboard/graphics/MonthlyTrendsChart';
import { generateMonthlyReport } from '../components/pdf/generateMonthlyReport';
import { useExpenseStore } from '../stores/expenseStore';
import { useIncomeStore } from '../stores/incomeStore';
import PageWrapper from '../components/layout/PageWrapper';
import { Button, GlassCard } from '../components/ui';
import SEO from '../components/SEO';

const DashboardPage = () => {
  const { incomes } = useIncomeStore();
  const { expenses } = useExpenseStore();
  const now = new Date();

  // State for PDF report month selection
  const [selectedPdfMonth, setSelectedPdfMonth] = useState<number>(now.getMonth());
  const [selectedPdfYear, setSelectedPdfYear] = useState<number>(now.getFullYear());

  // Generate list of available months (last 12 months + current)
  const getAvailableMonths = () => {
    const months = [];
    for (let i = 0; i <= 12; i++) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        month: date.getMonth(),
        year: date.getFullYear(),
        label: date.toLocaleString('fr-FR', { month: 'long', year: 'numeric' }),
      });
    }
    return months;
  };

  const availableMonths = getAvailableMonths();

  return (
    <PageWrapper
      title="Tableau de bord"
      description="Analysez vos habitudes de dépenses, l'évolution de votre budget et vos tendances mensuelles."
      action={
        <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center w-full sm:w-auto">
          <select
            value={`${selectedPdfYear}-${selectedPdfMonth}`}
            onChange={e => {
              const [year, month] = e.target.value.split('-');
              setSelectedPdfYear(Number(year));
              setSelectedPdfMonth(Number(month));
            }}
            className="h-10 px-4 rounded-xl border border-neutral-200/80 dark:border-white/10 bg-white/80 dark:bg-neutral-900 text-xs font-semibold text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-[#3170dd]/60 cursor-pointer transition-all"
          >
            {availableMonths.map(({ month, year, label }) => (
              <option key={`${year}-${month}`} value={`${year}-${month}`}>
                {label}
              </option>
            ))}
          </select>

          <Button
            onClick={() => {
              generateMonthlyReport(expenses, incomes, selectedPdfMonth, selectedPdfYear);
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
