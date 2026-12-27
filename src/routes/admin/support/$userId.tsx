import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ArrowLeft, Mail } from 'lucide-react';
import { useEffect } from 'react';
import { AdminError } from '@/components/admin-layout';
import { SupportChat } from '@/components/support-chat';
import { adminThreadQuery } from '@/lib/inbox.queries';
import { sendAdminMessage } from '@/lib/inbox.functions';
import { pageHead } from '@/lib/membership';
export const Route = createFileRoute('/admin/support/$userId')({ loader: async ({ context, params }) => { const thread = await context.queryClient.ensureQueryData(adminThreadQuery(context.adminId, params.userId)); if (!thread) throw notFound(); return null; }, head: () => pageHead('Support chat', 'A support conversation with a Quizlith member.', true), component: Thread, errorComponent: AdminError, notFoundComponent: () => <div className="p-8"><p>This chat does not exist.</p><Link to="/admin/support" search={{ page: 0 }} className="mt-4 inline-block underline">Back to support</Link></div> });
function Thread() {
  const { adminId } = Route.useRouteContext(); const { userId } = Route.useParams();
  const { data } = useSuspenseQuery(adminThreadQuery(adminId, userId));
  const client = useQueryClient(); const send = useServerFn(sendAdminMessage);
  const count = data?.messages.length ?? 0;
  useEffect(() => { void client.invalidateQueries({ queryKey: ['admin', adminId, 'inbox-counts'] }); }, [client, adminId, count]);
  if (!data) return <p className="p-8">This chat does not exist.</p>;
  return (
    <>
      <Link to="/admin/support" search={{ page: 0 }} className="mb-5 inline-flex items-center gap-2 text-sm text-primary"><ArrowLeft size={16} />All support chats</Link>
      <div className="page-intro mb-6"><p className="eyebrow">CHATROOM</p><h1 className="mt-3 truncate font-display text-2xl font-bold sm:text-3xl">{data.member.name}</h1><a href={`mailto:${data.member.email}`} className="mt-3 inline-flex max-w-full items-center gap-2 text-sm text-primary underline underline-offset-4"><Mail size={14} className="shrink-0" /><span className="truncate">{data.member.email}</span></a></div>
      <SupportChat messages={data.messages} viewer="admin" fields={{ userId }} send={form => send({ data: form })} onSent={() => client.invalidateQueries({ queryKey: ['admin', adminId] })} empty="No messages in this chat yet." />
    </>
  );
}
