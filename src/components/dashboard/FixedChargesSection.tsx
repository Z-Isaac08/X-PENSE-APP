import { Link } from 'react-router';
import { CalendarClock, Check, Pencil, Plus, Trash2 } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  isFixedChargeActive,
  isFixedChargePaidForPeriod,
  useFixedChargeStore,
  type FixedChargeInterface,
} from '../../stores/fixedChargeStore';
import { usePreferencesStore } from '../../stores/preferencesStore';
import { cn } from '../../lib/utils';
import { useUserStore } from '../../stores/userStore';
import { cleanAmountInput, formatAmountInput, formatCurrency, amountInputMode } from '../../utils';
import {
  calculateLivingAllowance,
  getNextFixedChargeDueDate,
  getPassedDueDate,
} from '../../utils/livingAllowanceCalculator';
import { useBudgetStore } from '../../stores/budgetStore';
import { useExpenseStore } from '../../stores/expenseStore';
import { useIncomeStore } from '../../stores/incomeStore';
import { useTransferStore } from '../../stores/transferStore';
import { getCurrentPeriod, getPeriodForDate, getPeriodKey } from '../../utils/period';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  GlassCard,
  Input,
} from '../ui';

/**
 * Charges fixes au Dashboard, séparées des catégories (§4.2).
 * Supprimer ou changer le montant ne réécrit jamais le passé (voir endFixedCharge).
 */

type FormState = { name: string; amount: string; dueDay: number };

/** Réponse à « l'échéance de cette période est déjà passée : où en est ce paiement ? » */
type PastDueChoice = 'recorded' | 'paid' | 'unpaid';
const EMPTY_FORM: FormState = { name: '', amount: '', dueDay: 5 };

/** Libellé du jour d'échéance : au-delà du 28, certains mois sont plus courts. */
const dueDayLabel = (day: number) =>
  day === 1 ? 'Le 1er du mois' : day > 28 ? `Le ${day} (ou le dernier jour du mois)` : `Le ${day} du mois`;

// « 1er décembre », « 3 décembre »
const formatDay = (date: Date) =>
  `${date.getDate() === 1 ? '1er' : date.getDate()} ${date.toLocaleDateString('fr-FR', { month: 'long' })}`;

export const FixedChargesSection: React.FC = () => {
  const { user } = useUserStore();
  const { fiscalMonthStart, ledgerStartDate, initialBalance } = usePreferencesStore();
  const { incomes } = useIncomeStore();
  const { expenses } = useExpenseStore();
  const { transfers } = useTransferStore();
  const { budgets } = useBudgetStore();
  const { fixedCharges, addFixedCharge, updateFixedCharge, replaceFixedCharge, endFixedCharge, togglePaidStatus } =
    useFixedChargeStore();

  const [editing, setEditing] = useState<FixedChargeInterface | 'new' | null>(null);
  const [deleting, setDeleting] = useState<FixedChargeInterface | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [pastDueChoice, setPastDueChoice] = useState<PastDueChoice | null>(null);
  const [pastDueError, setPastDueError] = useState(false);

  const startDay = fiscalMonthStart || 1;
  const period = useMemo(() => getCurrentPeriod(startDay), [startDay]);

  const rows = useMemo(
    () =>
      fixedCharges
        .filter(isFixedChargeActive)
        .map(charge => {
          // Échéance comptée dans la période en cours (jamais avant la création de la charge),
          // sinon la prochaine à venir
          const farAhead = new Date(period.end);
          farAhead.setMonth(farAhead.getMonth() + 2);
          const created = charge.createdAt ? new Date(charge.createdAt) : null;
          if (created) created.setHours(0, 0, 0, 0);
          const from = created && created > period.start ? created : period.start;
          const dueDate =
            getNextFixedChargeDueDate(charge.dueDay, from, period.end) ??
            getNextFixedChargeDueDate(charge.dueDay, new Date(), farAhead);
          const duePeriodKey = dueDate ? getPeriodKey(getPeriodForDate(startDay, dueDate)) : null;
          return {
            charge,
            dueDate,
            duePeriodKey,
            paid: duePeriodKey ? isFixedChargePaidForPeriod(charge, duePeriodKey) : false,
          };
        })
        .sort((a, b) => (a.dueDate?.getTime() ?? 0) - (b.dueDate?.getTime() ?? 0)),
    [fixedCharges, period, startDay]
  );

  const total = rows.reduce((sum, row) => sum + row.charge.amount, 0);

  const pastDue = editing === 'new' ? getPassedDueDate(form.dueDay, period, new Date(), ledgerStartDate) : null;
  const askPastDue = !!pastDue && !pastDue.beforeLedger;
  const draftAmount = formatCurrency(cleanAmountInput(form.amount));
  const nextDue = (() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const far = new Date(tomorrow);
    far.setMonth(far.getMonth() + 2);
    return getNextFixedChargeDueDate(form.dueDay, tomorrow, far);
  })();

  const openNew = () => {
    setForm(EMPTY_FORM);
    setPastDueChoice(null);
    setPastDueError(false);
    setEditing('new');
  };

  const openEdit = (charge: FixedChargeInterface) => {
    setForm({
      name: charge.name,
      amount: formatAmountInput(String(charge.amount)),
      dueDay: charge.dueDay,
    });
    setEditing(charge);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !editing) return;
    const amount = cleanAmountInput(form.amount);
    if (!form.name.trim() || amount <= 0) {
      toast.error('Indiquez un nom et un montant supérieur à 0.');
      return;
    }
    if (askPastDue && !pastDueChoice) {
      setPastDueError(true);
      document.getElementById('fc-past-due')?.focus();
      return;
    }

    setSaving(true);
    try {
      const data = { name: form.name.trim(), amount, dueDay: form.dueDay };
      if (editing === 'new') {
        // Échéance de cette période déjà passée : on ne la compte ni zéro, ni deux fois
        const deductThisPeriod = askPastDue && pastDueChoice !== 'recorded';
        await addFixedCharge(user.id, {
          ...data,
          paidPeriods: askPastDue && pastDueChoice === 'paid' ? [getPeriodKey(period)] : [],
          ...(deductThisPeriod ? { createdAt: period.start.toISOString() } : {}),
        });
        toast.success(deductThisPeriod ? `Charge fixe ajoutée, ${formatCurrency(amount)} déduits pour cette période` : 'Charge fixe ajoutée');
      } else if (editing.amount === amount && editing.dueDay === form.dueDay) {
        await updateFixedCharge(user.id, editing.id, { name: data.name });
        toast.success('Charge fixe renommée');
      } else {
        // Le passé garde l'ancien montant ; le nouveau s'applique à partir d'aujourd'hui
        await replaceFixedCharge(user.id, editing.id, data);
        toast.success('Charge fixe modifiée à partir d’aujourd’hui');
      }
      setEditing(null);
    } catch {
      toast.error('Enregistrement impossible. Réessayez.');
    } finally {
      setSaving(false);
    }
  };

  // Effet concret de l'arrêt, selon où en est l'échéance de cette période
  const stopImpact = useMemo(() => {
    if (!deleting) return null;
    const ravWith = (charges: FixedChargeInterface[]) =>
      calculateLivingAllowance(
        initialBalance || 0,
        period,
        incomes,
        expenses,
        transfers,
        charges,
        budgets,
        ledgerStartDate
      ).livingAllowance;
    const before = ravWith(fixedCharges);
    const after = ravWith(
      fixedCharges.map(c => (c.id === deleting.id ? { ...c, endedAt: new Date().toISOString() } : c))
    );

    const row = rows.find(r => r.charge.id === deleting.id);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const inThisPeriod = !!row?.dueDate && row.duePeriodKey === getPeriodKey(period);
    const dueDay = row?.dueDate ? formatDay(row.dueDate) : '';
    const amount = formatCurrency(deleting.amount);

    let explanation: string;
    if (after > before) {
      explanation = `Son échéance du ${dueDay} n’est pas encore passée : les ${amount} mis de côté pour elle reviennent dans votre Reste à Vivre. Plus rien ne sera déduit ensuite.`;
    } else if (inThisPeriod && row?.paid) {
      explanation = `L’échéance du ${dueDay} est arrivée et payée : elle reste comptée, car cet argent est bien sorti. Les prochaines échéances ne seront plus déduites.`;
    } else if (inThisPeriod) {
      explanation = `L’échéance du ${dueDay} est arrivée mais pas marquée payée : elle reste comptée, car vous la devez encore. Arrêter la charge ne l’annule pas ; seules les prochaines échéances ne seront plus déduites.`;
    } else {
      explanation = `Rien n’était déduit pour cette période. Sa prochaine échéance${dueDay ? ` (${dueDay})` : ''} n’aura pas lieu.`;
    }
    return { before, after, explanation };
  }, [deleting, fixedCharges, rows, period, initialBalance, incomes, expenses, transfers, budgets, ledgerStartDate]);

  const handleDelete = async () => {
    if (!user || !deleting) return;
    setSaving(true);
    try {
      await endFixedCharge(user.id, deleting.id);
      toast.success('Charge fixe arrêtée');
      setDeleting(null);
    } catch {
      toast.error('Suppression impossible. Réessayez.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePaid = async (charge: FixedChargeInterface, periodKey: string) => {
    if (!user) return;
    try {
      await togglePaidStatus(user.id, charge.id, periodKey);
    } catch {
      toast.error('Mise à jour impossible. Réessayez.');
    }
  };

  return (
    <section className="space-y-4" aria-labelledby="fixed-charges-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="p-2 rounded-xl bg-blue-500/10 text-primary-text border border-blue-500/20" aria-hidden="true">
            <CalendarClock className="w-4 h-4" />
          </span>
          <div>
            <h2 id="fixed-charges-title" className="text-xl font-bold tracking-tight text-foreground">
              Charges fixes
            </h2>
            <p className="text-xs text-muted-foreground">
              {rows.length > 0
                ? `${formatCurrency(total)} par période, déduits dès le début de la période`
                : 'Loyer, forfait, abonnements : déduits en bloc de votre Reste à Vivre'}{' '}
              <Link to="/h/guide#charges-fixes" className="font-semibold text-primary-text underline underline-offset-2 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded">
                Comment ça marche
              </Link>
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={openNew} className="gap-2 min-h-11 sm:min-h-0">
          <Plus className="w-4 h-4" aria-hidden="true" />
          Ajouter une charge
        </Button>
      </div>

      {rows.length === 0 ? (
        <GlassCard className="p-6 text-center rounded-2xl">
          <p className="text-sm text-muted-foreground">
            Aucune charge fixe. Ajoutez votre loyer ou vos abonnements pour un Reste à Vivre exact.
          </p>
        </GlassCard>
      ) : (
        <GlassCard className="rounded-2xl divide-y divide-border">
          {rows.map(({ charge, dueDate, duePeriodKey, paid }) => (
            <div key={charge.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{charge.name}</p>
                <p className="text-xs text-muted-foreground">
                  {dueDate ? `Échéance le ${formatDay(dueDate)}` : dueDayLabel(charge.dueDay)}
                  {dueDate && !paid && dueDate < new Date(new Date().setHours(0, 0, 0, 0)) && (
                    <span className="font-semibold text-warning"> · passée, pas encore marquée payée</span>
                  )}
                </p>
              </div>
              <p className="text-sm font-bold tabular-nums text-foreground">
                {formatCurrency(charge.amount)}
              </p>
              <div className="flex items-center gap-1">
                {duePeriodKey && (
                  <button
                    type="button"
                    onClick={() => handleTogglePaid(charge, duePeriodKey)}
                    aria-pressed={paid}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      paid
                        ? 'border-success/40 bg-success/10 text-success'
                        : 'border-border text-neutral-600 dark:text-neutral-300 hover:bg-muted'
                    }`}
                  >
                    {paid && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                    {paid ? 'Payée' : 'Marquer payée'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openEdit(charge)}
                  aria-label={`Modifier ${charge.name}`}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Pencil className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(charge)}
                  aria-label={`Arrêter ${charge.name}`}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:bg-rose-50 hover:text-danger dark:hover:bg-rose-950/40 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </GlassCard>
      )}

      {/* Ajout / modification */}
      <Dialog open={editing !== null} onOpenChange={open => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing === 'new' ? 'Nouvelle charge fixe' : 'Modifier la charge fixe'}</DialogTitle>
            <DialogDescription>
              Le montant est déduit de votre Reste à Vivre dès le début de la période où tombe
              l'échéance, qu'elle soit payée ou non. Vous recevez un rappel 3 jours avant.
              {editing !== 'new' &&
                ' Un nouveau montant ou un nouveau jour s’applique à partir d’aujourd’hui : les échéances passées gardent l’ancien montant.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="fc-name" className="block text-sm font-medium">Nom</label>
              <Input
                id="fc-name"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="Loyer, forfait mobile…"
                required
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="fc-amount" className="block text-sm font-medium">Montant</label>
              <Input
                inputMode={amountInputMode()}
                id="fc-amount"
                value={form.amount}
                onChange={e => setForm(f => ({ ...f, amount: formatAmountInput(e.target.value) }))}
                required
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="fc-day" className="block text-sm font-medium">Jour de prélèvement</label>
              <select
                id="fc-day"
                value={form.dueDay}
                onChange={e => {
                  setForm(f => ({ ...f, dueDay: Number(e.target.value) }));
                  setPastDueChoice(null);
                  setPastDueError(false);
                }}
                className="w-full h-11 rounded-xl border border-input bg-white/50 dark:bg-neutral-800/50 px-3.5 text-base sm:text-sm dark:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {Array.from({ length: 31 }, (_, i) => i + 1).map(day => (
                  <option key={day} value={day}>
                    {dueDayLabel(day)}
                  </option>
                ))}
              </select>
            </div>
            {pastDue && pastDue.beforeLedger && (
              <p className="rounded-xl border border-border bg-muted px-4 py-3 text-sm text-foreground">
                L’échéance du {formatDay(pastDue.dueDate)} est antérieure à votre inscription : elle est
                déjà reflétée dans votre solde de départ, rien n’est déduit pour cette période.
              </p>
            )}

            {askPastDue && pastDue && (
              <fieldset
                id="fc-past-due"
                tabIndex={-1}
                aria-describedby="fc-past-due-aide"
                aria-invalid={pastDueError || undefined}
                className={cn(
                  'space-y-3 rounded-2xl border p-4 focus:outline-none',
                  pastDueError ? 'border-danger' : 'border-border'
                )}
              >
                {/* float + w-full : la légende reste dans le cadre au lieu de chevaucher sa bordure */}
                <legend className="float-left w-full text-sm font-semibold leading-snug text-foreground">
                  L’échéance du {formatDay(pastDue.dueDate)} est déjà passée. Où en est ce paiement ?
                </legend>
                <p id="fc-past-due-aide" className="clear-both pt-1 text-xs text-muted-foreground leading-relaxed">
                  Votre réponse évite de compter ce paiement zéro fois ou deux fois dans votre Reste à Vivre.
                </p>
                {(
                  [
                    {
                      value: 'recorded',
                      title: 'Payée, et déjà prise en compte',
                      comment: `Vous l’avez saisie comme dépense, ou elle était déjà payée quand vous avez indiqué votre solde de départ. Rien n’est déduit maintenant${nextDue ? ` : la première déduction sera celle du ${formatDay(nextDue)}` : ''}.`,
                    },
                    {
                      value: 'paid',
                      title: 'Payée, mais pas encore enregistrée dans Xpense',
                      comment: `L’argent est déjà sorti de votre compte sans que l’app le sache. ${draftAmount} sont déduits de votre Reste à Vivre maintenant, et la charge est marquée payée pour cette période.`,
                    },
                    {
                      value: 'unpaid',
                      title: 'Pas encore payée',
                      comment: `Le paiement est en retard ou prévu sous peu. ${draftAmount} sont déduits dès maintenant, car vous les devez. Marquez la charge payée une fois réglée.`,
                    },
                  ] as const
                ).map(option => (
                  <label
                    key={option.value}
                    className={cn(
                      'flex cursor-pointer gap-3 rounded-xl border p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                      pastDueChoice === option.value ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted'
                    )}
                  >
                    <input
                      type="radio"
                      name="fc-past-due-choice"
                      value={option.value}
                      checked={pastDueChoice === option.value}
                      onChange={() => {
                        setPastDueChoice(option.value);
                        setPastDueError(false);
                      }}
                      className="mt-1 h-4 w-4 shrink-0 accent-primary"
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-foreground">{option.title}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground leading-relaxed">{option.comment}</span>
                    </span>
                  </label>
                ))}
                {pastDueError && (
                  <p role="alert" className="text-sm font-semibold text-danger">
                    Choisissez une réponse pour continuer.
                  </p>
                )}
              </fieldset>
            )}

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                Annuler
              </Button>
              <Button type="submit" isLoading={saving}>
                Enregistrer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Arrêt d'une charge */}
      <Dialog open={deleting !== null} onOpenChange={open => !open && setDeleting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Arrêter « {deleting?.name} » ?</DialogTitle>
            <DialogDescription>{stopImpact?.explanation}</DialogDescription>
          </DialogHeader>
          {stopImpact && (
            <div className="rounded-xl border border-border px-4 py-3 text-sm">
              <span className="block text-muted-foreground">Reste à Vivre</span>
              <span className="mt-0.5 block tabular-nums text-foreground">
                {stopImpact.after === stopImpact.before ? (
                  <>
                    <span className="font-semibold">{formatCurrency(stopImpact.before)}</span> (inchangé)
                  </>
                ) : (
                  <>
                    {formatCurrency(stopImpact.before)} →{' '}
                    <span className="font-semibold">{formatCurrency(stopImpact.after)}</span>
                    <span className={stopImpact.after > stopImpact.before ? 'ml-2 text-success' : 'ml-2 text-danger'}>
                      ({stopImpact.after > stopImpact.before ? '+' : '−'}
                      {formatCurrency(Math.abs(stopImpact.after - stopImpact.before))})
                    </span>
                  </>
                )}
              </span>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setDeleting(null)}>
              Annuler
            </Button>
            <Button type="button" variant="destructive" onClick={handleDelete} isLoading={saving}>
              Arrêter la charge
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
};
