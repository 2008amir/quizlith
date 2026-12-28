import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { memberSession } from './member-auth.server';
import { liveTopicSchema, type LiveTopic } from './live-updates';

export async function liveTopics(): Promise<LiveTopic[]> {
  // Never accept a member id or role from the browser. Both come from the
  // verified website cookie and current, server-only account records.
  const member = await memberSession();
  const publicTopic = await acquire('public', null, null);
  if (!member) return [publicTopic];
  const [account, role] = await Promise.all([
    supabaseAdmin.from('member_accounts').select('session_version,disabled').eq('id', member.id).single(),
    supabaseAdmin.from('member_roles').select('role').eq('user_id', member.id).maybeSingle(),
  ]);
  if (account.error || role.error || !account.data || account.data.disabled) throw new Error('Live updates could not be connected.');
  const topics = [publicTopic, await acquire('member', member.id, account.data.session_version)];
  if (role.data?.role === 'admin') topics.push(await acquire('admin', member.id, account.data.session_version));
  return topics;
}

async function acquire(scope: LiveTopic['scope'], owner: string | null, version: number | null) {
  const result = await supabaseAdmin.rpc('acquire_live_topic', { p_scope: scope,
    ...(owner !== null ? { p_owner: owner } : {}),
    ...(version !== null ? { p_version: version } : {}),
  });
  if (result.error) throw new Error('Live updates could not be connected.');
  return liveTopicSchema.parse(result.data);
}