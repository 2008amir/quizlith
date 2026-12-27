import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Check, Mail } from 'lucide-react';
import { MemberIntro } from './member-layout';
import { Button } from './ui/button';
import { inboxQuery } from '@/lib/inbox.queries';
import { markInboxItemRead } from '@/lib/inbox.functions';
import { REASON_LABELS, type InboxKind } from '@/lib/inbox';
export function AdminInbox({ adminId, kind, page, onPage, eyebrow, title, description, empty }: { adminId: string; kind: InboxKind; page: number; onPage: (page: number) => void; eyebrow: string; title: string; description: string; empty: string }) {
  const { data } = useSuspenseQuery(inboxQuery(adminId, kind, page));
  const client = useQueryClient();
  const mark = useServerFn(markInboxItemRead);
  const mutation = useMutation({ mutationFn: (id: string) => mark({ data: { kind, id } }), onSuccess: () => client.invalidateQueries({ queryKey: ['admin', adminId] }) });
  return (
    <>
      <MemberIntro eyebrow={eyebrow} title={title} description={description} />
      <div className="space-y-4">
        {data.items.map(item => (
          <article key={item.id} data-testid="inbox-item" className={`admin-card ${item.read ? 'opacity-75' : 'border-primary/40!'}`}>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">{item.name || 'Name not provided'}{!item.read && <span className="ml-3 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">New</span>}</p>
                {item.email
                  ? <a href={`mailto:${item.email}`} className="mt-1 inline-flex max-w-full items-center gap-2 text-sm text-primary underline underline-offset-4"><Mail size={14} className="shrink-0" /><span className="truncate">{item.email}</span></a>
                  : <p className="mt-1 text-sm text-muted-foreground">Email not provided</p>}
              </div>
              <time className="shrink-0 text-xs text-muted-foreground" dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
            </div>
            {item.reason && <p className="mt-4 inline-block rounded-full bg-secondary px-3 py-1 text-xs">{REASON_LABELS[item.reason] ?? item.reason}</p>}
            <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7">{item.message || 'No comment written.'}</p>
            <div className="mt-5">
              {item.read
                ? <span className="inline-flex items-center gap-2 text-xs text-muted-foreground"><Check size={14} />Read</span>
                : <Button variant="outline" disabled={mutation.isPending && mutation.variables === item.id} onClick={() => mutation.mutate(item.id)}><Check size={16} />Mark as read</Button>}
            </div>
          </article>
        ))}
        {!data.items.length && <p className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">{empty}</p>}
        {mutation.isError && <p role="alert" className="text-sm text-destructive">{mutation.error.message}</p>}
      </div>
      <div className="mt-6 flex justify-between"><Button variant="outline" disabled={page === 0} onClick={() => onPage(page - 1)}>Newer</Button><span className="self-center text-xs text-muted-foreground">Page {page + 1}</span><Button variant="outline" disabled={(page + 1) * 20 >= data.total} onClick={() => onPage(page + 1)}>Older</Button></div>
    </>
  );
}
