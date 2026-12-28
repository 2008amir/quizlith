import { createServerFn } from '@tanstack/react-start';

export const getLiveTopics = createServerFn({ method: 'GET' }).handler(async () => {
  const { liveTopics } = await import('./live-updates.server');
  return liveTopics();
});