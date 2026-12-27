import { createMiddleware } from '@tanstack/react-start';
export const requireMemberAuth = createMiddleware({ type: 'function' }).server(async ({ next }) => {
  const { requireMember } = await import('./member-auth.server');
  const user = await requireMember();
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return next({ context: { userId: user.id, supabase: supabaseAdmin, claims: { name: user.name } } });
});
