// Logique de /api/account, sans dépendance directe à firebase-admin (testable).
// Les fichiers préfixés par « _ » dans /api ne sont pas exposés comme routes par Vercel.

/** Toutes les sous-collections d'un utilisateur : users/{uid}/<collection> */
export const USER_COLLECTIONS = [
  'budgets',
  'expenses',
  'incomes',
  'transfers',
  'fixedCharges',
  'notifications',
  'chats',
];

/** Champs du profil remis à zéro par une réinitialisation (l'onboarding est relancé). */
export const RESET_PROFILE_FIELDS = [
  'initialBalance',
  'ledgerStartDate',
  'fiscalMonthStart',
  'profileType',
];

/** Une suppression de compte exige une connexion de moins de 5 minutes. */
export const RECENT_LOGIN_MS = 5 * 60 * 1000;

const ACTIONS = new Set(['reset_data', 'delete_account']);

/**
 * @param {{ method: string, authorization?: string, body?: any, now?: number }} request
 * @param {{
 *   verifyIdToken: (token: string) => Promise<{ uid: string, auth_time: number }>,
 *   resetUserData: (uid: string) => Promise<void>,
 *   deleteAccount: (uid: string) => Promise<void>,
 * }} deps
 * @returns {Promise<{ status: number, body: Record<string, unknown> }>}
 */
export async function handleAccountRequest(request, deps) {
  if (request.method !== 'POST') {
    return { status: 405, body: { error: 'Méthode non autorisée' } };
  }

  const action = request.body?.action;
  if (!ACTIONS.has(action)) {
    return { status: 400, body: { error: 'Action inconnue' } };
  }

  const match = /^Bearer (.+)$/.exec(request.authorization || '');
  if (!match) {
    return { status: 401, body: { error: 'Authentification requise' } };
  }

  let decoded;
  try {
    decoded = await deps.verifyIdToken(match[1]);
  } catch {
    return { status: 401, body: { error: 'Session invalide ou expirée' } };
  }

  if (action === 'delete_account') {
    const now = request.now ?? Date.now();
    if (now - decoded.auth_time * 1000 > RECENT_LOGIN_MS) {
      return {
        status: 401,
        body: { error: 'Reconnexion requise', code: 'requires-recent-login' },
      };
    }
    await deps.deleteAccount(decoded.uid);
    return { status: 200, body: { ok: true } };
  }

  await deps.resetUserData(decoded.uid);
  return { status: 200, body: { ok: true } };
}
