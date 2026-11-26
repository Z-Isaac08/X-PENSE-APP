import {
  Bell,
  Check,
  Coins,
  Download,
  FileSpreadsheet,
  Hash,
  ShieldAlert,
  Trash2,
  UserX,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'react-toastify';
import PageWrapper from '../components/layout/PageWrapper';
import SEO from '../components/SEO';
import { Button } from '../components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../components/ui/dialog';
import { GlassCard } from '../components/ui/glass-card';
import { Input } from '../components/ui/input';
import { AccountApiError, deleteAccount, resetAllData } from '../services/accountService';
import { saveProfilePreferences } from '../services/profileService';
import { useBudgetStore } from '../stores/budgetStore';
import { useCurrencyStore } from '../stores/currencyStore';
import { useExpenseStore } from '../stores/expenseStore';
import { useFixedChargeStore } from '../stores/fixedChargeStore';
import { useIncomeStore } from '../stores/incomeStore';
import { useTransferStore } from '../stores/transferStore';
import {
  usePreferencesStore,
  type DateFormatType,
  type NumberFormatType,
} from '../stores/preferencesStore';

const SettingsPage = () => {
  const { currency } = useCurrencyStore();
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

  const { budgets } = useBudgetStore();
  const { expenses } = useExpenseStore();
  const { incomes } = useIncomeStore();
  const { transfers } = useTransferStore();
  const { fixedCharges } = useFixedChargeStore();
  const navigate = useNavigate();

  // Confirmation des actions irréversibles (§9.1)
  const CONFIRM_WORD = 'SUPPRIMER';
  const [dangerAction, setDangerAction] = useState<'reset' | 'delete' | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [password, setPassword] = useState('');
  const [dangerError, setDangerError] = useState('');
  const [dangerLoading, setDangerLoading] = useState(false);

  const openDanger = (action: 'reset' | 'delete') => {
    setDangerAction(action);
    setConfirmText('');
    setPassword('');
    setDangerError('');
  };

  const handleConfirmDanger = async () => {
    if (!dangerAction) return;
    setDangerLoading(true);
    setDangerError('');
    try {
      if (dangerAction === 'reset') {
        await resetAllData();
        setDangerAction(null);
        toast.success('Toutes vos données ont été supprimées. Reprenons la configuration.');
        navigate('/h');
      } else {
        await deleteAccount(password);
        setDangerAction(null);
        toast.success('Votre compte a été supprimé.');
        navigate('/');
      }
    } catch (error) {
      setDangerError(
        error instanceof AccountApiError ? error.message : 'La suppression a échoué. Réessayez.'
      );
    } finally {
      setDangerLoading(false);
    }
  };

  const canConfirmDanger =
    confirmText.trim().toUpperCase() === CONFIRM_WORD &&
    (dangerAction !== 'delete' || password.length > 0);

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
      // Export complet (§9.3) : tout ce qui sert au calcul du Reste à Vivre
      const prefs = usePreferencesStore.getState();
      const data = {
        exportDate: new Date().toISOString(),
        currency,
        preferences: {
          initialBalance: prefs.initialBalance,
          fiscalMonthStart: prefs.fiscalMonthStart,
          ledgerStartDate: prefs.ledgerStartDate,
          profileType: prefs.profileType,
        },
        budgets,
        expenses,
        incomes,
        transfers,
        fixedCharges,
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
    } catch {
      toast.error("Erreur lors de l'exportation des données");
    }
  };

  // CSV des transactions (§9.3), lisible dans Excel / LibreOffice (séparateur « ; »)
  const handleExportCsv = () => {
    const budgetName = (id?: string) => budgets.find(b => b.id === id)?.name ?? '';
    const escape = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
    const rows: (string | number)[][] = [
      ['Date', 'Type', 'Libellé', 'Catégorie', 'Montant'],
      ...expenses.map(e => [e.date, 'Dépense', e.name, budgetName(e.budget), -e.amount]),
      ...incomes.map(i => [i.date, 'Revenu', i.source || i.name || '', '', i.amount]),
      ...transfers.map(t => [
        t.date,
        t.direction === 'pot_to_envelope' ? 'Versement épargne' : "Retrait d'épargne",
        t.description || '',
        budgetName(t.budgetId),
        t.direction === 'pot_to_envelope' ? -t.amount : t.direction === 'envelope_to_pot' ? t.amount : 0,
      ]),
    ];
    rows.sort((x, y) => (x[0] === 'Date' ? -1 : y[0] === 'Date' ? 1 : String(y[0]).localeCompare(String(x[0]))));

    try {
      // BOM pour que les accents s'affichent correctement dans Excel
      const csv = '\ufeff' + rows.map(row => row.map(escape).join(';')).join('\r\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `xpense_transactions_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Transactions exportées en CSV');
    } catch {
      toast.error("Erreur lors de l'exportation CSV");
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
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Préférences système
          </span>
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight mt-1 text-foreground">
            Paramètres
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Personnalisez l'affichage, la devise et gérez vos données en toute simplicité.
          </p>
        </div>

        <div className="space-y-6">
          {/* Carte Préférences (Devise) */}
          <GlassCard glow="blue" className="p-6 sm:p-7">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center text-primary-text">
                <Coins size={20} />
              </div>
              <div>
                <h2 className="text-lg font-bold">Devise de l'application</h2>
                <p className="text-xs text-muted-foreground">
                  Choisissez la devise utilisée pour l'affichage de vos budgets et transactions.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
              <button
                type="button"
                onClick={() => {
                  saveProfilePreferences({ currency: 'FCFA' })
                    .then(() => toast.success('Devise : franc CFA (FCFA)'))
                    .catch(() => toast.error('Devise non enregistrée. Réessayez.'));
                }}
                className={`flex items-center justify-between p-5 rounded-2xl border text-left transition-all duration-200 cursor-pointer ${
                  currency === 'FCFA'
                    ? 'border-primary bg-primary/10 dark:bg-primary/15 shadow-md shadow-primary/10 ring-1 ring-ring/40'
                    : 'border-border hover:border-neutral-300 dark:hover:border-white/20 bg-white/40 dark:bg-white/[0.02]'
                }`}
              >
                <div className="flex flex-col items-start">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-base text-foreground">
                      Franc CFA (FCFA)
                    </span>
                    {currency === 'FCFA' && (
                      <span className="p-0.5 rounded-full bg-primary text-white">
                        <Check size={12} />
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground mt-0.5">
                    Afrique de l'Ouest / Centrale
                  </span>
                </div>
                <span
                  className={`text-2xl font-black ${currency === 'FCFA' ? 'text-primary-text' : 'text-muted-foreground'}`}
                >
                  FCFA
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  saveProfilePreferences({ currency: 'EUR' })
                    .then(() => toast.success('Devise : euro (€)'))
                    .catch(() => toast.error('Devise non enregistrée. Réessayez.'));
                }}
                className={`flex items-center justify-between p-5 rounded-2xl border text-left transition-all duration-200 cursor-pointer ${
                  currency === 'EUR'
                    ? 'border-primary bg-primary/10 dark:bg-primary/15 shadow-md shadow-primary/10 ring-1 ring-ring/40'
                    : 'border-border hover:border-neutral-300 dark:hover:border-white/20 bg-white/40 dark:bg-white/[0.02]'
                }`}
              >
                <div className="flex flex-col items-start">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-base text-foreground">
                      Euro (€)
                    </span>
                    {currency === 'EUR' && (
                      <span className="p-0.5 rounded-full bg-primary text-white">
                        <Check size={12} />
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground mt-0.5">Union Européenne</span>
                </div>
                <span
                  className={`text-3xl font-black ${currency === 'EUR' ? 'text-primary-text' : 'text-muted-foreground'}`}
                >
                  €
                </span>
              </button>
            </div>
          </GlassCard>

          {/* Carte Format et Affichage */}
          <GlassCard glow="none" className="p-6 sm:p-7">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center text-primary-text">
                <Hash size={20} />
              </div>
              <div>
                <h2 className="text-lg font-bold">Format et affichage</h2>
                <p className="text-xs text-muted-foreground">
                  Personnalisez l'affichage des nombres et des dates selon vos habitudes.
                </p>
              </div>
            </div>

            <div className="space-y-4 max-w-xl mt-6">
              <div className="space-y-1.5">
                <label htmlFor="settingspage-format-des-nombres" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Format des Nombres
                </label>
                <select
                  id="settingspage-format-des-nombres"
                  value={numberFormat}
                  onChange={e => setNumberFormat(e.target.value as NumberFormatType)}
                  className="w-full h-11 rounded-xl border border-input bg-white/60 dark:bg-neutral-800/60 px-3.5 text-sm focus:border-primary focus:ring-2 focus:ring-ring/20 outline-none transition-all dark:text-neutral-100 cursor-pointer"
                >
                  <option value="space">Avec Espace (1 000,00)</option>
                  <option value="comma">Avec Virgule (1,000.00)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="settingspage-format-des-dates" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Format des Dates
                </label>
                <select
                  id="settingspage-format-des-dates"
                  value={dateFormat}
                  onChange={e => setDateFormat(e.target.value as DateFormatType)}
                  className="w-full h-11 rounded-xl border border-input bg-white/60 dark:bg-neutral-800/60 px-3.5 text-sm focus:border-primary focus:ring-2 focus:ring-ring/20 outline-none transition-all dark:text-neutral-100 cursor-pointer"
                >
                  <option value="DD/MM/YYYY">Jour/Mois/Année (JJ/MM/AAAA)</option>
                  <option value="MM/DD/YYYY">Mois/Jour/Année (MM/JJ/AAAA)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="settingspage-debut-du-mois-financier" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Jour de début de la période
                </label>
                <Input
                  id="settingspage-debut-du-mois-financier"
                  type="number"
                  min={1}
                  max={28}
                  value={fiscalMonthStart}
                  onChange={e => setFiscalMonthStart(Number(e.target.value))}
                  onBlur={e => {
                    const day = Math.min(28, Math.max(1, Math.round(Number(e.target.value)) || 1));
                    saveProfilePreferences({ fiscalMonthStart: day }).catch(() =>
                      toast.error('Jour de début non enregistré. Réessayez.')
                    );
                  }}
                  className="h-11"
                />
                <p className="text-[11px] text-muted-foreground mt-1">
                  Entre 1 et 28. Il sert à calculer votre budget par jour ; votre Reste à Vivre ne
                  repart pas à zéro.
                </p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="settingspage-solde-de-depart-du" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Solde de départ
                </label>
                <Input
                  id="settingspage-solde-de-depart-du"
                  type="number"
                  value={initialBalance}
                  onChange={e => setInitialBalance(parseFloat(e.target.value) || 0)}
                  onBlur={e =>
                    saveProfilePreferences({ initialBalance: parseFloat(e.target.value) || 0 }).catch(() =>
                      toast.error('Solde de départ non enregistré. Réessayez.')
                    )
                  }
                  className="h-11 font-bold"
                />
                <p className="text-[11px] text-muted-foreground mt-1">
                  L'argent dont vous disposiez le jour de votre inscription. Le corriger change votre
                  Reste à Vivre du même écart.
                </p>
              </div>
            </div>
          </GlassCard>

          {/* Carte Notifications et Alertes */}
          <GlassCard glow="none" className="p-6 sm:p-7">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-success/10 rounded-2xl flex items-center justify-center text-success">
                  <Bell size={20} />
                </div>
                <div>
                  <h2 className="text-lg font-bold">Notifications système</h2>
                  <p className="text-xs text-muted-foreground">
                    Recevez des alertes locales pour vos plafonds et échéances budgétaires.
                  </p>
                </div>
              </div>

              <button
                onClick={handleNotificationToggle}
                aria-label="Activer ou désactiver les notifications"
                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 cursor-pointer ${
                  notificationsEnabled ? 'bg-primary' : 'bg-neutral-300 dark:bg-neutral-700'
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
          <GlassCard glow="rose" className="p-6 sm:p-7 border-danger/20">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-danger/10 rounded-2xl flex items-center justify-center text-danger">
                <ShieldAlert size={20} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-danger">
                  Gestion des données & Sauvegarde
                </h2>
                <p className="text-xs text-muted-foreground">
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
                variant="outline"
                onClick={handleExportCsv}
                className="gap-2 font-semibold text-xs h-11"
              >
                <FileSpreadsheet size={16} />
                Exporter mes transactions (CSV)
              </Button>

              <Button
                variant="destructive"
                onClick={() => openDanger('reset')}
                className="gap-2 font-semibold text-xs h-11"
              >
                <Trash2 size={16} />
                Réinitialiser toutes mes données
              </Button>

              <Button
                variant="destructive"
                onClick={() => openDanger('delete')}
                className="gap-2 font-semibold text-xs h-11"
              >
                <UserX size={16} />
                Supprimer mon compte
              </Button>
            </div>
          </GlassCard>
        </div>
      </div>

      <Dialog open={dangerAction !== null} onOpenChange={open => !open && setDangerAction(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dangerAction === 'delete' ? 'Supprimer mon compte' : 'Réinitialiser toutes mes données'}
            </DialogTitle>
            <DialogDescription>
              {dangerAction === 'delete'
                ? 'Votre compte et toutes vos données (catégories, dépenses, revenus, épargne, charges fixes, notifications, conversations) seront supprimés définitivement.'
                : 'Catégories, dépenses, revenus, épargne, charges fixes, notifications et conversations seront supprimés définitivement. Votre compte reste actif et la configuration initiale sera relancée.'}{' '}
              Pensez à exporter vos données avant.
            </DialogDescription>
          </DialogHeader>

          <form
            className="space-y-4"
            onSubmit={e => {
              e.preventDefault();
              if (canConfirmDanger && !dangerLoading) handleConfirmDanger();
            }}
          >
            <div className="space-y-1.5">
              <label htmlFor="danger-confirm" className="block text-sm font-medium">
                Tapez {CONFIRM_WORD} pour confirmer
              </label>
              <Input
                id="danger-confirm"
                value={confirmText}
                onChange={e => setConfirmText(e.target.value)}
                autoComplete="off"
              />
            </div>

            {dangerAction === 'delete' && (
              <div className="space-y-1.5">
                <label htmlFor="danger-password" className="block text-sm font-medium">
                  Mot de passe
                </label>
                <Input
                  id="danger-password"
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
              </div>
            )}

            {dangerError && (
              <p role="alert" className="text-sm text-danger">
                {dangerError}
              </p>
            )}

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setDangerAction(null)}>
                Annuler
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={!canConfirmDanger}
                isLoading={dangerLoading}
              >
                {dangerAction === 'delete' ? 'Supprimer définitivement' : 'Tout supprimer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </PageWrapper>
  );
};

export default SettingsPage;
