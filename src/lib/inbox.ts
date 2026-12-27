export const SUPPORT_FILE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf', 'text/plain', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'] as const;
export const SUPPORT_FILE_LIMIT = 5 * 1024 * 1024;
export const SUPPORT_MESSAGE_LIMIT = 4000;
export const SUPPORT_FILE_ACCEPT = SUPPORT_FILE_TYPES.join(',');
export type InboxKind = 'suggestions' | 'complaints';
export type InboxItem = { id: string; name: string | null; email: string | null; message: string; reason: string | null; createdAt: string; read: boolean };
export type SupportMessage = { id: string; fromAdmin: boolean; body: string; createdAt: string; attachment: { name: string; type: string; url: string | null } | null };
export const REASON_LABELS: Record<string, string> = { appearance: 'Appearance or preferences', accuracy: 'Answer accuracy', speed: 'Too slow or not working', features: 'Missing features', other: 'Another reason' };
export function supportFileError(file: { size: number; type: string }): string | null {
  if (!(SUPPORT_FILE_TYPES as readonly string[]).includes(file.type)) return 'Attach an image, PDF, text or Word file.';
  if (file.size <= 0) return 'The attached file is empty.';
  if (file.size > SUPPORT_FILE_LIMIT) return 'Attachments can be up to 5 MB.';
  return null;
}
export function supportMessageError(body: string, hasFile: boolean): string | null {
  if (!body.trim() && !hasFile) return 'Write a message or attach a file.';
  if (body.trim().length > SUPPORT_MESSAGE_LIMIT) return 'Messages can be up to 4,000 characters.';
  return null;
}
export function cleanFileName(name: string) {
  const cleaned = name.replace(/[\\/\u0000-\u001f]/g, '_').trim().slice(0, 150);
  return cleaned || 'attachment';
}
export function badgeText(count: number) { return count > 99 ? '99+' : String(count); }
export function isUuid(value: string) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value); }
