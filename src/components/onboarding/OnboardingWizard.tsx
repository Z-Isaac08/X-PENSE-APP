import { ArrowRight, BookOpen, Check, ChevronLeft } from 'lucide-react';
import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuthStore } from '../../stores/authStore';
import { useBudgetStore } from '../../stores/budgetStore';
import { useCurrencyStore, type CurrencyType } from '../../stores/currencyStore';
import { useFixedChargeStore } from '../../stores/fixedChargeStore';
import { usePreferencesStore, type ProfileType } from '../../stores/preferencesStore';
import { useUserStore } from '../../stores/userStore';
import {
  cleanAmountInput,
  formatAmountInput,
  formatCurrency,
  amountInputMode,
  amountPlaceholder,
} from '../../utils';
import {
  calculateFixedChargeDeduction,
  getNextFixedChargeDueDate,
} from '../../utils/livingAllowanceCalculator';
import { getCurrentPeriod } from '../../utils/period';
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui';

interface OnboardingWizardProps {
  isOpen: boolean;
  onComplete: () => void;
}

interface TempFixedCharge {
  name: string;
  amount: string;
  dueDay: number;
}

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({ isOpen, onComplete }) => {
  const navigate = useNavigate();
  const { user } = useUserStore();
  const { setOnboardingCompleted } = useAuthStore();
  const { currency, setCurrency } = useCurrencyStore();
  const {
    fiscalMonthStart,
    setFiscalMonthStart,
    setInitialBalance,
    setProfileType,
    setHasCompletedOnboarding,
    setLedgerStartDate,
  } = usePreferencesStore();
  const { addFixedCharge } = useFixedChargeStore();
  const { addBudget } = useBudgetStore();

  const [step, setStep] = useState<number>(0);
  const totalSteps = 5;

  // Step 0: Devise & Profil
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyType>(currency || 'FCFA');
  const [selectedProfile, setSelectedProfile] = useState<ProfileType>('student');

  // Step 1: Jour de période
  const [startDay, setStartDay] = useState<number>(fiscalMonthStart || 1);

  // Step 2: Solde de départ
  const [balanceInput, setBalanceInput] = useState<string>('');

  // Step 3: Charges Fixes
  const [fixedChargesList, setFixedChargesList] = useState<TempFixedCharge[]>([
    { name: 'Loyer / Logement', amount: '', dueDay: 5 },
  ]);

  // Step 4: Enveloppe d'épargne
  const [savingsName, setSavingsName] = useState<string>('');
  const [savingsGoal, setSavingsGoal] = useState<string>('');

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

  const handleFinish = async () => {
    if (!user) return;
    setIsSubmitting(true);

    try {
      // 1. Sauvegarder les préférences
      setCurrency(selectedCurrency);
      setProfileType(selectedProfile);
      setFiscalMonthStart(startDay);
      setInitialBalance(initialBalanceNum);
      setLedgerStartDate(new Date().toISOString());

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

      // 3. Créer l'enveloppe d'épargne si renseignée
      const goalNum = cleanAmountInput(savingsGoal);
      if (savingsName.trim() && goalNum > 0) {
        await addBudget(user.id, {
          name: savingsName.trim(),
          type: 'savings',
          amount: goalNum,
        });
      }

      // 4. Marquer l'onboarding comme terminé dans Firestore (persistant cross-navigateur)
      const nowIso = new Date().toISOString();
      await setOnboardingCompleted({
        currency: selectedCurrency,
        profileType: selectedProfile,
        fiscalMonthStart: startDay,
        initialBalance: initialBalanceNum,
        ledgerStartDate: nowIso,
      });
      // Compatibilité locale (cache rapide)
      setHasCompletedOnboarding(true);
      onComplete();
      navigate('/h');
    } catch (err) {
      console.error("Erreur lors de l'onboarding :", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Étapes obligatoires : 0, 1, 2 — les étapes 3 et 4 peuvent être passées
  const isStepSkippable = step === 3 || step === 4;

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent hideClose className="sm:max-w-xl md:p-10">
        {/* Header avec Stepper */}
        <DialogHeader className="pb-4 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary-text">
                Configuration initiale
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
            {step === 0 && 'Bienvenue ! Choisissez votre profil'}
            {step === 1 && 'Votre mois financier'}
            {step === 2 && 'Point de départ de votre Pot'}
            {step === 3 && 'Vos charges fixes incontournables'}
            {step === 4 && 'Un premier projet d’épargne ?'}
            {step === 5 && 'Votre Reste à Vivre initial est prêt !'}
          </DialogTitle>
        </DialogHeader>

        <div className="pt-2 space-y-4">
          {/* ÉTAPE 0 : Devise & Profil */}
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <p
                  id="onboardingwizard-devise-principale-groupe"
                  className="block text-xs font-semibold text-muted-foreground mb-2"
                >
                  Devise principale
                </p>
                <div
                  role="group"
                  aria-labelledby="onboardingwizard-devise-principale-groupe"
                  className="grid grid-cols-2 gap-2"
                >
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
                <p
                  id="onboardingwizard-votre-situation-actuelle-groupe"
                  className="block text-xs font-semibold text-muted-foreground mb-2"
                >
                  Votre situation actuelle
                </p>
                <div
                  role="group"
                  aria-labelledby="onboardingwizard-votre-situation-actuelle-groupe"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                >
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
                    <span className="block font-bold text-sm text-foreground">Étudiant(e)</span>
                    <span className="block text-[11px] text-muted-foreground mt-1 leading-snug">
                      Bourses, aides, petits jobs, gestion fine du quotidien.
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
                      Premier salaire, charges fixes récurrentes, épargne projets.
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ÉTAPE 1 : Jour de début de période */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="onboardingwizard-jour-ou-debute-votre"
                  className="block text-xs font-semibold text-muted-foreground mb-2"
                >
                  Jour où débute votre mois budgétaire (ex: jour de paie)
                </label>
                <select
                  id="onboardingwizard-jour-ou-debute-votre"
                  value={startDay}
                  onChange={e => setStartDay(Number(e.target.value))}
                  className="w-full h-12 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-input px-4 text-base sm:text-sm text-foreground font-bold cursor-pointer"
                >
                  {Array.from({ length: 28 }, (_, i) => i + 1).map(day => (
                    <option key={day} value={day} className="text-foreground bg-card">
                      {day === 1 ? '1er du mois (classique)' : `${day} du mois`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3 bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 rounded-xl text-xs space-y-1">
                <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                  Fenêtre de calcul :
                </span>
                <p className="font-bold text-primary-text text-sm">{periodLabel}</p>
                <p className="text-[11px] text-muted-foreground mt-1 leading-relaxed">
                  Toutes vos statistiques (rythme, bilans) se basent sur cette fenêtre glissante.
                </p>
              </div>
            </div>
          )}

          {/* ÉTAPE 2 : Solde Actuel */}
          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="onboardingwizard-argent-total-actuellement-disponible"
                  className="block text-xs font-semibold text-muted-foreground mb-2"
                >
                  Argent total actuellement disponible (sur vos comptes et/ou en liquide)
                </label>
                <div className="relative">
                  <input
                    id="onboardingwizard-argent-total-actuellement-disponible"
                    type="text"
                    inputMode={amountInputMode()}
                    placeholder={amountPlaceholder()}
                    value={balanceInput}
                    onChange={e => setBalanceInput(formatAmountInput(e.target.value))}
                    className="w-full h-14 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-4 text-lg font-bold text-foreground placeholder-neutral-400 focus:outline-none focus:ring-2 focus:ring-ring/60"
                  />
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">
                    {selectedCurrency}
                  </div>
                </div>
              </div>

              <div className="p-3 bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 rounded-xl text-xs text-muted-foreground leading-relaxed">
                <strong>Point de départ :</strong> Cet argent s'ajoute à votre{' '}
                <strong>Reste à Vivre dès aujourd'hui</strong>. Il ne sera plus jamais redemandé :
                c'est la première brique de votre grand livre continu.
              </div>
            </div>
          )}

          {/* ÉTAPE 3 : Charges Fixes */}
          {step === 3 && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground leading-relaxed">
                Indiquez le jour mensuel du prélèvement. Seules les échéances encore à venir dans
                cette période seront déduites; une échéance passée n'est pas retirée du solde saisi.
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
                    className="col-span-2 text-xs text-danger hover:underline"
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

          {/* ÉTAPE 4 : Enveloppe d'épargne (optionnel) */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="p-3 bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 rounded-xl text-xs text-muted-foreground leading-relaxed">
                <strong>Principe Enveloppe :</strong> On crée uniquement l'objectif. Aucun montant
                n'est retiré de votre Reste à Vivre tant que vous n'avez pas fait de versement
                volontaire.
              </div>

              <div>
                <label
                  htmlFor="onboardingwizard-nom-du-projet-optionnel"
                  className="block text-xs font-semibold text-muted-foreground mb-1.5"
                >
                  Nom du projet (optionnel)
                </label>
                <input
                  id="onboardingwizard-nom-du-projet-optionnel"
                  type="text"
                  placeholder="Ex : Fonds d'urgence, Voyage, Nouvel ordinateur"
                  value={savingsName}
                  onChange={e => setSavingsName(e.target.value)}
                  className="w-full h-11 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-4 text-base sm:text-sm text-foreground"
                />
              </div>

              <div>
                <label
                  htmlFor="onboardingwizard-montant-cible-a-atteindre"
                  className="block text-xs font-semibold text-muted-foreground mb-1.5"
                >
                  Montant cible à atteindre
                </label>
                <input
                  id="onboardingwizard-montant-cible-a-atteindre"
                  type="text"
                  inputMode={amountInputMode()}
                  placeholder={amountPlaceholder()}
                  value={savingsGoal}
                  onChange={e => setSavingsGoal(formatAmountInput(e.target.value))}
                  className="w-full h-11 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 px-4 text-base sm:text-sm font-bold text-foreground"
                />
              </div>
            </div>
          )}

          {/* ÉTAPE 5 : RÉSULTAT DU CALCUL */}
          {step === 5 && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-border bg-neutral-50/70 dark:bg-neutral-950/40 divide-y divide-neutral-200/60 dark:divide-white/5 text-xs">
                <div className="flex justify-between items-center p-3">
                  <span className="text-muted-foreground">Solde de départ déclaré</span>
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
                <div className="flex justify-between items-center p-3.5 bg-blue-500/5 dark:bg-blue-500/10 font-bold rounded-b-2xl">
                  <span className="text-primary-text text-sm">Premier Reste à Vivre Réel</span>
                  <span className="text-lg text-primary-text font-black">
                    {formatCurrency(firstLivingAllowance)}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-neutral-100/80 dark:bg-neutral-950/60 border border-neutral-200/90 dark:border-white/10 text-center">
                <span className="text-[10px] uppercase font-semibold text-muted-foreground block mb-0.5">
                  Budget quotidien recommandé
                </span>
                <span className="text-xl font-bold text-success">
                  {formatCurrency(startingDailyRate)} / jour
                </span>
                <span className="text-[10px] text-muted-foreground block mt-1">
                  sur les {period.daysRemaining} jours restants de la période
                </span>
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-2">
            {/* Indication étape obligatoire */}
            {!isStepSkippable && step < totalSteps && (
              <p className="text-center text-[11px] text-muted-foreground dark:text-neutral-600">
                Étape obligatoire - nécessaire au fonctionnement de l'application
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
                    onClick={() => {
                      handleFinish();
                      navigate('/h/guide');
                    }}
                    disabled={isSubmitting}
                    className="h-11 w-full gap-2 text-sm sm:w-auto"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Découvrir le guide</span>
                  </Button>
                  <Button
                    type="button"
                    variant="success"
                    onClick={handleFinish}
                    disabled={isSubmitting}
                    className="h-11 w-full font-bold gap-2 sm:flex-1"
                  >
                    <Check className="w-4 h-4" />
                    <span>{isSubmitting ? 'Finalisation...' : 'Entrer sur Xpense'}</span>
                  </Button>
                </>
              )}
            </div>

            {/* Bouton Passer — uniquement sur étapes optionnelles */}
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
