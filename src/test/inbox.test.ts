import { beforeEach, describe, it, expect, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ member: vi.fn(), from: vi.fn(), single: vi.fn(), rpc: vi.fn(), upload: vi.fn() }));
vi.mock('@/lib/member-auth.server', () => ({ requireMember: mocks.member, memberSession: vi.fn() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: mocks.from, rpc: mocks.rpc, storage: { from: () => ({ upload: mocks.upload }) } } }));
import { inboxCounts, inboxList, markInboxRead, supportThreads, adminThread, sendAdminSupport, sendSupport } from '@/lib/inbox.server';
import { supportFileError, supportMessageError, badgeText, cleanFileName, SUPPORT_FILE_LIMIT } from '@/lib/inbox';
const id = 'd87a7eeb-1334-424e-a32d-37eff8278159';
beforeEach(() => { vi.resetAllMocks(); mocks.member.mockResolvedValue({ id: 'verified-account' }); mocks.from.mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle: mocks.single }) }) }); });
describe('admin inbox protection', () => {
  it.each([null, { role: 'user' }])('refuses non-admins before reading messages or chats', async role => {
    mocks.single.mockResolvedValue({ data: role, error: null });
    for (const call of [() => inboxCounts(), () => inboxList('suggestions', 0), () => inboxList('complaints', 0), () => markInboxRead('suggestions', id), () => supportThreads(0), () => adminThread(id), () => sendAdminSupport(id, 'Hello', null)]) await expect(call()).rejects.toThrow('Admin access required');
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.from.mock.calls.every(c => c[0] === 'member_roles')).toBe(true);
  });
});
describe('support message rules', () => {
  it('needs a message or a file and limits the length', () => {
    expect(supportMessageError('  ', false)).toMatch(/Write a message/);
    expect(supportMessageError('', true)).toBeNull();
    expect(supportMessageError('Hello', false)).toBeNull();
    expect(supportMessageError('a'.repeat(4001), false)).toMatch(/4,000/);
  });
  it('accepts only safe file types up to 5 MB', () => {
    expect(supportFileError({ type: 'image/png', size: 1000 })).toBeNull();
    expect(supportFileError({ type: 'application/pdf', size: SUPPORT_FILE_LIMIT })).toBeNull();
    expect(supportFileError({ type: 'application/pdf', size: SUPPORT_FILE_LIMIT + 1 })).toMatch(/5 MB/);
    expect(supportFileError({ type: 'text/html', size: 10 })).toMatch(/Attach/);
    expect(supportFileError({ type: 'image/svg+xml', size: 10 })).toMatch(/Attach/);
    expect(supportFileError({ type: 'application/x-msdownload', size: 10 })).toMatch(/Attach/);
  });
  it('rejects an empty message or a refused file before storing anything', async () => {
    await expect(sendSupport({ userId: id, adminId: null, body: '   ', file: null })).rejects.toThrow('Write a message');
    await expect(sendSupport({ userId: id, adminId: null, body: 'See file', file: new File(['<b>x</b>'], 'page.html', { type: 'text/html' }) })).rejects.toThrow('Attach an image');
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it('caps notification badges and strips paths from file names', () => {
    expect(badgeText(7)).toBe('7'); expect(badgeText(250)).toBe('99+');
    expect(cleanFileName('../../secret.pdf')).toBe('.._.._secret.pdf'); expect(cleanFileName('')).toBe('attachment');
  });
});
