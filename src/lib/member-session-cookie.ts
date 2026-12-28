// Preview iframe cookies need their own partition; published cookies must be
// unpartitioned so Chrome extension requests use the website's same session.
export function memberSessionCookie(url: string) {
  const host = new URL(url).hostname.toLowerCase();
  const hosted = /\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host);
  const label = host.split('.')[0] ?? '';
  const preview = (hosted && (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(label) || /^project--.+-dev$/.test(label) || /^live--[0-9a-f-]{36}(?:-thr[_-][a-z0-9]+)?$/.test(label))) || /\.(lovableproject\.com|lovableproject-dev\.com)$/.test(host);
  return {
    name: preview ? 'cbs-member-v1' : 'cbs-member-shared-v2',
    cookie: { httpOnly: true, secure: true, sameSite: 'none' as const, partitioned: preview, path: '/' },
  };
}