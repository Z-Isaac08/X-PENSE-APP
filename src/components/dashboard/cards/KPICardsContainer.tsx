import { AlertTriangle, CheckCircle2, CreditCard, Gauge, PiggyBank, Target, Wallet, Zap, Activity } from 'lucide-react';
import React from 'react';
import type { PeriodAnalytics } from '../../../services/analytics/periodAnalytics';
import { formatCurrency } from '../../../utils';
import { KPICard } from './KPICard';

const ZONES = {
  healthy: { label: 'Rythme serein', tone: 'success', icon: <CheckCircle2 size={14} /> },
  warning: { label: 'Vigilance : un peu au-dessus', tone: 'warning', icon: <Zap size={14} /> },
  critical: { label: 'Tension : nettement au-dessus', tone: 'danger', icon: <AlertTriangle size={14} /> },
} as const;

/** Les six chiffres clés de la période choisie (audit Analyses). */
export const KPICardsContainer: React.FC<{ analytics: PeriodAnalytics }> = ({ analytics: a }) => {
  const sameDays = a.isCurrent ? `vs les ${a.daysCounted} premiers jours de la période précédente` : 'vs la période précédente';
  const capsOver = a.caps.filter(c => c.spent > c.cap).length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <KPICard
        label="Dépenses"
        value={formatCurrency(a.expenses.total)}
        icon={<CreditCard size={20} />}
        change={a.expenses.change}
        changeLabel={sameDays}
        higherIsBetter={false}
        hint={a.expenses.change === null ? 'Pas encore de période précédente à comparer' : undefined}
      />
      <KPICard
        label="Revenus"
        value={formatCurrency(a.incomes.total)}
        icon={<Wallet size={20} />}
        change={a.incomes.change}
        changeLabel={sameDays}
        hint={a.incomes.change === null ? 'Pas encore de période précédente à comparer' : undefined}
      />
      <KPICard
        label="Rythme de dépense"
        value={`${formatCurrency(a.pace.perDay)} / jour`}
        icon={<Gauge size={20} />}
        hint={
          a.pace.recommended !== null
            ? `Budget recommandé : ${formatCurrency(a.pace.recommended)} / jour`
            : `Moyenne sur les ${a.daysCounted} jours de la période`
        }
        status={a.pace.zone ? ZONES[a.pace.zone] : undefined}
      />
      <KPICard
        label="Taux d’épargne"
        value={a.savings.rate === null ? '—' : `${Math.round(a.savings.rate)} %`}
        icon={<PiggyBank size={20} />}
        hint={
          a.savings.rate === null
            ? 'Aucun revenu sur cette période'
            : `${formatCurrency(a.savings.net)} versés nets vers l’épargne`
        }
      />
      <KPICard
        label="Dépense moyenne par période"
        value={a.average.perPeriod === null ? '—' : formatCurrency(a.average.perPeriod)}
        icon={<Activity size={20} />}
        hint={
          a.average.perPeriod === null
            ? 'Disponible après votre première période terminée'
            : `Sur ${a.average.periods} période${a.average.periods > 1 ? 's' : ''} terminée${a.average.periods > 1 ? 's' : ''}`
        }
      />
      <KPICard
        label="Plafonds respectés"
        value={a.caps.length === 0 ? '—' : `${a.caps.length - capsOver} sur ${a.caps.length}`}
        icon={<Target size={20} />}
        hint={a.caps.length === 0 ? 'Aucune catégorie plafonnée' : undefined}
        status={
          a.caps.length === 0
            ? undefined
            : capsOver === 0
              ? { label: 'Tous les plafonds tiennent', tone: 'success', icon: <CheckCircle2 size={14} /> }
              : { label: `${capsOver} dépassé${capsOver > 1 ? 's' : ''}`, tone: 'danger', icon: <AlertTriangle size={14} /> }
        }
      />
    </div>
  );
};
