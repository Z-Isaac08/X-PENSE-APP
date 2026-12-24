import {
  Bell,
  CalendarRange,
  Check,
  Coins,
  Download,
  FileSpreadsheet,
  ShieldAlert,
  Trash2,
  UserX,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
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
import { amountInputMode, cleanAmountInput, formatAmountInput, formatCurrency } from '../utils';
import { formatPeriodLabel, getCurrentPeriod } from '../utils/period';
import { calculateLivingAllowance } from '../utils/livingAllowanceCalculator';
import { useBudgetStore } from '../stores/budgetStore';
import { useCurrencyStore } from '../stores/currencyStore';
import { useExpenseStore } from '../stores/expenseStore';
import { useFixedChargeStore } from '../stores/fixedChargeStore';
import { useIncomeStore } from '../stores/incomeStore';
import { useTransferStore } from '../stores/transferStore';
import { usePreferencesStore } from '../stores/preferencesStore';

const SettingsPage = () => {
  const { currency } = useCurrencyStore();
  const {
    fiscalMonthStart,
    notificationsEnabled,
    setNotificationsEnabled,
    initialBalance,
    ledgerStartDate,
  } = usePreferencesStore();

  const { budgets } = useBudgetStore();
  const { expenses } = useExpenseStore();
  const { incomes } = useIncomeStore();
  const { transfers } = useTransferStore();
  const { fixedCharges } = useFixedChargeStore();
  const navigate = useNavigate();

  // Période et solde de départ : brouillon local, rien n'est enregistré sans confirmation
  const [periodDraft, setPeriodDraft] = useState(fiscalMonthStart || 1);
  const [balanceDraft, setBalanceDraft] = useState(() => formatAmountInput(String(initialBalance || 0)));
  useEffect(() => setPeriodDraft(fiscalMonthStart || 1), [fiscalMonthStart]);
  useEffect(() => {
    setBalanceDraft(formatAmountInput(String(initialBalance || 0)));
  }, [initialBalance]);

  const balanceValue = cleanAmountInput(balanceDraft);
  const periodChanged = periodDraft !== (fiscalMonthStart || 1);
  const balanceChanged = balanceValue !== (initialBalance || 0);
  const calcDirty = periodChanged || balanceChanged;

  const livingAllowanceWith = (start: number, balance: number) =>
    calculateLivingAllowance(
      balance,
      getCurrentPeriod(start),
      incomes,
      expenses,
      transfers,
      fixedCharges,
      budgets,
      ledgerStartDate
    ).livingAllowance;

  // Confirmations des réglages qui changent le calcul ou l'affichage des montants
  const [pending, setPending] = useState<
    { kind: 'calc' } | { kind: 'currency'; to: 'FCFA' | 'EUR' } | null
  >(null);
  const [saving, setSaving] = useState(false);

  const resetCalcDrafts = () => {
    setPeriodDraft(fiscalMonthStart || 1);
    setBalanceDraft(formatAmountInput(String(initialBalance || 0)));
  };

  const confirmPending = async () => {
    if (!pending) return;
    setSaving(true);
    try {
      if (pending.kind === 'calc') {
        await saveProfilePreferences({
          ...(periodChanged ? { fiscalMonthStart: periodDraft } : {}),
          ...(balanceChanged ? { initialBalance: balanceValue } : {}),
        });
        toast.success('Réglages enregistrés');
      } else {
        await saveProfilePreferences({ currency: pending.to });
        toast.success(pending.to === 'EUR' ? 'Devise : euro (€)' : 'Devise : franc CFA (FCFA)');
      }
      setPending(null);
    } catch {
      toast.error('Réglage non enregistré. Réessayez.');
    } finally {
      setSaving(false);
    }
  };

  // Confirmation des actions irréversibles (§9.1)
  // Un mot par action, à taper exactement (majuscules, sans espace) : on tape ce qu'on fait
  const CONFIRM_WORD = { reset: 'REINITIALISER', delete: 'SUPPRIMER' } as const;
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
    !!dangerAction &&
    confirmText === CONFIRM_WORD[dangerAction] &&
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
                aria-pressed={currency === 'FCFA'}
                onClick={() => currency !== 'FCFA' && setPending({ kind: 'currency', to: 'FCFA' })}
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
                aria-pressed={currency === 'EUR'}
                onClick={() => currency !== 'EUR' && setPending({ kind: 'currency', to: 'EUR' })}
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

          {/* Carte Période et solde de départ : les deux réglages qui pilotent le calcul */}
          <GlassCard glow="none" className="p-6 sm:p-7">
            <div className="flex items-center gap-3">
              <div aria-hidden="true" className="w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center text-primary-text">
                <CalendarRange size={20} />
              </div>
              <div>
                <h2 className="text-lg font-bold">Période et solde de départ</h2>
                <p className="text-xs text-muted-foreground">
                  Les deux réglages qui servent au calcul de votre Reste à Vivre.{' '}
                  <Link to="/h/guide#periode" className="font-semibold text-primary-text underline underline-offset-2 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded">
                    En savoir plus
                  </Link>
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="settings-period-start" className="block text-sm font-medium text-foreground">
                  Jour de début de la période
                </label>
                <select
                  id="settings-period-start"
                  value={periodDraft}
                  aria-describedby="settings-period-start-aide"
                  onChange={e => setPeriodDraft(Number(e.target.value))}
                  className="w-full h-11 rounded-xl border border-input bg-card/80 px-3.5 text-base sm:text-sm text-foreground cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {Array.from({ length: 28 }, (_, i) => i + 1).map(day => (
                    <option key={day} value={day}>
                      {day === 1 ? 'Le 1er du mois' : `Le ${day} du mois`}
                    </option>
                  ))}
                </select>
                <p id="settings-period-start-aide" className="text-xs text-muted-foreground leading-relaxed">
                  {periodChanged ? 'Nouvelle période' : 'Période actuelle'} :{' '}
                  {formatPeriodLabel(getCurrentPeriod(periodDraft))}. Votre Reste à Vivre ne repart
                  pas à zéro.
                </p>
              </div>

              <div className="space-y-2">
                <label htmlFor="settings-initial-balance" className="block text-sm font-medium text-foreground">
                  Solde de départ
                </label>
                <div className="relative">
                  <Input
                    inputMode={amountInputMode()}
                    id="settings-initial-balance"
                    autoComplete="off"
                    aria-describedby="settings-initial-balance-aide"
                    value={balanceDraft}
                    onChange={e => setBalanceDraft(formatAmountInput(e.target.value))}
                    className="pr-16 tabular-nums"
                  />
                  <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-muted-foreground">
                    {currency === 'EUR' ? '€' : 'FCFA'}
                  </span>
                </div>
                <p id="settings-initial-balance-aide" className="text-xs text-muted-foreground leading-relaxed">
                  L’argent dont vous disposiez le jour de votre inscription. À corriger seulement en
                  cas d’erreur : pour une rentrée ou une sortie d’argent, ajoutez plutôt un revenu ou
                  une dépense, qui restera dans votre historique.
                </p>
              </div>
            </div>

            {calcDirty && (
              <div
                role="status"
                className="mt-6 flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <p className="text-sm text-muted-foreground">Modifications non enregistrées</p>
                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <Button variant="outline" className="h-11" onClick={resetCalcDrafts}>
                    Annuler
                  </Button>
                  <Button className="h-11" onClick={() => setPending({ kind: 'calc' })}>
                    Enregistrer
                  </Button>
                </div>
              </div>
            )}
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
                type="button"
                role="switch"
                aria-checked={notificationsEnabled}
                onClick={handleNotificationToggle}
                aria-label="Notifications système"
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

      <Dialog open={pending !== null} onOpenChange={open => !open && !saving && setPending(null)}>
        <DialogContent className="sm:max-w-md">
          {pending?.kind === 'calc' && (() => {
            const before = livingAllowanceWith(fiscalMonthStart || 1, initialBalance || 0);
            const after = livingAllowanceWith(periodDraft, balanceValue);
            const delta = after - before;
            return (
              <>
                <DialogHeader>
                  <DialogTitle>Enregistrer ces changements ?</DialogTitle>
                  <DialogDescription>Vérifiez l’effet sur votre Reste à Vivre avant de confirmer.</DialogDescription>
                </DialogHeader>
                <dl className="divide-y divide-border rounded-xl border border-border text-sm">
                  {periodChanged && (
                    <div className="px-4 py-3">
                      <dt className="text-muted-foreground">Période en cours</dt>
                      <dd className="mt-0.5 text-foreground">
                        {formatPeriodLabel(getCurrentPeriod(fiscalMonthStart || 1))} →{' '}
                        <span className="font-semibold">{formatPeriodLabel(getCurrentPeriod(periodDraft))}</span>
                      </dd>
                    </div>
                  )}
                  {balanceChanged && (
                    <div className="px-4 py-3">
                      <dt className="text-muted-foreground">Solde de départ</dt>
                      <dd className="mt-0.5 tabular-nums text-foreground">
                        {formatCurrency(initialBalance || 0)} →{' '}
                        <span className="font-semibold">{formatCurrency(balanceValue)}</span>
                      </dd>
                    </div>
                  )}
                  <div className="px-4 py-3">
                    <dt className="text-muted-foreground">Reste à Vivre</dt>
                    <dd className="mt-0.5 tabular-nums text-foreground">
                      {formatCurrency(before)} → <span className="font-semibold">{formatCurrency(after)}</span>
                      {delta !== 0 && (
                        <span className={delta > 0 ? 'ml-2 text-success' : 'ml-2 text-danger'}>
                          ({delta > 0 ? '+' : '−'}
                          {formatCurrency(Math.abs(delta))})
                        </span>
                      )}
                    </dd>
                  </div>
                </dl>
              </>
            );
          })()}

          {pending?.kind === 'currency' && (
            <DialogHeader>
              <DialogTitle>
                Passer {pending.to === 'EUR' ? 'en euros (€)' : 'en francs CFA (FCFA)'} ?
              </DialogTitle>
              <DialogDescription>
                Les montants ne sont pas convertis : ils gardent le même nombre et changent seulement
                d’unité. Votre solde de départ de {formatCurrency(initialBalance || 0)} deviendra{' '}
                {(initialBalance || 0).toLocaleString('fr-FR').replace(/[\u00a0\u202f]/g, ' ')}{' '}
                {pending.to === 'EUR' ? '€' : 'FCFA'}
                {pending.to === 'FCFA' ? ', et les centimes seront arrondis' : ''}. Ne changez de devise
                que si vous vous êtes trompé à l’inscription.
              </DialogDescription>
            </DialogHeader>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)} disabled={saving}>
              Annuler
            </Button>
            <Button onClick={confirmPending} isLoading={saving}>
              {pending?.kind === 'currency' ? 'Changer de devise' : 'Confirmer'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
                Tapez <strong>{dangerAction ? CONFIRM_WORD[dangerAction] : ''}</strong> pour confirmer
              </label>
              <Input
                id="danger-confirm"
                value={confirmText}
                onChange={e => setConfirmText(e.target.value)}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-describedby="danger-confirm-aide"
              />
              <p id="danger-confirm-aide" className="text-xs text-muted-foreground">
                En majuscules, sans espace avant ni après.
              </p>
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
