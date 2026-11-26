import { Bell, Check, Coins, Download, Hash, ShieldAlert, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import PageWrapper from '../components/layout/PageWrapper';
import SEO from '../components/SEO';
import { Button } from '../components/ui/button';
import { GlassCard } from '../components/ui/glass-card';
import { Input } from '../components/ui/input';
import { useBudgetStore } from '../stores/budgetStore';
import { useCurrencyStore } from '../stores/currencyStore';
import { useExpenseStore } from '../stores/expenseStore';
import { useIncomeStore } from '../stores/incomeStore';
import {
  usePreferencesStore,
  type DateFormatType,
  type NumberFormatType,
} from '../stores/preferencesStore';
import { useUserStore } from '../stores/userStore';

const SettingsPage = () => {
  const { currency, setCurrency } = useCurrencyStore();
  const {
    numberFormat,
    setNumberFormat,
    dateFormat,
    setDateFormat,
    fiscalMonthStart,
    setFiscalMonthStart,
    notificationsEnabled,
    setNotificationsEnabled,
    initialBalance,
    setInitialBalance,
  } = usePreferencesStore();

  const { budgets, deleteAllBudgets } = useBudgetStore();
  const { expenses, deleteAllExpenses } = useExpenseStore();
  const { incomes, deleteAllIncomes } = useIncomeStore();
  const { user } = useUserStore();

  const handleNotificationToggle = async () => {
    if (!notificationsEnabled) {
      if (!('Notification' in window)) {
        toast.error('Ce navigateur ne supporte pas les notifications de bureau');
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        setNotificationsEnabled(true);
        toast.success('Notifications activées !');

        // Notification test
        new Notification('XPense App', {
          body: 'Les notifications sont bien configurées.',
          icon: '/pwa-192x192.png',
        });
      } else {
        toast.error('Permission refusée pour les notifications');
      }
    } else {
      setNotificationsEnabled(false);
      toast.info('Notifications désactivées');
    }
  };

  const handleExportData = () => {
    try {
      const data = {
        budgets,
        expenses,
        incomes,
        exportDate: new Date().toISOString(),
      };

      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `xpense_export_${new Date().toLocaleDateString('fr-FR').replace(/\//g, '-')}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success('Données exportées avec succès !');
    } catch (error) {
      toast.error("Erreur lors de l'exportation des données");
    }
  };

  const handleResetData = async () => {
    if (!user) {
      toast.error('Vous devez être connecté pour effectuer cette action');
      return;
    }

    const confirmation = window.confirm(
      'ATTENTION ! Vous êtes sur le point de supprimer DÉFINITIVEMENT tous vos budgets, dépenses et revenus. Cette action est irréversible. Voulez-vous vraiment continuer ?'
    );

    if (confirmation) {
      const secondConfirmation = window.prompt('Pour confirmer la suppression, tapez "SUPPRIMER"');
      if (secondConfirmation === 'SUPPRIMER') {
        try {
          await deleteAllExpenses(user.id);
          await deleteAllIncomes(user.id);
          await deleteAllBudgets(user.id);
          toast.success('Toutes les données ont été supprimées');
        } catch (error) {
          console.error('Erreur de suppression:', error);
          toast.error('Échec lors de la suppression des données');
        }
      } else {
        toast.info('Suppression annulée');
      }
    }
  };

  return (
    <PageWrapper>
      <SEO
        title="Paramètres - Xpense"
        description="Gérez les préférences de votre application Xpense."
      />

      <div className="max-w-4xl mx-auto space-y-8">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
            Préférences système
          </span>
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight mt-1 text-neutral-900 dark:text-neutral-100">
            Paramètres
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            Personnalisez l'affichage, la devise et gérez vos données en toute simplicité.
          </p>
        </div>

        <div className="space-y-6">
          {/* Carte Préférences (Devise) */}
          <GlassCard glow="blue" className="p-6 sm:p-7">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-[#3170dd]/10 rounded-2xl flex items-center justify-center text-[#3170dd]">
                <Coins size={20} />
              </div>
              <div>
                <h2 className="text-lg font-bold">Devise de l'application</h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Choisissez la devise utilisée pour l'affichage de vos budgets et transactions.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
              <button
                type="button"
                onClick={() => {
                  setCurrency('FCFA');
                  toast.success('Devise configurée en Franc CFA (FCFA) !');
                }}
                className={`flex items-center justify-between p-5 rounded-2xl border text-left transition-all duration-200 cursor-pointer ${
                  currency === 'FCFA'
                    ? 'border-[#3170dd] bg-[#3170dd]/10 dark:bg-[#3170dd]/15 shadow-md shadow-[#3170dd]/10 ring-1 ring-[#3170dd]/40'
                    : 'border-neutral-200/80 dark:border-white/10 hover:border-neutral-300 dark:hover:border-white/20 bg-white/40 dark:bg-white/[0.02]'
                }`}
              >
                <div className="flex flex-col items-start">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-base text-neutral-900 dark:text-neutral-100">
                      Franc CFA (FCFA)
                    </span>
                    {currency === 'FCFA' && (
                      <span className="p-0.5 rounded-full bg-[#3170dd] text-white">
                        <Check size={12} />
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-neutral-500 mt-0.5">
                    Afrique de l'Ouest / Centrale
                  </span>
                </div>
                <span
                  className={`text-2xl font-black ${currency === 'FCFA' ? 'text-[#3170dd]' : 'text-neutral-400'}`}
                >
                  FCFA
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCurrency('EUR');
                  toast.success('Devise configurée en Euro (€) !');
                }}
                className={`flex items-center justify-between p-5 rounded-2xl border text-left transition-all duration-200 cursor-pointer ${
                  currency === 'EUR'
                    ? 'border-[#3170dd] bg-[#3170dd]/10 dark:bg-[#3170dd]/15 shadow-md shadow-[#3170dd]/10 ring-1 ring-[#3170dd]/40'
                    : 'border-neutral-200/80 dark:border-white/10 hover:border-neutral-300 dark:hover:border-white/20 bg-white/40 dark:bg-white/[0.02]'
                }`}
              >
                <div className="flex flex-col items-start">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-base text-neutral-900 dark:text-neutral-100">
                      Euro (€)
                    </span>
                    {currency === 'EUR' && (
                      <span className="p-0.5 rounded-full bg-[#3170dd] text-white">
                        <Check size={12} />
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-neutral-500 mt-0.5">Union Européenne</span>
                </div>
                <span
                  className={`text-3xl font-black ${currency === 'EUR' ? 'text-[#3170dd]' : 'text-neutral-400'}`}
                >
                  €
                </span>
              </button>
            </div>
          </GlassCard>

          {/* Carte Format et Affichage */}
          <GlassCard glow="none" className="p-6 sm:p-7">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-[#3170dd]/10 rounded-2xl flex items-center justify-center text-[#3170dd]">
                <Hash size={20} />
              </div>
              <div>
                <h2 className="text-lg font-bold">Format et affichage</h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Personnalisez l'affichage des nombres et des dates selon vos habitudes.
                </p>
              </div>
            </div>

            <div className="space-y-4 max-w-xl mt-6">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Format des Nombres
                </label>
                <select
                  value={numberFormat}
                  onChange={e => setNumberFormat(e.target.value as NumberFormatType)}
                  className="w-full h-11 rounded-xl border border-neutral-200/80 dark:border-white/10 bg-white/60 dark:bg-neutral-800/60 px-3.5 text-sm focus:border-[#3170dd] focus:ring-2 focus:ring-[#3170dd]/20 outline-none transition-all dark:text-neutral-100 cursor-pointer"
                >
                  <option value="space">Avec Espace (1 000,00)</option>
                  <option value="comma">Avec Virgule (1,000.00)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Format des Dates
                </label>
                <select
                  value={dateFormat}
                  onChange={e => setDateFormat(e.target.value as DateFormatType)}
                  className="w-full h-11 rounded-xl border border-neutral-200/80 dark:border-white/10 bg-white/60 dark:bg-neutral-800/60 px-3.5 text-sm focus:border-[#3170dd] focus:ring-2 focus:ring-[#3170dd]/20 outline-none transition-all dark:text-neutral-100 cursor-pointer"
                >
                  <option value="DD/MM/YYYY">Jour/Mois/Année (JJ/MM/AAAA)</option>
                  <option value="MM/DD/YYYY">Mois/Jour/Année (MM/JJ/AAAA)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Début du mois financier
                </label>
                <Input
                  type="number"
                  min={1}
                  max={28}
                  value={fiscalMonthStart}
                  onChange={e => setFiscalMonthStart(Number(e.target.value))}
                  className="h-11"
                />
                <p className="text-[11px] text-neutral-500 mt-1">
                  Le jour du mois où vos calculs de budget et de Reste à Vivre se réinitialisent.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Solde de départ du Reste à Vivre (Grand Livre V2)
                </label>
                <Input
                  type="number"
                  value={initialBalance}
                  onChange={e => setInitialBalance(parseFloat(e.target.value) || 0)}
                  className="h-11 font-bold"
                />
                <p className="text-[11px] text-neutral-500 mt-1">
                  Point d'ancrage de votre grand livre continu. Les revenus et dépenses s'imputent
                  sur cette base.
                </p>
              </div>
            </div>
          </GlassCard>

          {/* Carte Notifications et Alertes */}
          <GlassCard glow="none" className="p-6 sm:p-7">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-emerald-500/10 rounded-2xl flex items-center justify-center text-emerald-500">
                  <Bell size={20} />
                </div>
                <div>
                  <h2 className="text-lg font-bold">Notifications système</h2>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Recevez des alertes locales pour vos plafonds et échéances budgétaires.
                  </p>
                </div>
              </div>

              <button
                onClick={handleNotificationToggle}
                aria-label="Activer ou désactiver les notifications"
                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#3170dd]/40 cursor-pointer ${
                  notificationsEnabled ? 'bg-[#3170dd]' : 'bg-neutral-300 dark:bg-neutral-700'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform shadow-md ${
                    notificationsEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </GlassCard>

          {/* Carte Gestion des données (Danger zone) */}
          <GlassCard glow="rose" className="p-6 sm:p-7 border-rose-500/20">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-rose-500/10 rounded-2xl flex items-center justify-center text-rose-500">
                <ShieldAlert size={20} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-rose-600 dark:text-rose-400">
                  Gestion des données & Sauvegarde
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Exportez l'intégralité de vos enregistrements ou réinitialisez votre compte.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6">
              <Button
                variant="outline"
                onClick={handleExportData}
                className="gap-2 font-semibold text-xs h-11"
              >
                <Download size={16} />
                Exporter mes données (JSON)
              </Button>

              <Button
                variant="destructive"
                onClick={handleResetData}
                className="gap-2 font-semibold text-xs h-11"
              >
                <Trash2 size={16} />
                Réinitialiser toutes mes données
              </Button>
            </div>
          </GlassCard>
        </div>
      </div>
    </PageWrapper>
  );
};

export default SettingsPage;
