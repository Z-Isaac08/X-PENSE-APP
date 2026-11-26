import { describe, expect, it, vi } from 'vitest';
import { handleAccountRequest, RECENT_LOGIN_MS } from './accountCore.js';

const NOW = 1_800_000_000_000;

const deps = (decoded = { uid: 'u1', auth_time: NOW / 1000 }) => ({
  verifyIdToken: vi.fn(async token => {
    if (token !== 'good') throw new Error('bad token');
    return decoded;
  }),
  resetUserData: vi.fn(async () => {}),
  deleteAccount: vi.fn(async () => {}),
});

const post = (action, authorization = 'Bearer good') => ({
  method: 'POST',
  authorization,
  body: { action },
  now: NOW,
});

describe('handleAccountRequest', () => {
  it('rejects other methods and unknown actions', async () => {
    expect((await handleAccountRequest({ method: 'GET' }, deps())).status).toBe(405);
    expect((await handleAccountRequest(post('drop_all'), deps())).status).toBe(400);
  });

  it('requires a valid Firebase ID token', async () => {
    const d = deps();
    expect((await handleAccountRequest(post('reset_data', ''), d)).status).toBe(401);
    expect((await handleAccountRequest(post('reset_data', 'Bearer bad'), d)).status).toBe(401);
    expect(d.resetUserData).not.toHaveBeenCalled();
  });

  it('resets only the caller’s data (uid from the token, never from the body)', async () => {
    const d = deps();
    const res = await handleAccountRequest(
      { ...post('reset_data'), body: { action: 'reset_data', uid: 'someone-else' } },
      d
    );
    expect(res.status).toBe(200);
    expect(d.resetUserData).toHaveBeenCalledWith('u1');
  });

  it('account deletion needs a recent login', async () => {
    const stale = deps({ uid: 'u1', auth_time: (NOW - RECENT_LOGIN_MS - 1000) / 1000 });
    const res = await handleAccountRequest(post('delete_account'), stale);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('requires-recent-login');
    expect(stale.deleteAccount).not.toHaveBeenCalled();

    const fresh = deps();
    expect((await handleAccountRequest(post('delete_account'), fresh)).status).toBe(200);
    expect(fresh.deleteAccount).toHaveBeenCalledWith('u1');
  });
});
