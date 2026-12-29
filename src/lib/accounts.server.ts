import { PROVIDERS, type Provider, type SolveInput } from './quiz';
import { solveQuestion } from './solve.server';
import { logAnswerError } from './error-log.server';
import { answerModels } from './ai-settings.server';

export class AccountError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

// Callers are the website's own server code and the installed extension, which sends the
// website's sign-in cookie. Other web pages are refused so they cannot act as the member.
export async function requireAccountDetails(request: Request): Promise<{ userId: string; email: string | null }> {
  const origin = request.headers.get('Origin');
  if (origin && !origin.startsWith('chrome-extension://')) throw new AccountError('This request is not allowed from this page.', 403);
  const { memberSession } = await import('./member-auth.server');
  let user;
  try { user = await memberSession(); }
  catch { throw new AccountError('Your account could not be checked. Please try again.', 503); }
  if (!user) throw new AccountError('Sign in to CBS Quiz Answers before requesting answers.', 401);
  await ensureProfile(user.id, user.name);
  return { userId: user.id, email: user.email };
}

export async function requireAccount(request: Request): Promise<string> {
  return (await requireAccountDetails(request)).userId;
}

// Profiles are keyed by the verified app-owned account.
export async function ensureProfile(userId: string, name?: string | null) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { error } = await supabaseAdmin.from('profiles').upsert({ id: userId, display_name: (name?.trim() || 'Learner').slice(0, 80) }, { onConflict: 'id', ignoreDuplicates: true });
  if (error) throw new AccountError('Your account could not be prepared. Please try again.', 503);
}

export async function registerBrowser(userId: string, token: string | null): Promise<string> {
  if (token !== null && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) throw new AccountError('Invalid browser identifier. Please reload the extension.', 400);
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data, error } = await supabaseAdmin.rpc('register_answer_browser', { p_user_id: userId, ...(token ? { p_browser_id: token } : {}) });
  if (error || !data) throw new AccountError('Your browser allowance could not be loaded. Please try again.', 503);
  return data;
}

export async function websiteBrowser(userId: string) {
  const { getCookie, setCookie, setResponseHeader } = await import('@tanstack/react-start/server');
  const token = await registerBrowser(userId, getCookie('cbs-browser') ?? null);
  setCookie('cbs-browser', token, { httpOnly: true, secure: true, sameSite: 'none', partitioned: true, path: '/', maxAge: 31536000 });
  setResponseHeader('Cache-Control', 'no-store');
  return token;
}

export async function accountStats(userId: string, browserId: string) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data, error } = await supabaseAdmin.rpc('browser_answer_stats', { p_user_id: userId, p_browser_id: browserId });
  if (error) throw new AccountError('Your answer allowance could not be loaded. Please try again.', 503);
  return data;
}

export async function solveForAccount(userId: string, input: SolveInput, signal: AbortSignal | undefined, browserId: string, test = false, source = 'website') {
  const trace: string[] = [];
  const failed = (message: string) => signal?.aborted ? Promise.resolve() : logAnswerError({ userId, source, stage: 'answer', message, detail: trace.join(' | '), question: input.question });
  try {
    const result = await reserveAndSolve(userId, input, signal, browserId, test, trace);
    if (!result.success) await failed(result.error);
    return result;
  } catch (error) {
    await failed(error instanceof AccountError ? error.message : 'Answer service unavailable.');
    throw error;
  }
}

async function reserveAndSolve(userId: string, input: SolveInput, signal: AbortSignal | undefined, browserId: string, test: boolean, trace: string[]) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: reservation, error } = await supabaseAdmin.rpc(test ? 'reserve_test_answer' : 'reserve_browser_answer', { p_user_id: userId, p_browser_id: browserId });
  if (error) throw new AccountError('Your answer allowance could not be checked. Please try again.', 503);
  if (!reservation) return { success: false as const, error: 'No answer credits remain. Your daily answers reset at midnight UTC. Payments are not available yet.', status: 429 };
  let completed = false;
  try {
    // Both website and extension use the saved account choice, never a stale client cache.
    const [{ data: profile, error: profileError }, models] = await Promise.all([supabaseAdmin.from('profiles').select('ai_provider').eq('id', userId).single(), answerModels()]);
    if (profileError || !profile || !PROVIDERS.includes(profile.ai_provider as Provider)) throw new AccountError('Your AI settings could not be loaded. Please retry.', 503);
    const result = await solveQuestion({ ...input, provider: profile.ai_provider as Provider }, signal, trace, models);
    if (!result.success || signal?.aborted) return result.success ? { success: false as const, error: 'This request was cancelled.', status: 499 } : result;
    const { data: finished, error: finishError } = await supabaseAdmin.rpc('complete_member_answer', { p_user_id: userId, p_request_id: reservation, p_question: input.question, p_answer: result.answer, p_explanation: result.explanation, p_provider: result.provider, p_confidence: result.confidence });
    if (finishError || !finished) throw new AccountError('The answer could not be saved. Please try again.', 503);
    completed = true;
    return { ...result, usage: await accountStats(userId, browserId) };
  } finally {
    if (!completed) await supabaseAdmin.rpc('finish_answer', { p_user_id: userId, p_request_id: reservation, p_success: false });
  }
}

export function accountCors(request: Request) {
  const origin = request.headers.get("Origin") ?? "";
  return {
  'Access-Control-Allow-Origin': origin.startsWith('chrome-extension://') ? origin : 'null',
  'Access-Control-Allow-Credentials': 'true',
  Vary: 'Origin',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-CBS-Browser',
  'Cache-Control': 'no-store',
  };
}
