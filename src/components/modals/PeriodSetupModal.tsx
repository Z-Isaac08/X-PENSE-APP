import { ChevronDown, Info } from 'lucide-react';
import React, { useState } from 'react';
import { usePreferencesStore } from '../../stores/preferencesStore';
import { useUserStore } from '../../stores/userStore';
import { getCurrentPeriod } from '../../utils/period';
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui';

interface PeriodSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PeriodSetupModal: React.FC<PeriodSetupModalProps> = ({ isOpen, onClose }) => {
  const { user } = useUserStore();
  const { fiscalMonthStart, setFiscalMonthStart } = usePreferencesStore();

  const [startDay, setStartDay] = useState<number>(fiscalMonthStart || 1);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!startDay || startDay < 1 || startDay > 28) {
      setError('Veuillez choisir un jour valide entre 1 et 28');
      return;
    }

    try {
      setIsLoading(true);

      if (!user) {
        throw new Error('User not found');
      }

      setFiscalMonthStart(startDay);
      onClose();
    } catch (err) {
      console.error('Error updating period:', err);
      setError('Erreur lors de la mise à jour. Veuillez réessayer.');
    } finally {
      setIsLoading(false);
    }
  };

  const getPeriodExample = (day: number) => {
    const period = getCurrentPeriod(day);
    const startStr = period.start.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
    });
    const endStr = period.end.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'long',
    });

    return `Du ${startStr} au ${endStr} (inclus)`;
  };

  return (
    <Dialog open={isOpen} onOpenChange={open => !open && onClose()}>
      <DialogContent className="w-full max-w-md p-6 bg-white dark:bg-neutral-900 rounded-3xl shadow-xl border border-neutral-200 dark:border-white/10">
        <DialogHeader className="pb-2 border-b border-neutral-100 dark:border-neutral-800">
          <DialogTitle className="text-xl font-bold text-neutral-900 dark:text-white">
            Période Budgétaire
          </DialogTitle>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
            Définissez le jour où votre mois financier débute (ex: jour de paie ou de bourse).
          </p>
        </DialogHeader>

        {error && (
          <div className="my-3 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-600 dark:text-red-400 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          {/* Day Selection */}
          <div>
            <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-400 mb-2 ml-1">
              Jour de début de période
            </label>
            <div className="relative">
              <select
                value={startDay}
                onChange={e => setStartDay(Number(e.target.value))}
                className="w-full h-12 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-4 text-sm text-neutral-900 dark:text-white appearance-none focus:outline-none focus:ring-2 focus:ring-[#3170dd]/60 focus:border-transparent transition-all cursor-pointer font-bold"
              >
                {Array.from({ length: 28 }, (_, i) => i + 1).map(day => (
                  <option key={day} value={day} className="text-neutral-900 dark:text-white bg-white dark:bg-neutral-900">
                    {day === 1 ? '1er du mois' : `${day} du mois`}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-3.5 top-3.5 w-5 h-5 text-neutral-400 pointer-events-none" />
            </div>
          </div>

          {/* Example Period */}
          <div className="p-3.5 bg-blue-500/10 border border-blue-500/20 rounded-xl">
            <div className="flex gap-2.5">
              <Info className="w-4 h-4 text-[#3170dd] dark:text-blue-400 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-blue-900 dark:text-blue-300 mb-0.5">Exemple</p>
                <p className="text-xs text-blue-800 dark:text-blue-200">
                  Votre période ira :<br />
                  <strong className="text-sm">{getPeriodExample(startDay)}</strong>
                </p>
                <p className="text-[10px] text-blue-700/80 dark:text-blue-300/80 mt-1">
                  ✓ La date de fin est <strong>totalement incluse</strong> (jusqu'à 23h59).
                </p>
              </div>
            </div>
          </div>

          {/* Explanation */}
          <div className="p-3 bg-neutral-100 dark:bg-neutral-800/60 rounded-xl">
            <p className="text-[11px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
              <strong>Impact :</strong> Toutes vos statistiques de rythme et votre budget quotidien recommandé se recalculeront sur cette fenêtre glissante.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose} className="flex-1 rounded-xl">
              Annuler
            </Button>
            <Button type="submit" variant="default" disabled={isLoading} className="flex-1 rounded-xl font-bold">
              {isLoading ? 'Enregistrement...' : 'Valider'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};
