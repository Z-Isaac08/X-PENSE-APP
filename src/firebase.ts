import { toast } from "react-toastify";
import { initializeApp } from "firebase/app";
import {
  addDoc as firestoreAddDoc,
  collection,
  deleteDoc as firestoreDeleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  updateDoc as firestoreUpdateDoc,
  setDoc as firestoreSetDoc,
  query,
  orderBy,
  limit,
  where,
} from "firebase/firestore";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  EmailAuthProvider,
  reauthenticateWithCredential,
  type User,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

/**
 * Hors connexion, Firestore garde une écriture en attente et sa promesse ne se termine
 * qu'au retour du réseau : l'app restait bloquée (bouton qui tourne sans fin).
 * Toute écriture est donc refusée tout de suite quand l'appareil est hors ligne.
 */
export class OfflineError extends Error {
  constructor() {
    super('Vous êtes hors connexion. Reconnectez-vous pour enregistrer cette modification.');
    this.name = 'OfflineError';
  }
}

export const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

const onlineOnly =
  <Args extends unknown[], R>(write: (...args: Args) => Promise<R>) =>
  (...args: Args): Promise<R> => {
    if (!isOffline()) return write(...args);
    // Message explicite, une seule fois, au-dessus des fenêtres : les écrans n'affichent
    // qu'une erreur générique (« Erreur lors de l'ajout… »)
    toast.warn('Vous êtes hors connexion : rien n’a été enregistré. Réessayez au retour du réseau.', {
      toastId: 'offline-write',
    });
    return Promise.reject(new OfflineError());
  };

const addDoc = onlineOnly(firestoreAddDoc) as typeof firestoreAddDoc;
const updateDoc = onlineOnly(firestoreUpdateDoc) as typeof firestoreUpdateDoc;
const deleteDoc = onlineOnly(firestoreDeleteDoc) as typeof firestoreDeleteDoc;
const setDoc = onlineOnly(firestoreSetDoc) as typeof firestoreSetDoc;

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

export {
  addDoc,
  collection,
  db,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  setDoc,
  query,
  orderBy,
  limit,
  where,
  auth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  EmailAuthProvider,
  reauthenticateWithCredential,
  type User,
};
