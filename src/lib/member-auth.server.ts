import { useSession, getRequestHeader, getRequestUrl, setResponseHeader } from '@tanstack/react-start/server';
import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { hashPassword, verifyPassword } from './member-password.server';
import { newCredentialsSchema, passwordSchema, validSessionVersion, type MemberUser } from './member-auth';
import { ensureProfile } from './accounts.server';

type SessionData = { memberId?: string | null; version?: number | null; migrated?: boolean };
function sessionConfig(legacy = false) {
  const password = process.env['CBS_SESSION_SECRET'];
  if (!password || password.length < 32) throw new Error('Sign-in is not configured yet.');
  const host = new URL(getRequestUrl()).hostname.toLowerCase();
  // Only previews need isolated iframe cookies. Published-site cookies must be
  // unpartitioned so the host-permitted extension uses the same session.
  const preview = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+\.(?:lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host)
    || /^project--.+-dev\.lovable\.app$/.test(host)
    || /\.(?:lovableproject\.com|lovableproject-dev\.com)$/.test(host)
    || /^live--[0-9a-f-]{36}(?:-thr[_-][a-z0-9]+)?\.[^.]+\.lovable\.app$/.test(host);
  return { name: legacy ? 'cbs-member-v1' : 'cbs-member-v2', password, maxAge: 60 * 60 * 24 * 7, cookie: { httpOnly: true, secure: true, sameSite: 'none' as const, partitioned: legacy || preview, path: '/' } };
}
export async function memberSession() {
  setResponseHeader('Cache-Control', 'private, no-store');
  const session = await useSession<SessionData>(sessionConfig());
  // Preserve existing website sign-ins on upgrade. A shared signed-out marker
  // prevents an old partitioned cookie from signing the website back in.
  if (!session.data.memberId && !session.data.migrated) {
    const old = await useSession<SessionData>(sessionConfig(true));
    if (old.data.memberId && old.data.version != null) {
      await session.update({ memberId: old.data.memberId, version: old.data.version, migrated: true });
      await old.clear();
    }
  }
  if (!session.data.memberId || session.data.version == null) return null;
  const { data, error } = await supabaseAdmin.from('member_accounts').select('id,email,display_name,session_version,disabled').eq('id', session.data.memberId).maybeSingle();
  if (error) throw new Error('Your account could not be checked. Please retry.');
  if (!data || !validSessionVersion(session.data.version, data.session_version, data.disabled)) { await session.clear(); await session.update({ memberId: null, version: null, migrated: true }); return null; }
  const seen = await supabaseAdmin.from('member_accounts').update({ last_seen_at: new Date().toISOString() }).eq('id', data.id).or(`last_seen_at.is.null,last_seen_at.lt.${new Date(Date.now() - 60000).toISOString()}`);
  if (seen.error) throw new Error('Your account activity could not be saved.');
  return { id: data.id, email: data.email, name: data.display_name } satisfies MemberUser;
}
export async function requireMember() {
  const user = await memberSession();
  if (!user) throw new Error('Sign in to your account to continue.');
  return user;
}
async function startSession(member: { id: string; session_version: number }) {
  const session = await useSession<SessionData>(sessionConfig());
  await session.clear();
  await session.update({ memberId: member.id, version: member.session_version, migrated: true });
  await (await useSession<SessionData>(sessionConfig(true))).clear();
}
export async function takePasswordAttempt(id: string) {
  const address = getRequestHeader('cf-connecting-ip') ?? 'none';
  for (const [key, limit, window] of [[`person:${id}:${address}`, 5, '15 minutes'], [`person:${id}`, 50, '1 hour']] as const) {
    const result = await supabaseAdmin.rpc('take_sign_in_attempt', { _key: key, _limit: limit, _window: window });
    if (result.error || result.data !== true) throw new Error('Too many attempts. Please try again later.');
  }
  return [`person:${id}:${address}`, `person:${id}`];
}
async function clearAttempts(keys: string[]) {
  const result = await supabaseAdmin.from('sign_in_attempts').delete().in('key', keys);
  if (result.error) throw new Error('Sign-in could not be completed. Please retry.');
}
export async function signInMember(email: string, password: string) {
  const keys = await takePasswordAttempt(email);
  const { data, error } = await supabaseAdmin.from('member_accounts').select('id,password_hash,disabled,session_version,display_name').eq('email', email).maybeSingle();
  if (error) throw new Error('Sign-in is unavailable. Please retry.');
  const correct = await verifyPassword(password, data?.password_hash ?? null);
  if (!correct || !data || data.disabled) throw new Error('Invalid email or password.');
  await clearAttempts(keys);
  await ensureProfile(data.id, data.display_name);
  await startSession(data);
  return { success: true as const };
}
export async function signUpMember(input: { email: string; password: string; name?: string | undefined }) {
  const data = newCredentialsSchema.parse(input);
  // Signup does not give admin rights; the typed email is not treated as confirmed.
  await takePasswordAttempt(`signup:${data.email}`);
  const hash = await hashPassword(data.password);
  const { data: member, error } = await supabaseAdmin.from('member_accounts').insert({ email: data.email, password_hash: hash, display_name: data.name || 'Learner' }).select('id,session_version,display_name').single();
  if (error || !member) throw new Error('This account could not be created. If you already joined, try logging in.');
  await ensureProfile(member.id, member.display_name);
  await startSession(member);
  return { success: true as const };
}
export async function signOutMember() {
  const session = await useSession<SessionData>(sessionConfig());
  await session.clear();
  await session.update({ memberId: null, version: null, migrated: true });
  await (await useSession<SessionData>(sessionConfig(true))).clear();
  return { success: true as const };
}
export async function changeMemberPassword(old: string, password: string) {
  const user = await requireMember();
  passwordSchema.parse(password);
  const keys = await takePasswordAttempt(user.email);
  const { data, error } = await supabaseAdmin.from('member_accounts').select('id,password_hash,session_version,disabled').eq('id', user.id).single();
  if (error || !data) throw new Error('Your password could not be updated.');
  if (!(await verifyPassword(old, data.password_hash)) || data.disabled) throw new Error('Invalid email or password.');
  const changed = await supabaseAdmin.rpc('replace_member_password', { _id: user.id, _version: data.session_version, _hash: await hashPassword(password) });
  if (changed.error || !changed.data) throw new Error('Your password could not be updated. Please retry.');
  await clearAttempts(keys);
  await startSession({ id: user.id, session_version: changed.data });
  return { success: true as const };
}
export async function requestMemberReset(_email: string) {
  // Never claim an email was sent when no sending domain is configured.
  throw new Error('Password reset emails are not configured yet. The site owner needs to set up the sending domain.');
}
export async function resetMemberPassword(token: string, password: string) {
  passwordSchema.parse(password);
  await takePasswordAttempt(`reset:${token.slice(0, 16)}`);
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  const tokenHash = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
  const result = await supabaseAdmin.rpc('consume_member_password_reset', { _token: tokenHash, _hash: await hashPassword(password) });
  if (result.error || !result.data) throw new Error('This password reset link is invalid or expired.');
  await signOutMember();
  return { success: true as const };
}
