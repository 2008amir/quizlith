import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireMemberAuth } from '@/lib/member-auth.middleware';
const kind = z.enum(['suggestions', 'complaints']);
const page = z.number().int().min(0).max(100000);
function messageForm(data: unknown) {
  if (!(data instanceof FormData)) throw new Error('Your message could not be read.');
  const file = data.get('file');
  const parsed = z.object({ body: z.string().max(5000), userId: z.string().max(64) }).parse({ body: String(data.get('body') ?? ''), userId: String(data.get('userId') ?? '') });
  return { ...parsed, file: file instanceof File && file.size > 0 ? file : null };
}
export const getInboxCounts = createServerFn({ method: 'GET' }).handler(async () => { const { inboxCounts } = await import('./inbox.server'); return inboxCounts(); });
export const getInbox = createServerFn({ method: 'GET' }).inputValidator(z.object({ kind, page })).handler(async ({ data }) => { const { inboxList } = await import('./inbox.server'); return inboxList(data.kind, data.page); });
export const markInboxItemRead = createServerFn({ method: 'POST' }).inputValidator(z.object({ kind, id: z.uuid() })).handler(async ({ data }) => { const { markInboxRead } = await import('./inbox.server'); return markInboxRead(data.kind, data.id); });
export const getSupportThreads = createServerFn({ method: 'GET' }).inputValidator(z.object({ page })).handler(async ({ data }) => { const { supportThreads } = await import('./inbox.server'); return supportThreads(data.page); });
export const getAdminThread = createServerFn({ method: 'GET' }).inputValidator(z.object({ userId: z.string().max(64) })).handler(async ({ data }) => { const { adminThread } = await import('./inbox.server'); return adminThread(data.userId); });
export const sendAdminMessage = createServerFn({ method: 'POST' }).inputValidator(messageForm).handler(async ({ data }) => { const { sendAdminSupport } = await import('./inbox.server'); return sendAdminSupport(data.userId, data.body, data.file); });
export const getMemberThread = createServerFn({ method: 'GET' }).middleware([requireMemberAuth]).handler(async ({ context }) => { const { memberThread } = await import('./inbox.server'); return memberThread(context.userId); });
export const getMemberSupportUnread = createServerFn({ method: 'GET' }).middleware([requireMemberAuth]).handler(async ({ context }) => { const { memberSupportUnread } = await import('./inbox.server'); return memberSupportUnread(context.userId); });
export const sendMemberMessage = createServerFn({ method: 'POST' }).middleware([requireMemberAuth]).inputValidator(messageForm).handler(async ({ data, context }) => { const { sendSupport } = await import('./inbox.server'); return sendSupport({ userId: context.userId, adminId: null, body: data.body, file: data.file }); });
