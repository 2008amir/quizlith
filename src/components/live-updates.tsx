import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { supabase } from '@/integrations/supabase/client';
import { getLiveTopics } from '@/lib/live-updates.functions';
import { liveQueryKeys, type LiveTopic } from '@/lib/live-updates';

export function LiveUpdates({ accountId }: { accountId: string | null | undefined }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const loadTopics = useServerFn(getLiveTopics);
  useEffect(() => {
    if (accountId === undefined) return;
    let stopped = false;
    let channels: ReturnType<typeof supabase.channel>[] = [];
    let renewal: ReturnType<typeof setTimeout> | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let flush: ReturnType<typeof setTimeout> | undefined;
    const pending = new Set<LiveTopic['scope']>();
    const refresh = (scope: LiveTopic['scope']) => {
      pending.add(scope);
      if (flush) return;
      // One refetch for a burst (upload + read receipt, or several credit writes).
      flush = setTimeout(() => {
        flush = undefined;
        for (const current of pending) {
          for (const key of liveQueryKeys(current, accountId)) void queryClient.invalidateQueries({ queryKey: key });
        }
        if (pending.has('member')) void router.invalidate();
        pending.clear();
      }, 40);
    };
    const disconnect = () => {
      for (const channel of channels) void supabase.removeChannel(channel);
      channels = [];
    };
    const connect = async () => {
      try {
        const topics = await loadTopics();
        if (stopped) return;
        clearTimeout(renewal);
        disconnect();
        for (const topic of topics) {
          let subscribed = false;
          const channel = supabase.channel(topic.topic, { config: { private: true } })
            .on('broadcast', { event: 'changed' }, () => refresh(topic.scope))
            .subscribe(status => {
              if (stopped) return;
              if (status === 'SUBSCRIBED') {
                const stale = liveQueryKeys(topic.scope, accountId).some(key => queryClient.getQueriesData({ queryKey: key }).some(([queryKey]) => {
                  const state = queryClient.getQueryState(queryKey);
                  return state && state.fetchStatus !== 'fetching' && Date.now() - state.dataUpdatedAt > 10000;
                }));
                if (subscribed || stale) refresh(topic.scope);
                subscribed = true;
              } else if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') && !retry) {
                retry = setTimeout(() => { retry = undefined; if (!stopped) void connect(); }, 3000);
              }
            });
          channels.push(channel);
        }
        const expires = Math.min(...topics.map(topic => Date.parse(topic.expiresAt)));
        renewal = setTimeout(() => { if (!stopped) void connect(); }, Math.max(1000, expires - Date.now() + 100));
      } catch {
        if (!stopped && !retry) retry = setTimeout(() => { retry = undefined; void connect(); }, 5000);
      }
    };
    void connect();
    return () => {
      stopped = true;
      clearTimeout(renewal); clearTimeout(retry); clearTimeout(flush);
      disconnect();
    };
  }, [accountId, queryClient, router, loadTopics]);
  return null;
}