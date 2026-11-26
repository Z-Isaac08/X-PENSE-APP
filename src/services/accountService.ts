import { auth, EmailAuthProvider, reauthenticateWithCredential } from '../firebase';
import { useAuthStore } from '../stores/authStore';
import { useBudgetStore } from '../stores/budgetStore';
import { useExpenseStore } from '../stores/expenseStore';
import { useFixedChargeStore } from '../stores/fixedChargeStore';
import { useIncomeStore } from '../stores/incomeStore';
import { useNotificationStore } from '../stores/notificationStore';
import { usePreferencesStore } from '../stores/preferencesStore';
import { useTransferStore } from '../stores/transferStore';

/**
 * Réinitialisation et suppression de compte (§9.1) : le travail est fait côté serveur
 * par /api/account (droits admin, suppression récursive). Le navigateur n'envoie que
 * son jeton de connexion ; l'identifiant de l'utilisateur est lu dans ce jeton.
 */

// Même convention que le chatbot : `vercel dev` sert les fonctions sur le port 3000
const API_URL = import.meta.env.DEV ? 'http://localhost:3000/api/account' : '/api/account';

export class AccountApiError extends Error {
  readonly code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.name = 'AccountApiError';
    this.code = code;
  }
}

const callAccountApi = async (action: 'reset_data' | 'delete_account', password?: string) => {
  const user = auth.currentUser;
  if (!user) throw new AccountApiError('Vous devez être connecté.');

  if (password) {
    if (!user.email) throw new AccountApiError('Compte sans adresse email.');
    try {
      await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password));
    } catch {
      throw new AccountApiError('Mot de passe incorrect.', 'wrong-password');
    }
  }

  // Jeton rafraîchi : il porte l'heure de la reconnexion (exigée pour supprimer le compte)
  const token = await user.getIdToken(true);

  let response: Response;
  try {
    response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action }),
    });
  } catch {
    throw new AccountApiError('Service indisponible. Vérifiez votre connexion puis réessayez.');
  }

  const payload = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
  if (!response.ok) {
    throw new AccountApiError(payload.error || 'La suppression a échoué.', payload.code);
  }
};

const clearLocalFinancialData = () => {
  useBudgetStore.setState({ budgets: [] });
  useExpenseStore.setState({ expenses: [] });
  useIncomeStore.setState({ incomes: [] });
  useTransferStore.setState({ transfers: [] });
  useFixedChargeStore.setState({ fixedCharges: [] });
  useNotificationStore.setState({ notifications: [] });
};

/** Efface toutes les données financières et relance l'onboarding. Le compte reste actif. */
export const resetAllData = async () => {
  await callAccountApi('reset_data');
  clearLocalFinancialData();

  const prefs = usePreferencesStore.getState();
  prefs.setInitialBalance(0);
  prefs.setFiscalMonthStart(1);
  localStorage.removeItem('pref_ledgerStartDate');
  usePreferencesStore.setState({ ledgerStartDate: undefined });
  prefs.setHasCompletedOnboarding(false);

  const { userProfile } = useAuthStore.getState();
  if (userProfile) {
    const rest = { ...userProfile };
    delete rest.initialBalance;
    delete rest.ledgerStartDate;
    delete rest.fiscalMonthStart;
    delete rest.profileType;
    useAuthStore.setState({ userProfile: { ...rest, hasCompletedOnboarding: false } });
  }
};

/** Supprime définitivement le compte et toutes ses données, puis déconnecte. */
export const deleteAccount = async (password: string) => {
  await callAccountApi('delete_account', password);
  clearLocalFinancialData();
  await useAuthStore.getState().logout();
};
