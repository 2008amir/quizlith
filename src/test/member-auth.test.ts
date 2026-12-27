import { describe, expect, it } from 'vitest';
import { newCredentialsSchema, validSessionVersion } from '@/lib/member-auth';
import { hashPassword, verifyPassword } from '@/lib/member-password.server';
describe('app-owned password accounts', () => {
  it('accepts a weak eight-character password without checking leaked-password lists', () => {
    expect(newCredentialsSchema.parse({ email: 'learner@example.test', password: '12345678' }).password).toBe('12345678');
  });
  it('keeps the required eight-character minimum', () => {
    expect(newCredentialsSchema.safeParse({ email: 'learner@example.test', password: '1234567' }).success).toBe(false);
  });
  it('stores salted hashes, checks passwords and rejects missing credentials', async () => {
    const hash = await hashPassword('12345678');
    expect(hash).not.toContain('12345678');
    expect(await hashPassword('12345678')).not.toBe(hash);
    expect(await verifyPassword('12345678', hash)).toBe(true);
    expect(await verifyPassword('abcdefgh', hash)).toBe(false);
    expect(await verifyPassword('12345678', null)).toBe(false);
  });
  it('revokes previous sessions after a password change', () => {
    expect(validSessionVersion(1, 2, false)).toBe(false);
    expect(validSessionVersion(2, 2, false)).toBe(true);
  });
  it('refuses disabled accounts even when their session version matches', () => {
    expect(validSessionVersion(2, 2, true)).toBe(false);
  });
});
