import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuthStore } from '../../stores/authStore';
import { useCurrencyStore, type CurrencyType } from '../../stores/currencyStore';
import { useFixedChargeStore } from '../../stores/fixedChargeStore';
import { usePreferencesStore, type ProfileType } from '../../stores/preferencesStore';
import { useUserStore } from '../../stores/userStore';
import { cleanAmountInput, formatAmountInput, formatCurrency, amountInputMode, amountPlaceholder } from '../../utils';
import {
  calculateFixedChargeDeduction,
  getNextFixedChargeDueDate,
} from '../../utils/livingAllowanceCalculator';
import { getCurrentPeriod } from '../../utils/period';
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui';

interface MigrationWizardProps {
  isOpen: boolean;
  onComplete: () => void;
}

interface TempFixedCharge {
  name: string;
  amount: string;
  dueDay: number;
}

export const MigrationWizard: React.FC<MigrationWizardProps> = ({ isOpen, onComplete }) => {
  const navigate = useNavigate();
  const { user } = useUserStore();
  const { setOnboardingCompleted } = useAuthStore();
  const { currency, setCurrency } = useCurrencyStore();
  const {
    fiscalMonthStart,
    setFiscalMonthStart,
    setInitialBalance,
    setProfileType,
    profileType,
    setHasCompletedOnboarding,
    setLedgerStartDate,
  } = usePreferencesStore();
  const { addFixedCharge } = useFixedChargeStore();

  const [step, setStep] = useState<number>(0);
  const totalSteps = 5; // 0: Annonce, 1: Profil/Devise, 2: Période, 3: Solde, 4: Charges fixes, 5: Résumé

  // Step 1: Devise & Profil (pré-remplis)
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyType>(currency || 'FCFA');
  const [selectedProfile, setSelectedProfile] = useState<ProfileType>(profileType || 'student');

  // Step 2: Jour de période (pré-rempli)
  const [startDay, setStartDay] = useState<number>(fiscalMonthStart || 1);

  // Step 3: Solde Actuel Réel (obligatoire)
  const [balanceInput, setBalanceInput] = useState<string>('');

  // Step 4: Charges Fixes (optionnel / passable)
  const [fixedChargesList, setFixedChargesList] = useState<TempFixedCharge[]>([
    { name: 'Loyer / Logement', amount: '', dueDay: 5 },
  ]);

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Helper période calculée
  const period = getCurrentPeriod(startDay);
  const periodLabel = `Du ${period.start.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} au ${period.end.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`;

  // Calculs bilan
  const initialBalanceNum = cleanAmountInput(balanceInput) || 0;
  const today = new Date();
  const totalFixedCharges = calculateFixedChargeDeduction(
    fixedChargesList.map(fc => ({ amount: cleanAmountInput(fc.amount) || 0, dueDay: fc.dueDay })),
    today,
    period.end
  );
  const firstLivingAllowance = Math.max(0, initialBalanceNum - totalFixedCharges);
  const startingDailyRate =
    period.daysRemaining > 0 ? firstLivingAllowance / period.daysRemaining : 0;

  const handleNext = () => {
    if (step < totalSteps) {
      setStep(s => s + 1);
    }
  };

  const handlePrev = () => {
    if (step > 0) {
      setStep(s => s - 1);
    }
  };

  const handleFinish = async (targetRoute: string = '/h') => {
    if (!user) return;
    setIsSubmitting(true);

    try {
      const nowIso = new Date().toISOString();

      // 1. Sauvegarder les préférences dans le store et le cache local
      setCurrency(selectedCurrency);
      setProfileType(selectedProfile);
      setFiscalMonthStart(startDay);
      setInitialBalance(initialBalanceNum);
      if (setLedgerStartDate) {
        setLedgerStartDate(nowIso);
      }

      // 2. Enregistrer les charges fixes saisies
      for (const fc of fixedChargesList) {
        const amt = cleanAmountInput(fc.amount);
        if (fc.name.trim() && amt > 0) {
          await addFixedCharge(user.id, {
            name: fc.name.trim(),
            amount: amt,
            dueDay: fc.dueDay || 1,
            paidPeriods: [],
          });
        }
      }

      // 3. Marquer l'onboarding/migration comme terminé dans Firestore
      await setOnboardingCompleted({
        currency: selectedCurrency,
        profileType: selectedProfile,
        fiscalMonthStart: startDay,
        initialBalance: initialBalanceNum,
        ledgerStartDate: nowIso,
      });
      setHasCompletedOnboarding(true);

      onComplete();
      navigate(targetRoute);
    } catch (err) {
      console.error('Erreur lors de la finalisation de la migration V2 :', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Step 3 (Solde) est obligatoire : impossible de continuer si vide ou <= 0
  const isBalanceValid = initialBalanceNum > 0;
  const canProceed = step !== 3 || isBalanceValid;
  const isStepSkippable = step === 4;

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent
        hideClose
        className="sm:max-w-xl md:p-10"
      >
        {/* Header avec Stepper */}
        <DialogHeader className="pb-4 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider bg-blue-500/10 text-primary-text border border-blue-500/20">
                <Sparkles className="w-3 h-3" />
                Mise à niveau Xpense V2
              </span>
              <span className="text-xs text-muted-foreground font-medium">
                • Étape {step + 1} / {totalSteps + 1}
              </span>
            </div>
            {/* Progress dots */}
            <div className="flex gap-1.5">
              {Array.from({ length: totalSteps + 1 }).map((_, i) => (
                <div
                  key={i}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    i === step
                      ? 'w-6 bg-primary'
                      : i < step
                        ? 'w-2 bg-emerald-500'
                        : 'w-2 bg-neutral-200 dark:bg-neutral-800'
                  }`}
                />
              ))}
            </div>
          </div>

          <DialogTitle className="text-xl font-bold text-foreground">
            {step === 0 && 'Bienvenue sur le nouveau moteur V2 !'}
            {step === 1 && 'Confirmation de votre profil & devise'}
            {step === 2 && 'Confirmation de votre période budgétaire'}
            {step === 3 && 'Solde actuel de départ (Obligatoire)'}
            {step === 4 && 'Vos charges fixes mensuelles'}
            {step === 5 && 'Votre transition V2 est prête !'}
          </DialogTitle>
        </DialogHeader>

        <div className="pt-2 space-y-4">
          {/* ÉTAPE 0 : Annonce & Présentation V2 */}
          {step === 0 && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 space-y-2.5">
                <div className="flex items-center gap-2 text-primary-text font-bold text-sm">
                  <ShieldCheck className="w-5 h-5 flex-shrink-0" />
                  <span>Votre historique est 100% préservé</span>
                </div>
                <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  Toutes vos transactions passées, catégories et rapports restent intacts et
                  consultables dans l’application.
                </p>
              </div>

              <div className="space-y-3 text-xs text-muted-foreground leading-relaxed">
                <div className="flex items-start gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-border">
                  <div className="p-2 rounded-lg bg-success/10 text-success font-bold">
                    <RefreshCw className="w-4 h-4" />
                  </div>
                  <div>
                    <strong className="text-foreground block font-semibold mb-0.5">
                      Nouveau Grand Livre Continu
                    </strong>
                    Votre <strong>Reste à Vivre Réel</strong> se calcule désormais en direct à
                    partir de votre solde réel actuel, sans distorsion par le passé.
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-border">
                  <div className="p-2 rounded-lg bg-primary/10 text-primary-text font-bold">
                    <Wallet className="w-4 h-4" />
                  </div>
                  <div>
                    <strong className="text-foreground block font-semibold mb-0.5">
                      Validation rapide de calibrage
                    </strong>
                    Nous allons simplement valider votre devise, votre jour de période, votre solde
                    bancaire aujourd'hui et vos charges fixes récurrentes.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ÉTAPE 1 : Confirmation Profil & Devise */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <p id="migrationwizard-devise-principale-groupe" className="block text-xs font-semibold text-muted-foreground mb-2">
                  Devise principale
                </p>
                <div role="group" aria-labelledby="migrationwizard-devise-principale-groupe" className="grid grid-cols-2 gap-2">
                  {(['FCFA', 'EUR'] as CurrencyType[]).map(curr => (
                    <button
                      key={curr}
                      type="button"
                      aria-pressed={selectedCurrency === curr}
                      onClick={() => {
                        setSelectedCurrency(curr);
                        setCurrency(curr);
                      }}
                      className={`p-3 rounded-xl border text-sm font-bold transition-all cursor-pointer ${
                        selectedCurrency === curr
                          ? 'border-primary bg-blue-500/10 text-primary-text'
                          : 'border-border hover:bg-neutral-50 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
                      }`}
                    >
                      {curr === 'FCFA' ? 'FCFA (XOF/XAF)' : 'Euro (€)'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p id="migrationwizard-profil-utilisateur-groupe" className="block text-xs font-semibold text-muted-foreground mb-2">
                  Profil utilisateur
                </p>
                <div role="group" aria-labelledby="migrationwizard-profil-utilisateur-groupe" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    aria-pressed={selectedProfile === 'student'}
                    onClick={() => setSelectedProfile('student')}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                      selectedProfile === 'student'
                        ? 'border-primary bg-blue-500/10 text-primary-text'
                        : 'border-border hover:bg-neutral-50 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <span className="block font-bold text-sm text-foreground">
                      Étudiant(e)
                    </span>
                    <span className="block text-[11px] text-muted-foreground mt-1 leading-snug">
                      Bourses, petits jobs, gestion fine du quotidien.
                    </span>
                  </button>

                  <button

                    type="button"

                    aria-pressed={selectedProfile === 'young_pro'}
                    onClick={() => setSelectedProfile('young_pro')}
                    className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                      selectedProfile === 'young_pro'
                        ? 'border-primary bg-blue-500/10 text-primary-text'
                        : 'border-border hover:bg-neutral-50 dark:hover:bg-neutral-800'
                    }`}
                  >
                    <span className="block font-bold text-sm text-foreground">Jeune Pro</span>
                    <span className="block text-[11px] text-muted-foreground mt-1 leading-snug">
                      Salaire régulier, charges fixes, projets d'épargne.
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ÉTAPE 2 : Confirmation Période */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label htmlFor="migrationwizard-jour-ou-debute-votre" className="block text-xs font-semibold text-muted-foreground mb-2">
                  Jour où débute votre mois budgétaire (ex: jour de paie / bourse)
                </label>
                <select
                  id="migrationwizard-jour-ou-debute-votre"
                  value={startDay}
                  onChange={e => setStartDay(Number(e.target.value))}
                  className="w-full h-12 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-input px-4 text-base sm:text-sm text-foreground font-bold cursor-pointer"
                >
                  {Array.from({ length: 28 }, (_, i) => i + 1).map(day => (
                    <option
                      key={day}
                      value={day}
                      className="text-foreground bg-card"
                    >
                      {day === 1 ? '1er du mois (classique)' : `${day} du mois`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3 bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 rounded-xl text-xs space-y-1">
                <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                  Fenêtre de calcul active :
                </span>
                <p className="font-bold text-primary-text text-sm">{periodLabel}</p>
                <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
                  Toutes vos statistiques (rythme journalier, bilans) se basent sur cette fenêtre
                  glissante.
                </p>
              </div>
            </div>
          )}

          {/* ÉTAPE 3 : Solde Actuel Réel (Obligatoire) */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <label htmlFor="migrationwizard-argent-total-reellement-disponible" className="block text-xs font-semibold text-muted-foreground mb-2">
                  Argent total réellement disponible aujourd'hui (comptes + liquide)
                </label>
                <div className="relative">
                  <input
                    id="migrationwizard-argent-total-reellement-disponible"
                    type="text"
                    inputMode={amountInputMode()}
                    placeholder={amountPlaceholder()}
                    value={balanceInput}
                    onChange={e => setBalanceInput(formatAmountInput(e.target.value))}
                    className="text-base sm:text-sm w-full h-14 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-4 text-lg font-bold text-foreground placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-ring/60"
                  />
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">
                    {selectedCurrency}
                  </div>
                </div>
              </div>

              <div className="p-3 bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 rounded-xl text-xs text-muted-foreground leading-relaxed space-y-1.5">
                <p>
                  <strong>Pourquoi cette saisie ?</strong> C'est le point d'ancrage de votre grand
                  livre continu V2 à compter d'aujourd'hui.
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Vos futures dépenses et revenus s'imputeront automatiquement sur ce montant en
                  direct.
                </p>
              </div>
            </div>
          )}

          {/* ÉTAPE 4 : Charges Fixes */}
          {step === 4 && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground leading-relaxed">
                Indiquez le jour mensuel du prélèvement (loyer, abonnements, factures). Seules les
                échéances encore à venir dans cette période seront déduites; une échéance passée
                n'est pas retirée du solde saisi.
              </p>
              <div className="rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                <strong>Vérifiez le jour saisi :</strong> une date erronée peut réserver la charge
                trop tôt, trop tard ou pas dans cette période. Votre Reste à Vivre et votre budget
                quotidien seraient alors inexacts.
              </div>

              {fixedChargesList.map((fc, index) => (
                <div key={index} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    placeholder="Nom (ex: Loyer, Netflix)"
                    value={fc.name}
                    onChange={e => {
                      const updated = [...fixedChargesList];
                      updated[index].name = e.target.value;
                      setFixedChargesList(updated);
                    }}
                    className="col-span-5 h-11 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-3 text-base sm:text-sm text-foreground"
                  />
                  <input
                    type="text"
                    inputMode={amountInputMode()}
                    placeholder="Montant"
                    value={fc.amount}
                    onChange={e => {
                      const updated = [...fixedChargesList];
                      updated[index].amount = formatAmountInput(e.target.value);
                      setFixedChargesList(updated);
                    }}
                    className="col-span-3 h-11 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-3 text-base sm:text-sm text-foreground font-bold"
                  />
                  <input
                    type="number"
                    min={1}
                    max={31}
                    placeholder="Jour"
                    value={fc.dueDay}
                    aria-label={`Jour du prélèvement mensuel pour ${fc.name || 'la charge'}`}
                    onChange={e => {
                      const updated = [...fixedChargesList];
                      updated[index].dueDay = Number(e.target.value);
                      setFixedChargesList(updated);
                    }}
                    className="col-span-2 h-11 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-2 text-base sm:text-sm text-foreground"
                  />
                  <button
                    type="button"
                    onClick={() => setFixedChargesList(list => list.filter((_, i) => i !== index))}
                    className="col-span-2 text-xs text-danger hover:underline cursor-pointer"
                  >
                    Retirer
                  </button>
                </div>
              ))}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setFixedChargesList(l => [...l, { name: '', amount: '', dueDay: 5 }])
                }
                className="w-full text-xs"
              >
                + Ajouter une autre charge fixe
              </Button>
            </div>
          )}

          {/* ÉTAPE 5 : Résumé & Entrée */}
          {step === 5 && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-border bg-neutral-50/70 dark:bg-neutral-950/40 divide-y divide-neutral-200/60 dark:divide-white/5 text-xs">
                <div className="flex justify-between items-center p-3">
                  <span className="text-muted-foreground">Solde de départ V2 déclaré</span>
                  <span className="font-semibold text-foreground">
                    {formatCurrency(initialBalanceNum)}
                  </span>
                </div>
                {fixedChargesList
                  .filter(fc => cleanAmountInput(fc.amount) > 0)
                  .map((fc, index) => {
                    const dueDate = getNextFixedChargeDueDate(fc.dueDay, today, period.end);
                    return (
                      <div
                        key={`${fc.name}-${index}`}
                        className="flex justify-between items-center p-3"
                      >
                        <span className="text-muted-foreground">
                          {fc.name || 'Charge fixe'} ·{' '}
                          {dueDate
                            ? `prochain prélèvement le ${dueDate.toLocaleDateString('fr-FR')}`
                            : 'aucune échéance restante cette période'}
                        </span>
                        <span className="font-semibold text-danger">
                          {dueDate
                            ? `- ${formatCurrency(cleanAmountInput(fc.amount))}`
                            : 'Non déduit'}
                        </span>
                      </div>
                    );
                  })}
                {totalFixedCharges > 0 && (
                  <div className="flex justify-between items-center p-3">
                    <span className="text-muted-foreground">Total des charges à venir</span>
                    <span className="font-semibold text-danger">
                      - {formatCurrency(totalFixedCharges)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center p-3">
                  <span className="text-muted-foreground">Période budgétaire active</span>
                  <span className="font-semibold text-foreground">
                    {period.daysRemaining} jours restants
                  </span>
                </div>
                <div className="flex justify-between items-center p-3.5 bg-blue-500/5 dark:bg-blue-500/10 font-bold rounded-b-2xl">
                  <span className="text-primary-text text-sm">Nouveau Reste à Vivre de départ</span>
                  <span className="text-lg text-primary-text font-black">
                    {formatCurrency(firstLivingAllowance)}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 text-center">
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block mb-0.5">
                  Rythme quotidien recommandé
                </span>
                <span className="text-xl font-bold text-success">
                  {formatCurrency(startingDailyRate)} / jour
                </span>
                <span className="text-[10px] text-muted-foreground block mt-1">
                  recalculé en temps réel à chaque transaction
                </span>
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-2">
            {step === 3 && !isBalanceValid && (
              <p className="text-center text-[11px] text-danger font-medium">
                Veuillez indiquer un solde valide supérieur à 0 pour continuer
              </p>
            )}

            {/* Mobile : boutons empilés, action principale en haut ; dès 640 px, sur une ligne */}
            <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:gap-3">
              {step > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handlePrev}
                  disabled={isSubmitting}
                  className="h-11 w-full gap-1.5 sm:w-auto"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Précédent</span>
                </Button>
              )}

              {step < totalSteps ? (
                <Button
                  type="button"
                  variant="default"
                  onClick={handleNext}
                  disabled={!canProceed}
                  className="h-11 w-full font-bold gap-1.5 sm:flex-1"
                >
                  <span>Continuer</span>
                  <ArrowRight className="w-4 h-4" />
                </Button>
              ) : (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => handleFinish('/h/guide#ancienne-version')}
                    disabled={isSubmitting}
                    className="h-11 w-full gap-2 text-sm sm:w-auto"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Découvrir le guide</span>
                  </Button>
                  <Button
                    type="button"
                    variant="success"
                    onClick={() => handleFinish('/h')}
                    disabled={isSubmitting}
                    className="h-11 w-full font-bold gap-2 sm:flex-1"
                  >
                    <Check className="w-4 h-4" />
                    <span>{isSubmitting ? 'Mise à niveau...' : 'Entrer sur Xpense'}</span>
                  </Button>
                </>
              )}
            </div>

            {/* Bouton Passer pour les charges fixes */}
            {isStepSkippable && (
              <button
                type="button"
                onClick={handleNext}
                className="w-full text-center text-xs text-muted-foreground hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors py-1 cursor-pointer"
              >
                Passer cette étape - je le ferai plus tard
              </button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
