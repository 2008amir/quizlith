import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { credentialsSchema, newCredentialsSchema, passwordSchema } from './member-auth';
export const getMemberSession = createServerFn({ method: 'GET' }).handler(async () => {
  const { memberSession } = await import('./member-auth.server'); return memberSession();
});
export const signIn = createServerFn({ method: 'POST' }).inputValidator(credentialsSchema).handler(async ({ data }) => {
  const { signInMember } = await import('./member-auth.server'); return signInMember(data.email, data.password);
});
export const signUp = createServerFn({ method: 'POST' }).inputValidator(newCredentialsSchema).handler(async ({ data }) => {
  const { signUpMember } = await import('./member-auth.server'); return signUpMember(data);
});
export const signOut = createServerFn({ method: 'POST' }).handler(async () => {
  const { signOutMember } = await import('./member-auth.server'); return signOutMember();
});
export const changePassword = createServerFn({ method: 'POST' }).inputValidator(z.object({ old: z.string().min(1).max(128), password: passwordSchema })).handler(async ({ data }) => {
  const { changeMemberPassword } = await import('./member-auth.server'); return changeMemberPassword(data.old, data.password);
});
export const requestReset = createServerFn({ method: 'POST' }).inputValidator(z.object({ email: z.email().max(254) })).handler(async ({ data }) => {
  const { requestMemberReset } = await import('./member-auth.server'); return requestMemberReset(data.email);
});
export const resetPassword = createServerFn({ method: 'POST' }).inputValidator(z.object({ token: z.string().regex(/^[a-f0-9]{64}$/), password: passwordSchema })).handler(async ({ data }) => {
  const { resetMemberPassword } = await import('./member-auth.server'); return resetMemberPassword(data.token, data.password);
});
