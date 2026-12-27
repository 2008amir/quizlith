import { createFileRoute } from '@tanstack/react-router';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useEffect } from 'react';
import { MemberIntro, MemberError } from '@/components/member-layout';
import { SupportChat } from '@/components/support-chat';
import { memberThreadQuery } from '@/lib/inbox.queries';
import { sendMemberMessage } from '@/lib/inbox.functions';
import { pageHead } from '@/lib/membership';
export const Route = createFileRoute('/_member/support')({ loader: ({ context }) => context.queryClient.ensureQueryData(memberThreadQuery(context.memberId)), head: () => pageHead('Support', 'Chat with the Quizlith team about your account or answers.', true), component: Support, errorComponent: MemberError, notFoundComponent: () => <p>Support not found.</p> });
function Support() {
  const { memberId } = Route.useRouteContext();
  const { data } = useSuspenseQuery(memberThreadQuery(memberId));
  const client = useQueryClient(); const send = useServerFn(sendMemberMessage);
  const count = data.messages.length;
  useEffect(() => { void client.invalidateQueries({ queryKey: ['support', memberId, 'unread'] }); }, [client, memberId, count]);
  return (
    <>
      <MemberIntro eyebrow="WE’RE HERE TO HELP" title="Support." description="Chat privately with the Quizlith team. Attach a screenshot or file if it helps explain the problem. Please don’t share passwords." />
      <SupportChat messages={data.messages} viewer="member" send={form => send({ data: form })} onSent={() => client.invalidateQueries({ queryKey: ['support', memberId] })} empty="No messages yet. Tell us what you need help with and we’ll reply here." />
    </>
  );
}
