// Suppression côté serveur (§9.1) : réinitialisation des données ou suppression du compte.
// Droits admin Firebase, suppression récursive (pas de limite de 500 écritures par lot),
// et aucune permission de suppression massive n'est nécessaire côté navigateur.
//
// Configuration :
// - Vercel : variable d'environnement FIREBASE_SERVICE_ACCOUNT = contenu JSON de la clé
//   (Console Firebase > Paramètres du projet > Comptes de service > Générer une clé privée).
// - Local (vercel dev) : soit la même variable dans .env.local, soit
//   GOOGLE_APPLICATION_CREDENTIALS = chemin vers le fichier JSON (jamais commité).

import { applicationDefault, cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import {
  handleAccountRequest,
  RESET_PROFILE_FIELDS,
  USER_COLLECTIONS,
} from './_lib/accountCore.js';

const getAdminApp = () => {
  if (getApps().length) return getApps()[0];
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  return initializeApp({ credential: raw ? cert(JSON.parse(raw)) : applicationDefault() });
};

const buildDeps = () => {
  const app = getAdminApp();
  const db = getFirestore(app);
  const auth = getAuth(app);

  return {
    // checkRevoked: un jeton d'une session révoquée est refusé
    verifyIdToken: token => auth.verifyIdToken(token, true),

    resetUserData: async uid => {
      for (const name of USER_COLLECTIONS) {
        await db.recursiveDelete(db.collection(`users/${uid}/${name}`));
      }
      const profileReset = Object.fromEntries(
        RESET_PROFILE_FIELDS.map(field => [field, FieldValue.delete()])
      );
      await db.doc(`users/${uid}`).set(
        { ...profileReset, hasCompletedOnboarding: false },
        { merge: true }
      );
    },

    deleteAccount: async uid => {
      // Le document et toutes ses sous-collections, puis le compte d'authentification
      await db.recursiveDelete(db.doc(`users/${uid}`));
      await auth.deleteUser(uid);
    },
  };
};

export default async function handler(req, res) {
  // En production l'app appelle /api/account sur la même origine : pas de CORS.
  // En local (vite :5173 -> vercel dev :3000), seules les origines localhost sont autorisées.
  const origin = req.headers.origin || '';
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  try {
    const result = await handleAccountRequest(
      { method: req.method, authorization: req.headers.authorization, body: req.body },
      buildDeps()
    );
    res.status(result.status).json(result.body);
  } catch (error) {
    console.error('api/account error:', error);
    res.status(500).json({ error: 'La suppression a échoué. Réessayez dans un instant.' });
  }
}
