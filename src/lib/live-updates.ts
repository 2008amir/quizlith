import { z } from 'zod';

export const liveTopicSchema = z.object({
  scope: z.enum(['public', 'member', 'admin']),
  topic: z.string().regex(/^quizlith-live-[a-f0-9]{64}$/),
  expiresAt: z.string(),
});
export type LiveTopic = z.infer<typeof liveTopicSchema>;

export function liveQueryKeys(scope: LiveTopic['scope'], accountId: string | null) {
  if (scope === 'public') return [['billing-plans']];
  if (!accountId) return [];
  if (scope === 'admin') return [['admin', accountId], ['admin-access', accountId], ['billing-plans']];
  return ['member', 'history', 'usage', 'referrals', 'support'].map(key => [key, accountId]);
}