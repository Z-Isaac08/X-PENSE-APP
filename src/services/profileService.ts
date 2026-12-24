import { db, doc, updateDoc } from '../firebase';
import { useAuthStore } from '../stores/authStore';
import { useCurrencyStore, type CurrencyType } from '../stores/currencyStore';
import { usePreferencesStore } from '../stores/preferencesStore';

/**
 * Préférences qui vivent dans le profil Firestore (users/{uid}).
 * Le profil est relu à chaque chargement et fait foi : une préférence modifiée
 * seulement en local serait écrasée au prochain rechargement.
 */
export interface ProfilePreferences {
  currency?: CurrencyType;
  fiscalMonthStart?: number;
  initialBalance?: number;
}

export const saveProfilePreferences = async (changes: ProfilePreferences) => {
  // 1. Enregistrement dans le profil d'abord : si l'écriture échoue (hors connexion, réseau),
  //    l'interface ne montre pas un réglage qui n'a pas été sauvegardé
  const { user, userProfile } = useAuthStore.getState();
  if (user) {
    await updateDoc(doc(db, 'users', user.uid), { ...changes });
    if (userProfile) useAuthStore.setState({ userProfile: { ...userProfile, ...changes } });
  }

  // 2. Puis effet dans l'interface
  if (changes.currency !== undefined) useCurrencyStore.getState().setCurrency(changes.currency);
  const prefs = usePreferencesStore.getState();
  if (changes.fiscalMonthStart !== undefined) prefs.setFiscalMonthStart(changes.fiscalMonthStart);
  if (changes.initialBalance !== undefined) prefs.setInitialBalance(changes.initialBalance);
};
