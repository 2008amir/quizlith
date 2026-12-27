import { queryOptions } from '@tanstack/react-query';
import { getInboxCounts, getInbox, getSupportThreads, getAdminThread, getMemberThread, getMemberSupportUnread } from './inbox.functions';
import type { InboxKind } from './inbox';
export const inboxCountsQuery = (id: string) => queryOptions({ queryKey: ['admin', id, 'inbox-counts'], queryFn: () => getInboxCounts(), staleTime: 0, refetchInterval: 30000 });
export const inboxQuery = (id: string, kind: InboxKind, page: number) => queryOptions({ queryKey: ['admin', id, 'inbox', kind, page], queryFn: () => getInbox({ data: { kind, page } }), staleTime: 0 });
export const supportThreadsQuery = (id: string, page: number) => queryOptions({ queryKey: ['admin', id, 'support-threads', page], queryFn: () => getSupportThreads({ data: { page } }), staleTime: 0, refetchInterval: 15000 });
export const adminThreadQuery = (id: string, userId: string) => queryOptions({ queryKey: ['admin', id, 'support-thread', userId], queryFn: () => getAdminThread({ data: { userId } }), staleTime: 0, refetchInterval: 8000 });
export const memberThreadQuery = (id: string) => queryOptions({ queryKey: ['support', id, 'thread'], queryFn: () => getMemberThread(), staleTime: 0, refetchInterval: 8000 });
export const memberSupportUnreadQuery = (id: string) => queryOptions({ queryKey: ['support', id, 'unread'], queryFn: () => getMemberSupportUnread(), staleTime: 0, refetchInterval: 30000 });
