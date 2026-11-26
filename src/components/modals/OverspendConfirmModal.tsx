import { AlertTriangle, ArrowRight, ShieldAlert } from 'lucide-react';
import React from 'react';
import { formatCurrency } from '../../utils';
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui';

interface OverspendConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  budgetName: string;
  availableInEnvelope: number;
  expenseAmount: number;
  missingAmount: number;
  currentLivingAllowance: number;
  daysRemainingInPeriod: number;
  isSubmitting?: boolean;
}

export const OverspendConfirmModal: React.FC<OverspendConfirmModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  budgetName,
  availableInEnvelope,
  expenseAmount,
  missingAmount,
  currentLivingAllowance,
  daysRemainingInPeriod,
  isSubmitting = false,
}) => {
  const newLivingAllowance = Math.max(0, currentLivingAllowance - missingAmount);
  const currentDaily = daysRemainingInPeriod > 0 ? currentLivingAllowance / daysRemainingInPeriod : 0;
  const newDaily = daysRemainingInPeriod > 0 ? newLivingAllowance / daysRemainingInPeriod : 0;

  return (
    <Dialog open={isOpen} onOpenChange={open => !open && onClose()}>
      <DialogContent className="w-full max-w-md p-6 bg-white dark:bg-neutral-900 rounded-3xl shadow-xl border border-neutral-200 dark:border-white/10">
        {/* Header structuré */}
        <DialogHeader className="pb-4 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-500 block">
                Plafond atteint
              </span>
              <DialogTitle className="text-xl font-bold text-neutral-900 dark:text-white">
                Dépassement de catégorie
              </DialogTitle>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* Décomposition claire sous forme de mini-reçu sans gros bloc jaune */}
          <div className="rounded-2xl border border-neutral-200/80 dark:border-white/10 bg-neutral-50/70 dark:bg-neutral-950/40 divide-y divide-neutral-200/60 dark:divide-white/5 text-xs">
            <div className="flex justify-between items-center p-3">
              <span className="text-neutral-500 dark:text-neutral-400">Disponible dans « {budgetName} »</span>
              <span className="font-semibold text-neutral-900 dark:text-white">{formatCurrency(availableInEnvelope)}</span>
            </div>
            <div className="flex justify-between items-center p-3">
              <span className="text-neutral-500 dark:text-neutral-400">Montant de la dépense</span>
              <span className="font-semibold text-rose-600 dark:text-rose-400">{formatCurrency(expenseAmount)}</span>
            </div>
            <div className="flex justify-between items-center p-3 bg-amber-500/5 dark:bg-amber-500/10 font-bold rounded-b-2xl">
              <span className="text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                Surplus puisé dans le Pot
              </span>
              <span className="text-amber-700 dark:text-amber-300 text-sm">+{formatCurrency(missingAmount)}</span>
            </div>
          </div>

          {/* Visualiseur d'impact Reste à Vivre & Rythme */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col items-center gap-1 p-3 rounded-xl bg-neutral-100/70 dark:bg-white/[0.03] border border-neutral-200/80 dark:border-white/10 text-center">
              <span className="text-[10px] uppercase font-semibold text-neutral-400">
                Reste à Vivre
              </span>
              <div className="flex items-center gap-1 text-xs font-bold text-neutral-800 dark:text-neutral-200">
                <span>{formatCurrency(currentLivingAllowance)}</span>
                <ArrowRight className="w-3 h-3 text-neutral-400 shrink-0" />
                <span className="text-amber-600 dark:text-amber-400">
                  {formatCurrency(newLivingAllowance)}
                </span>
              </div>
            </div>

            <div className="flex flex-col items-center gap-1 p-3 rounded-xl bg-neutral-100/70 dark:bg-white/[0.03] border border-neutral-200/80 dark:border-white/10 text-center">
              <span className="text-[10px] uppercase font-semibold text-neutral-400">
                Rythme / jour
              </span>
              <div className="flex items-center gap-1 text-xs font-bold text-neutral-800 dark:text-neutral-200">
                <span>{formatCurrency(currentDaily)}</span>
                <ArrowRight className="w-3 h-3 text-neutral-400 shrink-0" />
                <span className="text-amber-600 dark:text-amber-400">
                  {formatCurrency(newDaily)}
                </span>
              </div>
            </div>
          </div>

          {/* Explication pédagogique */}
          <div className="p-3.5 bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 rounded-xl text-neutral-600 dark:text-neutral-300 text-xs leading-relaxed space-y-1">
            <p className="font-semibold text-neutral-900 dark:text-neutral-100">
              Ce qui va se passer :
            </p>
            <p>
              Pour couvrir cet achat, un <strong>transfert automatique de {formatCurrency(missingAmount)}</strong> sera prélevé sur votre Reste à Vivre vers l'enveloppe « {budgetName} ». Votre nouveau rythme recommandé passera à <strong>{formatCurrency(newDaily)}/jour</strong>.
            </p>
          </div>

          {/* Boutons d'action */}
          <div className="flex gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 rounded-xl"
            >
              Annuler
            </Button>
            <Button
              type="button"
              variant="outline-warning"
              onClick={onConfirm}
              disabled={isSubmitting}
              className="flex-1 rounded-xl font-bold"
            >
              {isSubmitting ? 'Transfert...' : 'Valider le dépassement'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
