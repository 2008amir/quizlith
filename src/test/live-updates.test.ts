import { describe, it, expect, beforeEach, vi } from 'vitest';
import { liveQueryKeys } from '@/lib/live-updates';

const mocks = vi.hoisted(() => ({ session: vi.fn(), rpc: vi.fn(), from: vi.fn() }));
vi.mock('@/lib/member-auth.server', () => ({ memberSession: mocks.session }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { rpc: mocks.rpc, from: mocks.from } }));
import { liveTopics } from '@/lib/live-updates.server';
beforeEach(() => {
  vi.resetAllMocks();
  mocks.rpc.mockImplementation(async (_name, args) => ({ error: null, data: {
    scope: args.p_scope, topic: `quizlith-live-${'a'.repeat(64)}`, expiresAt: new Date(Date.now() + 3600000).toISOString(),
  } }));
});
function account(role: string) {
  mocks.session.mockResolvedValue({ id: 'verified-member', name: 'Learner' });
  mocks.from.mockImplementation((table: string) => ({ select: () => ({ eq: () => ({
    single: async () => ({ data: { session_version: 3, disabled: false }, error: null }),
    maybeSingle: async () => ({ data: table === 'member_roles' ? { role } : null, error: null }),
  }) }) }));
}
describe('live-update authorization and query refresh', () => {
  it('gives signed-out viewers only the public plan channel', async () => {
    mocks.session.mockResolvedValue(null);
    expect((await liveTopics()).map(t => t.scope)).toEqual(['public']);
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.rpc).toHaveBeenCalledWith('acquire_live_topic', { p_scope: 'public' });
  });
  it('gives a member only their own channel, using the verified account id and version', async () => {
    account('member');
    expect((await liveTopics()).map(t => t.scope)).toEqual(['public', 'member']);
    expect(mocks.rpc).toHaveBeenCalledWith('acquire_live_topic', { p_scope: 'member', p_owner: 'verified-member', p_version: 3 });
    expect(mocks.rpc).not.toHaveBeenCalledWith('acquire_live_topic', expect.objectContaining({ p_scope: 'admin' }));
  });
  it('gives an admin the admin channel only after reading their protected role', async () => {
    account('admin');
    expect((await liveTopics()).map(t => t.scope)).toEqual(['public', 'member', 'admin']);
    expect(mocks.from).toHaveBeenCalledWith('member_roles');
  });
  it('fails closed when role verification fails', async () => {
    account('admin');
    mocks.from.mockReturnValue({ select: () => ({ eq: () => ({ single: async () => ({ data: null, error: 'unavailable' }), maybeSingle: async () => ({ data: null, error: 'unavailable' }) }) }) });
    await expect(liveTopics()).rejects.toThrow('Live updates could not be connected.');
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });
  it('refreshes support, counts, history, usage and settings only for the current member', () => {
    expect(liveQueryKeys('member', 'learner')).toEqual(['member', 'history', 'usage', 'referrals', 'support'].map(key => [key, 'learner']));
    expect(liveQueryKeys('member', null)).toEqual([]);
  });
  it('refreshes admin information on an admin notice and only prices on public notices', () => {
    expect(liveQueryKeys('admin', 'owner')).toEqual([['admin', 'owner'], ['admin-access', 'owner'], ['billing-plans']]);
    expect(liveQueryKeys('public', null)).toEqual([['billing-plans']]);
  });
});