import { describe, expect, it } from 'vitest';
import { memberSessionCookie } from '@/lib/member-session-cookie';
describe('website and extension cookie sharing', () => {
  it.each(['https://bright-idea-garden-293.lovable.app', 'https://quiz.example.com', 'http://localhost:8080'])('shares the published session at %s', url => {
    expect(memberSessionCookie(url)).toMatchObject({ name: 'cbs-member-shared-v2', cookie: { httpOnly: true, secure: true, sameSite: 'none', partitioned: false, path: '/' } });
  });
  it.each(['https://id-preview--7544572a-98a6-41b0-955f-45be34d258da.lovable.app', 'https://id-preview-6--project.lovable.app', 'https://id-preview-abc123--project.lovable.app', 'https://preview--quiz.lovable.app'])('keeps iframe preview sessions separate at %s', url => {
    expect(memberSessionCookie(url)).toMatchObject({ name:'cbs-member-v1', cookie:{partitioned:true} });
  });
  it('does not classify a look-alike outside the hosting suffix as preview', () => {
    expect(memberSessionCookie('https://id-preview--quiz.lovable.app.evil.test').cookie.partitioned).toBe(false);
  });
});