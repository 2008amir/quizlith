import { scryptAsync } from '@noble/hashes/scrypt.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';
// Pure JS scrypt is portable to the published Worker as well as the preview server.
const params = { N: 16384, r: 8, p: 5, dkLen: 32, maxmem: 20 * 1024 * 1024 };
export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `scrypt-v1$${bytesToHex(salt)}$${bytesToHex(await scryptAsync(password, salt, params))}`;
}
export async function verifyPassword(password: string, stored: string | null) {
  const parts = stored?.split('$');
  const salt = parts?.[1]; const digest = parts?.[2];
  const valid = parts?.[0] === 'scrypt-v1' && !!salt && /^[0-9a-f]{32}$/.test(salt) && !!digest && /^[0-9a-f]{64}$/.test(digest);
  // Run the same expensive check for nonexistent accounts so a fast response doesn't reveal them.
  const actual = await scryptAsync(password, hexToBytes(valid ? salt : '00000000000000000000000000000000'), params);
  const expected = hexToBytes(valid ? digest : '0000000000000000000000000000000000000000000000000000000000000000');
  let difference = 0;
  for (let i = 0; i < actual.length; i++) difference |= (actual[i] ?? 0) ^ (expected[i] ?? 0);
  return valid && difference === 0;
}
