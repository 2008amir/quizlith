// The admin error log: written only by the server, read only by verified admins.
import { supabaseAdmin } from '@/integrations/supabase/client.server';

export type ErrorEntry = { userId: string | null; source: string; stage: string; message: string; detail?: string; question?: string; pageHost?: string; extensionVersion?: string };

// Logging must never turn a failed answer into a second failure, so it never throws.
export async function logAnswerError(entry: ErrorEntry): Promise<void> {
  try {
    const { error } = await supabaseAdmin.from('answer_errors').insert({
      user_id: entry.userId,
      source: entry.source.slice(0, 40),
      stage: entry.stage.slice(0, 40),
      message: entry.message.slice(0, 500),
      detail: (entry.detail ?? '').slice(0, 1000),
      question: (entry.question ?? '').slice(0, 300),
      page_host: (entry.pageHost ?? '').slice(0, 200),
      extension_version: (entry.extensionVersion ?? '').slice(0, 20),
    });
    if (error) console.error('Error log entry was not saved:', error.message);
  } catch (error) {
    console.error('Error log entry was not saved:', error);
  }
}

const PAGE_SIZE = 30;

export async function adminErrors(page: number) {
  const { requireAdmin } = await import('./admin.server');
  await requireAdmin();
  const { data, error, count } = await supabaseAdmin
    .from('answer_errors')
    .select('id,created_at,user_id,source,stage,message,detail,question,page_host,extension_version', { count: 'exact' })
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
  if (error) throw new Error('The error log could not be loaded.');
  const ids = [...new Set(data.map((row) => row.user_id).filter((id): id is string => !!id))];
  const emails = new Map<string, string>();
  if (ids.length) {
    const accounts = await supabaseAdmin.from('member_accounts').select('id,email').in('id', ids);
    for (const account of accounts.data ?? []) emails.set(account.id, account.email);
  }
  return {
    total: count ?? 0,
    pageSize: PAGE_SIZE,
    errors: data.map((row) => ({ ...row, email: row.user_id ? emails.get(row.user_id) ?? 'Removed account' : 'Unknown' })),
  };
}
