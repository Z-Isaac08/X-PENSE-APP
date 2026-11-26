import { create } from "zustand";
import {
  auth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  type User,
  db,
  doc,
  setDoc,
  getDoc,
  updateDoc,
} from "../firebase";
import { useCurrencyStore, type CurrencyType } from "./currencyStore";
import { usePreferencesStore, type ProfileType } from "./preferencesStore";

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  createdAt: string;
  hasCompletedOnboarding?: boolean;
  currency?: CurrencyType;
  fiscalMonthStart?: number;
  initialBalance?: number;
  profileType?: ProfileType;
  ledgerStartDate?: string;
}

interface AuthStore {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  initialized: boolean;
  register: (email: string, password: string, name: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  initializeAuth: () => void;
  setOnboardingCompleted: (extraData?: {
    currency?: CurrencyType;
    fiscalMonthStart?: number;
    initialBalance?: number;
    profileType?: ProfileType;
    ledgerStartDate?: string;
  }) => Promise<void>;
}

const syncPreferencesFromProfile = (profile: UserProfile | null) => {
  if (profile) {
    // 1. Devise : priorité absolue au profil Firestore
    const userCurrency = profile.currency || "FCFA";
    useCurrencyStore.getState().setCurrency(userCurrency);

    // 2. Préférences utilisateur
    // Le profil fait foi : un champ absent (compte neuf ou réinitialisé) reprend sa valeur
    // par défaut au lieu de garder une ancienne valeur en cache dans le navigateur.
    const prefs = usePreferencesStore.getState();
    prefs.setFiscalMonthStart(profile.fiscalMonthStart ?? 1);
    prefs.setInitialBalance(profile.initialBalance ?? 0);
    prefs.setProfileType(profile.profileType ?? "student");
    if (profile.ledgerStartDate !== undefined) {
      prefs.setLedgerStartDate(profile.ledgerStartDate);
    } else {
      localStorage.removeItem("pref_ledgerStartDate");
      usePreferencesStore.setState({ ledgerStartDate: undefined });
    }
    prefs.setHasCompletedOnboarding(profile.hasCompletedOnboarding === true);
  }
};

const resetLocalPreferencesOnLogout = () => {
  localStorage.removeItem("pref_hasCompletedOnboarding");
  localStorage.removeItem("currency");
  localStorage.removeItem("pref_initialBalance");
  localStorage.removeItem("pref_ledgerStartDate");
  usePreferencesStore.getState().setHasCompletedOnboarding(false);
  usePreferencesStore.getState().setInitialBalance(0);
  useCurrencyStore.getState().setCurrency("FCFA");
};

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  userProfile: null,
  loading: true,
  initialized: false,

  register: async (email: string, password: string, name: string) => {
    try {
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );
      const user = userCredential.user;

      const userProfile: UserProfile = {
        uid: user.uid,
        email: user.email || email,
        name: name,
        createdAt: new Date().toISOString(),
        hasCompletedOnboarding: false,
        currency: "FCFA",
      };

      await setDoc(doc(db, "users", user.uid), userProfile);
      syncPreferencesFromProfile(userProfile);

      set({ user, userProfile, loading: false });
    } catch (error: any) {
      console.error("Erreur lors de l'inscription:", error);
      throw new Error(error.message || "Erreur lors de l'inscription");
    }
  },

  login: async (email: string, password: string) => {
    try {
      const userCredential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );
      const user = userCredential.user;

      const userDoc = await getDoc(doc(db, "users", user.uid));
      const userProfile = userDoc.exists()
        ? (userDoc.data() as UserProfile)
        : null;

      syncPreferencesFromProfile(userProfile);

      set({ user, userProfile, loading: false });
    } catch (error: any) {
      console.error("Erreur lors de la connexion:", error);
      throw new Error(error.message || "Erreur lors de la connexion");
    }
  },

  logout: async () => {
    try {
      await signOut(auth);
      resetLocalPreferencesOnLogout();
      set({ user: null, userProfile: null, loading: false });
    } catch (error: any) {
      console.error("Erreur lors de la déconnexion:", error);
      throw new Error(error.message || "Erreur lors de la déconnexion");
    }
  },

  initializeAuth: () => {
    onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const userDoc = await getDoc(doc(db, "users", user.uid));
          const userProfile = userDoc.exists()
            ? (userDoc.data() as UserProfile)
            : null;

          syncPreferencesFromProfile(userProfile);

          set({ user, userProfile, loading: false, initialized: true });
        } catch (error) {
          console.error("Erreur lors de la récupération du profil:", error);
          set({ user, userProfile: null, loading: false, initialized: true });
        }
      } else {
        resetLocalPreferencesOnLogout();
        set({ user: null, userProfile: null, loading: false, initialized: true });
      }
    });
  },

  setOnboardingCompleted: async (extraData) => {
    const { user, userProfile } = useAuthStore.getState();
    if (!user) return;
    try {
      const updateData = {
        hasCompletedOnboarding: true,
        ...(extraData || {}),
      };
      await updateDoc(doc(db, "users", user.uid), updateData);
      set({
        userProfile: userProfile
          ? { ...userProfile, ...updateData }
          : null,
      });
    } catch (error) {
      console.error("Erreur lors de la mise à jour de l'onboarding:", error);
    }
  },
}));
