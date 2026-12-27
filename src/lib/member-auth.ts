import { z } from 'zod';
export const passwordSchema = z.string().min(8, 'Use at least 8 characters.').max(128, 'Use no more than 128 characters.');
export const credentialsSchema = z.object({ email: z.email().max(254).transform(value => value.trim().toLowerCase()), password: z.string().min(1).max(128), name: z.string().trim().max(80).optional() });
export const newCredentialsSchema = credentialsSchema.extend({ password: passwordSchema });
export type MemberUser = { id: string; email: string; name: string };
export function validSessionVersion(stored: number, current: number, disabled: boolean) { return !disabled && stored === current; }
