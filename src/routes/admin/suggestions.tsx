import { createFileRoute } from '@tanstack/react-router';
import { AdminError } from '@/components/admin-layout';
import { AdminInbox } from '@/components/admin-inbox';
import { inboxQuery } from '@/lib/inbox.queries';
import { pageHead } from '@/lib/membership';
export const Route = createFileRoute('/admin/suggestions')({ validateSearch: (s: Record<string, unknown>): { page?: number } => ({ page: Math.max(0, Math.floor(Number(s['page']) || 0)) }), loaderDeps: ({ search }) => ({ page: Math.min(100000, search.page ?? 0) }), loader: ({ context, deps }) => context.queryClient.ensureQueryData(inboxQuery(context.adminId, 'suggestions', deps.page)), head: () => pageHead('Admin suggestions', 'Messages sent from the Contacts page, newest first. Press an email address to reply.', true), component: Page, errorComponent: AdminError, notFoundComponent: () => <p>Page not found.</p> });
function Page() { const { adminId } = Route.useRouteContext(); const page = Math.min(100000, Route.useSearch().page ?? 0); const navigate = Route.useNavigate(); return <AdminInbox adminId={adminId} kind="suggestions" page={page} onPage={p => void navigate({ search: { page: p } })} eyebrow="IDEAS FROM YOUR USERS" title="What people are suggesting." description="Messages sent from the Contacts page, newest first. Press an email address to reply." empty="No suggestions yet." />; }
