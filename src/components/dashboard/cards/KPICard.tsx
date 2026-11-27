import { TrendingDown, TrendingUp } from 'lucide-react';
import React from 'react';
import { cn } from '../../../lib/utils';

interface KPICardProps {
  label: string;
  value: string;
  icon: React.ReactNode;
  /** Ligne d'explication sous le chiffre (référence, période…) */
  hint?: string;
  /** Variation en %, null = pas de référence : aucune tendance affichée */
  change?: number | null;
  changeLabel?: string;
  /** Une hausse est-elle une bonne nouvelle ? (revenus : oui ; dépenses : non) */
  higherIsBetter?: boolean;
  /** Statut porté par une icône et un texte, jamais par la couleur seule */
  status?: { label: string; tone: 'success' | 'warning' | 'danger'; icon: React.ReactNode };
}

const toneClass = { success: 'text-success', warning: 'text-warning', danger: 'text-danger' } as const;

export const KPICard: React.FC<KPICardProps> = ({ label, value, icon, hint, change, changeLabel, higherIsBetter = true, status }) => {
  const hasTrend = change !== undefined && change !== null && Number.isFinite(change);
  const rounded = hasTrend ? Math.round(change as number) : 0;
  const good = rounded === 0 ? null : (rounded > 0) === higherIsBetter;

  return (
    <div className="glass flex items-start gap-4 rounded-2xl p-5 shadow-sm">
      <div aria-hidden="true" className="p-3 rounded-xl bg-primary/10 text-primary-text border border-primary/20 shrink-0">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-muted-foreground">{label}</p>
        <p className="mt-0.5 text-2xl font-bold tracking-tight text-foreground tabular-nums truncate">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}

        {status && (
          <p className={cn('mt-1.5 flex items-center gap-1 text-xs font-bold', toneClass[status.tone])}>
            <span aria-hidden="true">{status.icon}</span>
            {status.label}
          </p>
        )}

        {hasTrend && (
          <p
            className={cn(
              'mt-1.5 flex items-center gap-1 text-xs font-bold',
              good === null ? 'text-muted-foreground' : good ? 'text-success' : 'text-danger'
            )}
          >
            {rounded > 0 ? <TrendingUp size={14} aria-hidden="true" /> : rounded < 0 ? <TrendingDown size={14} aria-hidden="true" /> : null}
            {rounded > 0 ? '+' : ''}
            {rounded} % {changeLabel}
          </p>
        )}
      </div>
    </div>
  );
};
