import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip, type TooltipProps } from 'recharts';
import type { CategorySlice } from '../../../services/analytics/periodAnalytics';
import { formatCurrency } from '../../../utils';

// Palette catégorielle validée (tokens --chart-1..6 dans index.css) ; gris pour « Sans catégorie » / « Autres »
const colorOf = (slice: CategorySlice) => (slice.colorIndex === null ? 'var(--chart-other)' : `var(--chart-${slice.colorIndex + 1})`);

const SliceTooltip = ({ active, payload }: TooltipProps<number, string>) => {
  const slice = payload?.[0]?.payload as CategorySlice | undefined;
  if (!active || !slice) return null;
  return (
    <div className="glass rounded-xl px-3 py-2 text-xs shadow-lg text-foreground">
      <p className="font-semibold">{slice.name}</p>
      <p className="tabular-nums">
        {formatCurrency(slice.total)} · {Math.round(slice.share)} %
      </p>
    </div>
  );
};

/** Répartition des dépenses de la période : anneau + liste (libellés visibles, sert aussi de vue tableau). */
const CategorySpendingChart = ({ categories, total }: { categories: CategorySlice[]; total: number }) => (
  <div className="w-full">
    <h2 className="text-lg font-semibold mb-4">Répartition des dépenses</h2>
    {categories.length === 0 ? (
      <p className="py-12 text-center text-sm text-muted-foreground">Aucune dépense sur cette période.</p>
    ) : (
      <div className="grid gap-6 sm:grid-cols-[12rem_minmax(0,1fr)] sm:items-center">
        <div className="relative mx-auto h-48 w-48" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={categories} dataKey="total" nameKey="name" innerRadius="62%" outerRadius="100%" paddingAngle={1.5} stroke="var(--card)" strokeWidth={2} isAnimationActive={false}>
                {categories.map(slice => (
                  <Cell key={slice.key} fill={colorOf(slice)} />
                ))}
              </Pie>
              <Tooltip content={<SliceTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xs text-muted-foreground">Total</span>
            <span className="text-sm font-bold tabular-nums text-foreground">{formatCurrency(total)}</span>
          </div>
        </div>

        <table className="w-full table-fixed text-sm">
          <caption className="sr-only">Dépenses par catégorie sur la période</caption>
          {/* Colonnes chiffrées à largeur fixe : un nom long se tronque au lieu de pousser les montants */}
          <colgroup>
            <col />
            <col className="w-28" />
            <col className="w-12" />
          </colgroup>
          <thead className="sr-only">
            <tr>
              <th scope="col">Catégorie</th>
              <th scope="col">Montant</th>
              <th scope="col">Part</th>
            </tr>
          </thead>
          <tbody>
            {categories.map(slice => (
              <tr key={slice.key} className="border-b border-border last:border-0">
                <th scope="row" className="py-2 pr-2 text-left font-normal text-foreground">
                  <span className="flex items-center gap-2 min-w-0">
                    <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-sm" style={{ background: colorOf(slice) }} />
                    <span className="truncate" title={slice.name}>{slice.name}</span>
                  </span>
                </th>
                <td className="py-2 px-2 text-right tabular-nums whitespace-nowrap text-foreground">{formatCurrency(slice.total)}</td>
                <td className="py-2 pl-2 text-right tabular-nums whitespace-nowrap text-muted-foreground">{Math.round(slice.share)} %</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
  </div>
);

export default CategorySpendingChart;
