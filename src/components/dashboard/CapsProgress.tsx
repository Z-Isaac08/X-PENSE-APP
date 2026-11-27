import { Link } from 'react-router';
import type { PeriodAnalytics } from '../../services/analytics/periodAnalytics';
import { formatCurrency } from '../../utils';
import { cn } from '../../lib/utils';

/** Où en est chaque plafond sur la période : la barre et le texte disent la même chose (pas la couleur seule). */
export const CapsProgress = ({ caps }: { caps: PeriodAnalytics['caps'] }) => (
  <div className="w-full">
    <h2 className="text-lg font-semibold mb-4">Plafonds de la période</h2>
    {caps.length === 0 ? (
      <p className="text-sm text-muted-foreground">
        Aucune catégorie plafonnée.{' '}
        <Link to="/h/guide#plafonds" className="font-semibold text-primary-text underline underline-offset-2 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded">
          À quoi sert un plafond
        </Link>
      </p>
    ) : (
      <ul className="space-y-4">
        {caps.map(cap => {
          const ratio = cap.spent / cap.cap;
          const over = cap.spent > cap.cap;
          const tone = over ? 'bg-danger' : ratio >= 0.8 ? 'bg-warning' : 'bg-primary';
          return (
            <li key={cap.id}>
              <Link
                to={`/h/budgets/${cap.id}`}
                className="block rounded-xl -mx-2 px-2 py-1.5 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-medium text-foreground">{cap.name}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {formatCurrency(cap.spent)} / {formatCurrency(cap.cap)}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`Plafond ${cap.name}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.min(100, Math.round(ratio * 100))}
                  className="mt-2 h-2 rounded-full bg-muted overflow-hidden"
                >
                  <div className={cn('h-full rounded-full', tone)} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
                </div>
                <p className={cn('mt-1 text-xs', over ? 'font-semibold text-danger' : 'text-muted-foreground')}>
                  {over
                    ? `Dépassé de ${formatCurrency(cap.spent - cap.cap)}`
                    : `Reste ${formatCurrency(cap.cap - cap.spent)} (${Math.round(ratio * 100)} % utilisés)`}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    )}
  </div>
);
