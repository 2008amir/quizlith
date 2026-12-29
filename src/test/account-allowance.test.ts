import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), getSession: vi.fn(), upsert: vi.fn(), solve: vi.fn(), profile: vi.fn() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { rpc: mocks.rpc, from: () => ({ upsert: mocks.upsert, select: () => ({ eq: () => ({ single: mocks.profile }) }) }) } }));
vi.mock('@/lib/member-auth.server', () => ({ memberSession: mocks.getSession }));
vi.mock('@/lib/solve.server', () => ({ solveQuestion: mocks.solve }));
import { requireAccount, solveForAccount, registerBrowser, accountStats, accountCors } from '@/lib/accounts.server';
const input = { question: 'Which planet is red?', options: ['A. Venus', 'B. Mars'], type: 'multiple_choice', provider: 'gemini' as const, brief: true };
beforeEach(() => { vi.resetAllMocks(); mocks.upsert.mockResolvedValue({ error: null }); mocks.profile.mockResolvedValue({ data: { ai_provider: 'gemini' }, error: null }); mocks.getSession.mockResolvedValue(null); });
describe('account-gated answers', () => {
  it('rejects unsigned requests before calling the answer provider', async () => {
    await expect(requireAccount(new Request('https://example.test'))).rejects.toMatchObject({ status: 401 });
    expect(mocks.solve).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it('uses the verified account, never a client supplied user ID', async () => {
    mocks.getSession.mockResolvedValue({ id: 'verified-user', name: 'Ada' });
    expect(await requireAccount(new Request('https://example.test', { headers: { 'X-User-Id': 'someone-else' } }))).toBe('verified-user');
    expect(mocks.upsert).toHaveBeenCalledWith({ id: 'verified-user', display_name: 'Ada' }, { onConflict: 'id', ignoreDuplicates: true });
  });
  it('refuses other web pages that try to act as a signed-in member', async () => {
    mocks.getSession.mockResolvedValue({ id: 'verified-user' });
    await expect(requireAccount(new Request('https://example.test', { headers: { Origin: 'https://quiz.test' } }))).rejects.toMatchObject({ status: 403 });
    expect(mocks.getSession).not.toHaveBeenCalled();
  });
  it('accepts the installed extension', async () => {
    mocks.getSession.mockResolvedValue({ id: 'verified-user' });
    expect(await requireAccount(new Request('https://example.test', { headers: { Origin: 'chrome-extension://abcdefgh' } }))).toBe('verified-user');
  });
  it('blocks the sixteenth answer without calling AI', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    expect(await solveForAccount('user', input, undefined, 'browser')).toMatchObject({ success: false, status: 429 });
    expect(mocks.solve).not.toHaveBeenCalled();
    expect(mocks.rpc).toHaveBeenCalledWith('reserve_browser_answer', { p_user_id: 'user', p_browser_id: 'browser' });
  });
  it('returns failed answers to the allowance', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: 'reservation', error: null }).mockResolvedValue({ data: true, error: null });
    mocks.solve.mockResolvedValue({ success: false, error: 'Provider unavailable' });
    expect(await solveForAccount('user', input, undefined, 'browser')).toMatchObject({ success: false });
    expect(mocks.rpc).toHaveBeenLastCalledWith('finish_answer', { p_user_id: 'user', p_request_id: 'reservation', p_success: false });
  });
  it('counts a successful answer exactly once and returns updated totals', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: 'reservation', error: null }).mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ data: { remaining: 14, today: 1, total: 1 }, error: null });
    mocks.solve.mockResolvedValue({ success: true, answer: 'B. Mars', explanation: '', confidence: 'High', provider: 'gemini' });
    expect(await solveForAccount('user', input, undefined, 'browser')).toMatchObject({ success: true, usage: { remaining: 14, today: 1, total: 1 } });
    expect(mocks.rpc.mock.calls.filter(call => call[0] === 'complete_member_answer')).toHaveLength(1);
  });
  it('does not count an answer cancelled while the provider was working', async () => {
    const controller = new AbortController();
    mocks.rpc.mockResolvedValueOnce({ data: 'reservation', error: null }).mockResolvedValue({ data: true, error: null });
    mocks.solve.mockImplementation(async () => { controller.abort(); return { success: true, answer: 'B. Mars' }; });
    expect(await solveForAccount('user', input, controller.signal, 'browser')).toMatchObject({ success: false });
    expect(mocks.rpc).toHaveBeenLastCalledWith('finish_answer', { p_user_id: 'user', p_request_id: 'reservation', p_success: false });
  });
});

describe('server-owned browser allowance', () => {
  it('rejects made-up malformed browser identifiers before reaching storage', async () => {
    await expect(registerBrowser('user', 'fake-browser')).rejects.toMatchObject({ status: 400 });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('loads a newly signed-in account with the same server-issued browser identifier', async () => {
    const token = '9c0658bd-aa9f-446c-ae40-a1440f00904f';
    mocks.rpc.mockResolvedValueOnce({ data: token, error: null }).mockResolvedValueOnce({ data: {remaining: 0, today: 0, total: 0}, error: null });
    expect(await registerBrowser('new-user', token)).toBe(token);
    expect(await accountStats('new-user', token)).toEqual({remaining: 0, today: 0, total: 0});
    expect(mocks.rpc).toHaveBeenLastCalledWith('browser_answer_stats', {p_user_id: 'new-user', p_browser_id: token});
  });
});

describe('extension cookie access', () => {
  it('allows cookie requests only for an extension origin', () => {
    expect(accountCors(new Request('https://app.test', { headers: { Origin: 'chrome-extension://installed' } }))).toMatchObject({ 'Access-Control-Allow-Origin': 'chrome-extension://installed', 'Access-Control-Allow-Credentials': 'true' });
    expect(accountCors(new Request('https://app.test', { headers: { Origin: 'https://quiz.test' } }))['Access-Control-Allow-Origin']).toBe('null');
  });
});

describe('website-owned model and shared answer history', () => {
  it.each([false, true])('uses the saved website choice instead of the caller choice (website test: %s)', async test => {
    mocks.profile.mockResolvedValue({ data: { ai_provider: 'groq' }, error: null });
    mocks.rpc.mockResolvedValueOnce({ data: 'reservation', error: null }).mockResolvedValue({ data: true, error: null });
    mocks.solve.mockResolvedValue({ success: true, answer: 'B. Mars', explanation: 'Mars has oxidized iron.', confidence: 'High', provider: 'groq' });
    await solveForAccount('user', input, undefined, 'browser', test);
    expect(mocks.solve).toHaveBeenCalledWith({ ...input, provider: 'groq' }, undefined, [], { essay: 'gemini-3.5-flash-lite', mcq: 'gemini-decision-2' });
    expect(mocks.rpc).toHaveBeenCalledWith('complete_member_answer', { p_user_id: 'user', p_request_id: 'reservation', p_question: input.question, p_answer: 'B. Mars', p_explanation: 'Mars has oxidized iron.', p_provider: 'groq', p_confidence: 'High' });
  });
  it('does not generate with a stale client model when the saved choice is unavailable', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: 'reservation', error: null }).mockResolvedValue({ data: true, error: null });
    mocks.profile.mockResolvedValue({ data: null, error: { message: 'unavailable' } });
    await expect(solveForAccount('user', input, undefined, 'browser')).rejects.toMatchObject({ status: 503 });
    expect(mocks.solve).not.toHaveBeenCalled();
    expect(mocks.rpc).toHaveBeenLastCalledWith('finish_answer', { p_user_id: 'user', p_request_id: 'reservation', p_success: false });
  });
});
