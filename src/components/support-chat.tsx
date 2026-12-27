import { useMutation } from '@tanstack/react-query';
import { Paperclip, Send, X, FileText } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { SUPPORT_FILE_ACCEPT, SUPPORT_MESSAGE_LIMIT, supportFileError, supportMessageError, type SupportMessage } from '@/lib/inbox';
export function SupportChat({ messages, viewer, send, onSent, fields, empty }: { messages: SupportMessage[]; viewer: 'admin' | 'member'; send: (form: FormData) => Promise<unknown>; onSent: () => Promise<unknown> | void; fields?: Record<string, string>; empty: string }) {
  const [body, setBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const mutation = useMutation({ mutationFn: send, onSuccess: async () => { setBody(''); setFile(null); if (picker.current) picker.current.value = ''; await onSent(); } });
  const last = messages[messages.length - 1]?.id;
  useEffect(() => { const el = list.current; if (el) el.scrollTop = el.scrollHeight; }, [last]);
  function submit(e: FormEvent) {
    e.preventDefault();
    const error = supportMessageError(body, !!file) ?? (file ? supportFileError(file) : null);
    setProblem(error ?? '');
    if (error) return;
    const form = new FormData();
    form.set('body', body.trim());
    for (const [k, v] of Object.entries(fields ?? {})) form.set(k, v);
    if (file) form.set('file', file);
    mutation.mutate(form);
  }
  return (
    <section className="admin-card flex flex-col p-0!" aria-label="Support conversation">
      <div ref={list} role="log" aria-live="polite" className="support-log">
        {!messages.length && <p className="m-auto max-w-sm text-center text-sm leading-6 text-muted-foreground">{empty}</p>}
        {messages.map(m => {
          const mine = m.fromAdmin === (viewer === 'admin');
          return (
            <div key={m.id} data-testid="support-message" className={`support-bubble ${mine ? 'mine' : ''}`}>
              <p className="mb-1 text-[11px] font-semibold opacity-75">{mine ? 'You' : m.fromAdmin ? 'Quizlith support' : 'Member'}</p>
              {m.body && <p className="whitespace-pre-wrap break-words text-sm leading-6">{m.body}</p>}
              {m.attachment && (m.attachment.url
                ? <a href={m.attachment.url} target="_blank" rel="noopener noreferrer" className="mt-2 block">
                    {m.attachment.type.startsWith('image/') && <img src={m.attachment.url} alt={m.attachment.name} loading="lazy" className="mb-2 max-h-56 rounded-lg" />}
                    <span className="inline-flex max-w-full items-center gap-2 rounded-lg border border-current/25 px-3 py-2 text-xs font-medium"><FileText size={14} className="shrink-0" /><span className="truncate">{m.attachment.name}</span></span>
                  </a>
                : <p className="mt-2 text-xs opacity-75">{m.attachment.name} is unavailable.</p>)}
              <p className="mt-2 text-[10px] opacity-70">{new Date(m.createdAt).toLocaleString()}</p>
            </div>
          );
        })}
      </div>
      <form onSubmit={submit} className="border-t border-border p-4 sm:p-5">
        <label htmlFor="support-message" className="sr-only">Message</label>
        <Textarea id="support-message" rows={3} maxLength={SUPPORT_MESSAGE_LIMIT} placeholder="Write your message…" value={body} onChange={e => setBody(e.target.value)} />
        {file && <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"><Paperclip size={14} /><span className="min-w-0 truncate">{file.name}</span><button type="button" aria-label="Remove attachment" onClick={() => { setFile(null); if (picker.current) picker.current.value = ''; }}><X size={14} /></button></p>}
        <div className="mt-3 flex items-center justify-between gap-3">
          <div>
            <input ref={picker} id="support-file" type="file" className="sr-only" accept={SUPPORT_FILE_ACCEPT} onChange={e => { const f = e.target.files?.[0] ?? null; setProblem(f ? supportFileError(f) ?? '' : ''); setFile(f); }} />
            <Button type="button" variant="outline" onClick={() => picker.current?.click()}><Paperclip size={16} />Attach file</Button>
          </div>
          <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Sending…' : 'Send'}<Send size={16} /></Button>
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground">Images, PDF, text or Word files up to 5 MB.</p>
        {(problem || mutation.isError) && <p role="alert" className="mt-2 text-sm text-destructive">{problem || (mutation.error instanceof Error ? mutation.error.message : 'Please retry.')}</p>}
      </form>
    </section>
  );
}
