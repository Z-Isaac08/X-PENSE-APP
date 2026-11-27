import { usePreferencesStore } from '../../stores/preferencesStore';
import { todayInputValue } from '../../utils/period';

/**
 * Vrai si la date saisie (AAAA-MM-JJ ou AAAA-MM-JJTHH:mm, heure locale) précède le début du suivi.
 * Comparaison sur le jour local, comme isInLedger.
 */
export const useIsBeforeLedger = (value: string) => {
  const { ledgerStartDate } = usePreferencesStore();
  if (!ledgerStartDate || !value) return false;
  return value.slice(0, 10) < todayInputValue(new Date(ledgerStartDate));
};

/** Explique pourquoi une opération datée d'avant l'inscription ne change pas le Reste à Vivre. */
export const BeforeLedgerNote = ({ kind }: { kind: 'expense' | 'income' }) => (
  <p role="status" className="rounded-xl border border-border bg-muted px-4 py-3 text-sm text-foreground leading-relaxed">
    Cette date est antérieure au début de votre suivi. {kind === 'expense' ? 'La dépense' : 'Le revenu'} sera
    enregistré{kind === 'expense' ? 'e' : ''} dans l’historique, mais ne changera pas votre Reste à Vivre : votre
    solde de départ en tient déjà compte.
  </p>
);
