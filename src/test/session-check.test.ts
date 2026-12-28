import { beforeEach, describe, expect, it } from 'vitest';
import { checkSession, forgetSessionForTests, rememberSession } from '@/lib/session-check';

describe('account check when the connection drops', () => {
  beforeEach(() => forgetSessionForTests());

  it('keeps the last confirmed account when the server cannot be reached', async () => {
    const member = { id: 'member-1', name: 'Learner' };
    expect(await checkSession(async () => member)).toBe(member);
    expect(await checkSession(async () => { throw new TypeError('Failed to fetch'); })).toBe(member);
  });

  it('keeps a signed-out visitor signed out when the server cannot be reached', async () => {
    rememberSession(null);
    expect(await checkSession(async () => { throw new TypeError('Failed to fetch'); })).toBeNull();
  });

  it('still fails when no account was ever confirmed', async () => {
    await expect(checkSession(async () => { throw new TypeError('Failed to fetch'); })).rejects.toThrow('Failed to fetch');
  });

  it('does not hide an answer the server refused', async () => {
    rememberSession({ id: 'member-1' });
    await expect(checkSession(async () => { throw new Error('Sign-in is not configured yet.'); })).rejects.toThrow('not configured');
  });

  it('replaces the remembered account once the server answers again', async () => {
    rememberSession({ id: 'member-1' });
    expect(await checkSession(async () => null)).toBeNull();
    expect(await checkSession(async () => { throw new TypeError('Failed to fetch'); })).toBeNull();
  });
});
