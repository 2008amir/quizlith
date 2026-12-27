import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import { MemberIntro } from '@/components/member-layout';
import { AdminError } from '@/components/admin-layout';
import { Button } from '@/components/ui/button';
import { supportThreadsQuery } from '@/lib/inbox.queries';
import { badgeText } from '@/lib/inbox';
import { pageHead } from '@/lib/membership';
export const Route = createFileRoute('/admin/support/')({ validateSearch: (s: Record<string, unknown>): { page?: number } => ({ page: Math.max(0, Math.floor(Number(s['page']) || 0)) }), loaderDeps: ({ search }) => ({ page: Math.min(100000, search.page ?? 0) }), loader: ({ context, deps }) => context.queryClient.ensureQueryData(supportThreadsQuery(context.adminId, deps.page)), head: () => pageHead('Admin support', 'Support conversations with Quizlith members.', true), component: Support, errorComponent: AdminError, notFoundComponent: () => <p>Support not found.</p> });
function Support() {
  const { adminId } = Route.useRouteContext(); const page = Math.min(100000, Route.useSearch().page ?? 0); const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(supportThreadsQuery(adminId, page));
  return (
    <>
      <MemberIntro eyebrow="HELP YOUR MEMBERS" title="Support chats." description="Each member has their own chatroom. The most recent conversation is at the top; press one to open it." />
      <div className="space-y-3">
        {data.threads.map(t => (
          <Link key={t.user_id} to="/admin/support/$userId" params={{ userId: t.user_id }} data-testid="support-thread" className={`admin-card grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 hover:border-primary/50 ${t.unread > 0 ? 'border-primary/40!' : ''}`}>
            <div className="min-w-0">
              <p className="truncate font-semibold">{t.name}</p>
              <p className="truncate text-xs text-muted-foreground">{t.email}</p>
              <p className="mt-3 truncate text-sm text-muted-foreground">{t.last_from_admin ? 'You: ' : ''}{t.last_body || (t.last_attachment ? `Attachment: ${t.last_attachment}` : '')}</p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <div className="text-right"><time className="block text-[11px] text-muted-foreground" dateTime={t.last_at}>{new Date(t.last_at).toLocaleString()}</time>{t.unread > 0 && <span className="nav-badge mt-2 inline-grid" aria-label={`${t.unread} unread`}>{badgeText(t.unread)}</span>}</div>
              <ChevronRight size={18} className="text-muted-foreground" />
            </div>
          </Link>
        ))}
        {!data.threads.length && <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">No support chats yet. A chatroom appears here when a member sends a message.</p>}
      </div>
      <div className="mt-6 flex justify-between"><Button variant="outline" disabled={page === 0} onClick={() => void navigate({ search: { page: page - 1 } })}>Newer</Button><span className="self-center text-xs text-muted-foreground">Page {page + 1}</span><Button variant="outline" disabled={(page + 1) * 20 >= data.total} onClick={() => void navigate({ search: { page: page + 1 } })}>Older</Button></div>
    </>
  );
}
