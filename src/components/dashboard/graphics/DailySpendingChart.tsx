import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts';
import type { PeriodAnalytics } from '../../../services/analytics/periodAnalytics';
import { formatCurrency } from '../../../utils';

const compact = (value: number) =>
  value >= 1_000_000 ? `${Math.round(value / 100_000) / 10}M` : value >= 1000 ? `${Math.round(value / 1000)}k` : String(value);

const CumulTooltip = ({ active, payload, label }: TooltipProps<number, string>) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass rounded-xl px-3 py-2 text-xs shadow-lg text-foreground">
      <p className="font-semibold mb-1">{label}</p>
      {payload.map(item => (
        <p key={item.dataKey as string} className="tabular-nums">
          {item.name} : {formatCurrency(Number(item.value))}
        </p>
      ))}
    </div>
  );
};

/**
 * Dépenses cumulées depuis le début de la période, face au rythme qui consommerait
 * exactement le Reste à Vivre à la fin de la période (§3.3). Au-dessus de la ligne : on dépense trop vite.
 */
const DailySpendingChart = ({ cumulative }: { cumulative: PeriodAnalytics['cumulative'] }) => {
  const hasBudget = cumulative.some(d => d.budget !== null);
  const last = cumulative[cumulative.length - 1];
  const summary =
    last && last.budget !== null
      ? last.spent > last.budget
        ? `Vous dépensez plus vite que le rythme recommandé : ${formatCurrency(last.spent)} contre ${formatCurrency(last.budget)} à ce jour.`
        : `Vous êtes sous le rythme recommandé : ${formatCurrency(last.spent)} dépensés pour ${formatCurrency(last.budget)} possibles à ce jour.`
      : last
        ? `${formatCurrency(last.spent)} dépensés sur la période.`
        : '';

  return (
    <div className="w-full">
      <h2 className="text-lg font-semibold">Dépenses cumulées</h2>
      <p className="text-sm text-muted-foreground mt-1 mb-4">{summary}</p>
      {cumulative.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">Aucune donnée sur cette période.</p>
      ) : (
        <div className="h-64" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={cumulative}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={{ stroke: 'var(--border)' }} interval="preserveStartEnd" minTickGap={28} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} width={36} tickFormatter={compact} />
              <Tooltip content={<CumulTooltip />} cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: '3 3' }} />
              {hasBudget && <Legend iconType="plainline" iconSize={14} wrapperStyle={{ fontSize: 12, color: 'var(--foreground)' }} />}
              <Line type="monotone" dataKey="spent" name="Dépensé" stroke="var(--primary)" strokeWidth={2} dot={false} isAnimationActive={false} />
              {hasBudget && (
                <Line type="linear" dataKey="budget" name="Rythme recommandé" stroke="var(--muted-foreground)" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};

export default DailySpendingChart;
