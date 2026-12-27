import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { requireAdmin } from './admin.server';
import { cleanFileName, isUuid, supportFileError, supportMessageError, type InboxItem, type InboxKind, type SupportMessage } from './inbox';
const BUCKET = 'support-files';
export async function inboxCounts() {
  await requireAdmin();
  const [s, c, m] = await Promise.all([
    supabaseAdmin.from('contact_submissions').select('id', { count: 'exact', head: true }).is('read_at', null),
    supabaseAdmin.from('extension_feedback').select('id', { count: 'exact', head: true }).is('read_at', null),
    supabaseAdmin.from('support_messages').select('id', { count: 'exact', head: true }).is('read_at', null).eq('from_admin', false),
  ]);
  if (s.error || c.error || m.error) throw new Error('Notifications could not be loaded.');
  return { suggestions: s.count ?? 0, complaints: c.count ?? 0, support: m.count ?? 0 };
}
export async function inboxList(kind: InboxKind, page: number): Promise<{ items: InboxItem[]; total: number }> {
  await requireAdmin();
  const from = page * 20, to = from + 19;
  if (kind === 'suggestions') {
    const r = await supabaseAdmin.from('contact_submissions').select('id,name,email,message,created_at,read_at', { count: 'exact' }).order('created_at', { ascending: false }).order('id').range(from, to);
    if (r.error) throw new Error('Suggestions could not be loaded.');
    return { total: r.count ?? 0, items: r.data.map(x => ({ id: x.id, name: x.name, email: x.email, message: x.message, reason: null, createdAt: x.created_at, read: !!x.read_at })) };
  }
  const r = await supabaseAdmin.from('extension_feedback').select('id,name,email,reason,details,created_at,read_at', { count: 'exact' }).order('created_at', { ascending: false }).order('id').range(from, to);
  if (r.error) throw new Error('Complaints could not be loaded.');
  return { total: r.count ?? 0, items: r.data.map(x => ({ id: x.id, name: x.name, email: x.email, message: x.details, reason: x.reason, createdAt: x.created_at, read: !!x.read_at })) };
}
export async function markInboxRead(kind: InboxKind, id: string) {
  await requireAdmin();
  const read_at = new Date().toISOString();
  const r = kind === 'suggestions'
    ? await supabaseAdmin.from('contact_submissions').update({ read_at }).eq('id', id).is('read_at', null)
    : await supabaseAdmin.from('extension_feedback').update({ read_at }).eq('id', id).is('read_at', null);
  if (r.error) throw new Error('The message could not be marked as read.');
  return { success: true };
}
export async function supportThreads(page: number) {
  await requireAdmin();
  const { data, error } = await supabaseAdmin.rpc('admin_support_threads', { p_page: page });
  if (error) throw new Error('Support chats could not be loaded.');
  return { threads: data, total: data[0]?.total ?? 0 };
}
async function loadMessages(userId: string, viewerIsAdmin: boolean): Promise<SupportMessage[]> {
  const { data, error } = await supabaseAdmin.from('support_messages').select('id,from_admin,body,attachment_path,attachment_name,attachment_type,created_at').eq('user_id', userId).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(200);
  if (error) throw new Error('Messages could not be loaded.');
  const paths = data.flatMap(m => (m.attachment_path ? [m.attachment_path] : []));
  const urls = new Map<string, string>();
  if (paths.length) {
    const signed = await supabaseAdmin.storage.from(BUCKET).createSignedUrls(paths, 3600);
    if (signed.error) throw new Error('Attachments could not be loaded.');
    for (const s of signed.data) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }
  const read = await supabaseAdmin.from('support_messages').update({ read_at: new Date().toISOString() }).eq('user_id', userId).eq('from_admin', !viewerIsAdmin).is('read_at', null);
  if (read.error) throw new Error('Messages could not be updated.');
  return data.reverse().map(m => ({ id: m.id, fromAdmin: m.from_admin, body: m.body, createdAt: m.created_at, attachment: m.attachment_path ? { name: m.attachment_name ?? 'attachment', type: m.attachment_type ?? '', url: urls.get(m.attachment_path) ?? null } : null }));
}
export async function adminThread(userId: string) {
  await requireAdmin();
  if (!isUuid(userId)) return null;
  const member = await supabaseAdmin.from('member_accounts').select('id,email,display_name').eq('id', userId).maybeSingle();
  if (member.error) throw new Error('The member could not be loaded.');
  if (!member.data) return null;
  return { member: { id: member.data.id, email: member.data.email, name: member.data.display_name }, messages: await loadMessages(userId, true) };
}
export async function memberThread(userId: string) { return { messages: await loadMessages(userId, false) }; }
export async function memberSupportUnread(userId: string) {
  const { count, error } = await supabaseAdmin.from('support_messages').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('from_admin', true).is('read_at', null);
  if (error) throw new Error('Support notifications could not be loaded.');
  return { unread: count ?? 0 };
}
export async function sendSupport(input: { userId: string; adminId: string | null; body: string; file: File | null }) {
  const body = input.body.trim();
  const problem = supportMessageError(body, !!input.file) ?? (input.file ? supportFileError(input.file) : null);
  if (problem) throw new Error(problem);
  let path: string | null = null;
  if (input.file) {
    path = `${input.userId}/${crypto.randomUUID()}`;
    const up = await supabaseAdmin.storage.from(BUCKET).upload(path, input.file, { contentType: input.file.type });
    if (up.error) throw new Error('The attachment could not be uploaded.');
  }
  const { error } = await supabaseAdmin.from('support_messages').insert({ user_id: input.userId, from_admin: input.adminId !== null, admin_id: input.adminId, body, attachment_path: path, attachment_name: input.file ? cleanFileName(input.file.name) : null, attachment_type: input.file?.type ?? null, attachment_size: input.file?.size ?? null });
  if (error) {
    if (path) await supabaseAdmin.storage.from(BUCKET).remove([path]);
    throw new Error('Your message could not be sent. Please retry.');
  }
  return { success: true };
}
export async function sendAdminSupport(userId: string, body: string, file: File | null) {
  const admin = await requireAdmin();
  if (!isUuid(userId)) throw new Error('This member no longer exists.');
  const member = await supabaseAdmin.from('member_accounts').select('id').eq('id', userId).maybeSingle();
  if (member.error || !member.data) throw new Error('This member no longer exists.');
  return sendSupport({ userId: member.data.id, adminId: admin.id, body, file });
}
