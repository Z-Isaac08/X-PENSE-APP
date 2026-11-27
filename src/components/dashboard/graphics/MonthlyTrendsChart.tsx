import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts';
import type { PeriodAnalytics } from '../../../services/analytics/periodAnalytics';
import { formatCurrency } from '../../../utils';

const compact = (value: number) =>
  value >= 1_000_000 ? `${Math.round(value / 100_000) / 10}M` : value >= 1000 ? `${Math.round(value / 1000)}k` : String(value);

const TrendTooltip = ({ active, payload, label }: TooltipProps<number, string>) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass rounded-xl px-3 py-2 text-xs shadow-lg text-foreground">
      <p className="font-semibold mb-1">{label}</p>
      {payload.map(item => (
        <p key={item.dataKey as string} className="flex items-center gap-2 tabular-nums">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ background: item.color }} />
          {item.name} : {formatCurrency(Number(item.value))}
        </p>
      ))}
    </div>
  );
};

/** Dépenses et revenus des 6 dernières périodes (statuts : dépenses = danger, revenus = success). */
const MonthlyTrendsChart = ({ trend }: { trend: PeriodAnalytics['trend'] }) => (
  <div className="w-full">
    <h2 className="text-lg font-semibold mb-4">Tendances par période</h2>
    {trend.every(t => t.expenses === 0 && t.incomes === 0) ? (
      <p className="py-12 text-center text-sm text-muted-foreground">Ajoutez des opérations pour voir vos tendances.</p>
    ) : (
      <div className="h-64" role="img" aria-label={trend.map(t => `${t.label} : ${formatCurrency(t.expenses)} dépensés, ${formatCurrency(t.incomes)} reçus`).join(' ; ')}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={trend} barGap={2} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={{ stroke: 'var(--border)' }} />
            <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} width={36} tickFormatter={compact} />
            <Tooltip content={<TrendTooltip />} cursor={{ fill: 'var(--muted)', opacity: 0.6 }} />
            <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12, color: 'var(--foreground)' }} />
            <Bar dataKey="expenses" name="Dépenses" fill="var(--danger)" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
            <Bar dataKey="incomes" name="Revenus" fill="var(--success)" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    )}
  </div>
);

export default MonthlyTrendsChart;
