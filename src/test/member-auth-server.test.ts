import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ url: vi.fn(), rpc: vi.fn(), from: vi.fn(), useSession: vi.fn(), header: vi.fn(), verify: vi.fn(), hash: vi.fn(), profile: vi.fn(), clear: vi.fn(), update: vi.fn(), select: vi.fn(), single: vi.fn(), maybeSingle: vi.fn(), remove: vi.fn(), in: vi.fn() }));
vi.mock('@tanstack/react-start/server', () => ({ useSession: mock.useSession, getRequestHeader: mock.header, getRequestUrl: mock.url, setResponseHeader: vi.fn() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { rpc: mock.rpc, from: mock.from } }));
vi.mock('@/lib/member-password.server', () => ({ verifyPassword: mock.verify, hashPassword: mock.hash }));
vi.mock('@/lib/accounts.server', () => ({ ensureProfile: mock.profile }));
import { memberSession, signInMember, signOutMember, takePasswordAttempt } from '@/lib/member-auth.server';
beforeEach(() => {
  vi.resetAllMocks();
  process.env['CBS_SESSION_SECRET'] = 'test-session-secret-only-for-unit-test-12345678';
  mock.url.mockReturnValue(new URL('https://bright-idea-garden-293.lovable.app'));
  mock.header.mockReturnValue('address'); mock.rpc.mockResolvedValue({ data: true, error: null });
  mock.from.mockReturnValue({ select: mock.select, delete: mock.remove });
  mock.select.mockReturnValue({ eq: () => ({ single: mock.single, maybeSingle: mock.maybeSingle }) });
  mock.remove.mockReturnValue({ in: mock.in }); mock.in.mockResolvedValue({ error: null });
  mock.useSession.mockResolvedValue({ data: {}, clear: mock.clear, update: mock.update });
});
describe('server-owned sign-in checks', () => {
  it('takes an atomic five-per-fifteen-minute attempt and fifty-per-hour attempt', async () => {
    await takePasswordAttempt('learner');
    expect(mock.rpc.mock.calls).toEqual([
      ['take_sign_in_attempt', { _key: 'person:learner:address', _limit: 5, _window: '15 minutes' }],
      ['take_sign_in_attempt', { _key: 'person:learner', _limit: 50, _window: '1 hour' }],
    ]);
  });
  it('refuses blocked attempts before reading any stored password', async () => {
    mock.rpc.mockResolvedValueOnce({ data: false, error: null });
    await expect(signInMember('learner@example.test','12345678')).rejects.toThrow('Too many attempts');
    expect(mock.from).not.toHaveBeenCalled(); expect(mock.verify).not.toHaveBeenCalled();
    expect(mock.rpc).toHaveBeenCalledTimes(1);
  });
  it('fails closed when the attempt check fails', async () => {
    mock.rpc.mockResolvedValueOnce({ data: null, error: { message: 'unavailable' } });
    await expect(takePasswordAttempt('learner')).rejects.toThrow('Too many attempts');
  });
  it('gives an incorrect password and nonexistent account the same response', async () => {
    mock.maybeSingle.mockResolvedValueOnce({ data: null, error: null }).mockResolvedValueOnce({ data: { id:'member', password_hash:'hash',disabled:false }, error:null });
    mock.verify.mockResolvedValue(false);
    await expect(signInMember('unknown@example.test','12345678')).rejects.toThrow('Invalid email or password.');
    await expect(signInMember('learner@example.test','wrongpass')).rejects.toThrow('Invalid email or password.');
    expect(mock.clear).not.toHaveBeenCalled(); expect(mock.in).not.toHaveBeenCalled();
  });
  it('clears successful attempts and issues a cookie only for the verified member', async () => {
    mock.maybeSingle.mockResolvedValue({ data: { id:'verified',password_hash:'hash',disabled:false,session_version:3,display_name:'Learner' },error:null });
    mock.verify.mockResolvedValue(true);
    await signInMember('learner@example.test','12345678');
    expect(mock.in).toHaveBeenCalledWith('key',['person:learner@example.test:address','person:learner@example.test']);
    expect(mock.update).toHaveBeenCalledWith({ memberId:'verified',version:3,migrated:true });
    expect(mock.useSession).toHaveBeenCalledWith(expect.objectContaining({ cookie: expect.objectContaining({ httpOnly:true,secure:true,sameSite:'none',partitioned:false }) }));
  });
  it('records last app use only after the current session is verified', async () => {
    mock.useSession.mockResolvedValue({ data: {memberId:'member',version:2},clear:mock.clear });
    mock.maybeSingle.mockResolvedValue({ data: { id:'member',email:'member@example.test',display_name:'Member',session_version:2,disabled:false },error:null });
    const activity = vi.fn().mockResolvedValue({error:null});
    const update = vi.fn().mockReturnValue({eq:()=>({or:activity})});
    mock.from.mockReturnValueOnce({ select: mock.select }).mockReturnValueOnce({update});
    expect(await memberSession()).toEqual({id:'member',email:'member@example.test',name:'Member'});
    expect(update).toHaveBeenCalledWith({last_seen_at:expect.any(String)});
    expect(activity).toHaveBeenCalledWith(expect.stringContaining('last_seen_at.is.null,last_seen_at.lt.'));
  });
  it('rejects an old password version and clears the old session', async () => {
    mock.useSession.mockResolvedValue({ data: {memberId:'member',version:1},clear:mock.clear,update:mock.update });
    mock.maybeSingle.mockResolvedValue({ data: { id:'member',session_version:2,disabled:false },error:null });
    expect(await memberSession()).toBeNull(); expect(mock.clear).toHaveBeenCalled(); expect(mock.from).toHaveBeenCalledTimes(1);
  });
});

describe('shared encrypted member cookie', () => {
  it('keeps a shared signed-out marker so an old cookie cannot restore sign-in', async () => {
    await signOutMember();
    expect(mock.update).toHaveBeenCalledWith({ memberId: null, version: null, migrated: true });
    expect(mock.useSession).toHaveBeenCalledWith(expect.objectContaining({ name: 'cbs-member-v2', cookie: expect.objectContaining({partitioned:false}) }));
    expect(mock.useSession).toHaveBeenCalledWith(expect.objectContaining({ name: 'cbs-member-v1', cookie: expect.objectContaining({partitioned:true}) }));
  });
  it('does not read the legacy cookie after shared sign-out', async () => {
    mock.useSession.mockResolvedValue({data:{memberId:null,version:null,migrated:true},clear:mock.clear,update:mock.update});
    expect(await memberSession()).toBeNull();
    expect(mock.useSession).toHaveBeenCalledTimes(1);
    expect(mock.from).not.toHaveBeenCalled();
  });
  it('migrates an existing website session and verifies its account version', async () => {
    const shared = {data:{} as {memberId?:string;version?:number;migrated?:boolean},clear:mock.clear,update:vi.fn(async (data) => {Object.assign(shared.data,data);})};
    const old = {data:{memberId:'member',version:2},clear:vi.fn()};
    mock.useSession.mockResolvedValueOnce(shared).mockResolvedValueOnce(old);
    mock.maybeSingle.mockResolvedValue({data:{id:'member',email:'member@example.test',display_name:'Member',session_version:2,disabled:false},error:null});
    mock.from.mockReturnValueOnce({select:mock.select}).mockReturnValueOnce({update:()=>({eq:()=>({or:async()=>({error:null})})})});
    expect(await memberSession()).toMatchObject({id:'member'});
    expect(shared.update).toHaveBeenCalledWith({memberId:'member',version:2,migrated:true});
    expect(old.clear).toHaveBeenCalledOnce();
  });
});

it.each(['https://id-preview--example.lovable.app', 'https://id-preview-6--example.lovable.app', 'https://preview-abcd--example.lovable.app'])('keeps iframe sessions partitioned at %s', async url => {
  mock.url.mockReturnValue(new URL(url)); await signOutMember();
  expect(mock.useSession).toHaveBeenCalledWith(expect.objectContaining({name:'cbs-member-v2',cookie:expect.objectContaining({partitioned:true})}));
});
