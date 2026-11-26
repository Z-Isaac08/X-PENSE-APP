import React from 'react';
import { useAuthStore } from '../../stores/authStore';
import { useBudgetStore } from '../../stores/budgetStore';
import { useExpenseStore } from '../../stores/expenseStore';
import { useIncomeStore } from '../../stores/incomeStore';
import { MigrationWizard } from './MigrationWizard';
import { OnboardingWizard } from './OnboardingWizard';

export const OnboardingGate: React.FC = () => {
  const { userProfile, initialized } = useAuthStore();
  const { expenses } = useExpenseStore();
  const { budgets } = useBudgetStore();
  const { incomes } = useIncomeStore();

  // Attendre que le profil Firestore soit chargé avant de décider
  if (!initialized || !userProfile) {
    return null;
  }

  // Si l'utilisateur a complété l'onboarding dans Firestore, ne rien afficher
  if (userProfile.hasCompletedOnboarding === true) {
    return null;
  }

  // Détection d'un compte existant pré-V2 :
  // Le champ hasCompletedOnboarding n'était pas défini dans son profil Firestore
  // OU l'utilisateur a déjà des dépenses/budgets/revenus enregistrés avant la V2.
  const hasExistingData = expenses.length > 0 || budgets.length > 0 || incomes.length > 0;
  const isPreV2User = userProfile.hasCompletedOnboarding === undefined || hasExistingData;

  if (isPreV2User) {
    return <MigrationWizard isOpen={true} onComplete={() => {}} />;
  }

  // Nouvel utilisateur : parcours d'onboarding complet
  return <OnboardingWizard isOpen={true} onComplete={() => {}} />;
};
