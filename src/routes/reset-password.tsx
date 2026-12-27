import { createFileRoute, Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { resetPassword } from '@/lib/member-auth.functions';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/password-input';
import { pageHead } from '@/lib/membership';
export const Route = createFileRoute('/reset-password')({
  validateSearch: (s: Record<string, unknown>): { token?: string } => typeof s['token'] === 'string' && /^[a-f0-9]{64}$/.test(s['token']) ? { token: s['token'] } : {},
  head: () => pageHead('Reset password', 'Choose a new password for your Quizlith account.', true),
  component: ResetPassword,
});
function ResetPassword() {
  const { token } = Route.useSearch();
  const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState('');
  const reset = useServerFn(resetPassword);
  const mutation = useMutation({ mutationFn: async () => {
    if (password !== confirm) throw new Error('Passwords do not match.');
    if (!token) throw new Error('Open a valid password reset link.');
    await reset({ data: { token, password } }); setPassword(''); setConfirm('');
  } });
  function submit(event: FormEvent) { event.preventDefault(); mutation.mutate(); }
  return <main className="min-h-screen bg-background px-5 py-16 text-foreground"><div className="mx-auto max-w-md"><div className="page-intro mb-6"><p className="eyebrow">A FRESH START</p><h1 className="mt-3 font-display text-2xl font-bold">Reset your password</h1><p className="mt-3 text-sm leading-6 text-muted-foreground">Choose a new password for your study account.</p></div><section className="rounded-2xl border border-border bg-card p-6">
    {mutation.isSuccess ? <p role="status" className="mt-4">Your password has been changed. Return to the extension and log in with your new password.</p> : token ? <form onSubmit={submit} className="mt-5 space-y-4">
      <div className="space-y-2"><Label htmlFor="new-password">New password</Label><PasswordInput id="new-password" label="New password" required minLength={8} maxLength={128} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="confirm-password">Confirm new password</Label><PasswordInput id="confirm-password" label="Confirm new password" required minLength={8} maxLength={128} autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} /></div>
      <Button disabled={mutation.isPending} type="submit">{mutation.isPending ? 'Saving…' : 'Save new password'}</Button>
    </form> : <><p className="mt-4 text-sm">Open the password reset link from your email. Password reset emails need the site owner to configure the sending domain first.</p><Link to="/auth" search={{ mode: 'forgot' }} className="mt-4 inline-block text-sm underline">Forgot password?</Link></>}
    {mutation.isError && <p role="alert" className="mt-4 text-sm">{mutation.error.message}</p>}
    <Link to="/" className="mt-6 inline-block text-sm underline">Back to Quizlith</Link>
  </section></div></main>;
}
