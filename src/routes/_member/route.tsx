import { createFileRoute, redirect } from '@tanstack/react-router';
import { memberQuery } from '@/lib/member.queries';
import { MemberLayout, MemberError } from '@/components/member-layout';
export const Route = createFileRoute('/_member')({ ssr: false, beforeLoad: ({ context }) => { if (!context.session) throw redirect({ to: '/auth' }); return { memberId: context.session.id }; }, loader: ({ context }) => context.queryClient.ensureQueryData(memberQuery(context.memberId)), component: MemberLayout, errorComponent: MemberError, notFoundComponent: () => <p>Member page not found.</p>, pendingComponent: () => <p className="p-8 text-muted-foreground">Opening your study space…</p> });
