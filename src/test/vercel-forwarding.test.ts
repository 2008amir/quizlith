import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const LOVABLE_HOST = 'bright-idea-garden-293.lovable.app';
const LOVABLE_ORIGIN = `https://${LOVABLE_HOST}`;

describe('Vercel serves the app and sends secure work to Lovable Cloud', () => {
  const config = JSON.parse(readFileSync('vercel.json', 'utf8'));

  it('builds the app itself and ships its own pages', () => {
    expect(config.framework).toBeNull();
    expect(config.buildCommand).toBe('npm run build');
    expect(config.outputDirectory).toBe('.output/public');
    expect(config.build.env.VITE_CLIENT_ONLY).toBe('1');
  });

  it('keeps every private key out of the Vercel deployment', () => {
    expect(Object.keys(config.build.env)).toEqual(['VITE_CLIENT_ONLY']);
    expect(config.env).toBeUndefined();
  });

  it('sends server functions and extension APIs to the same published release', () => {
    const [serverFns, api, pages] = config.rewrites;
    expect(serverFns.source).toBe('/_serverFn/(.*)');
    expect(serverFns.destination).toBe(`${LOVABLE_ORIGIN}/_serverFn/$1`);
    expect(api.source).toBe('/api/(.*)');
    expect(api.destination).toBe(`${LOVABLE_ORIGIN}/api/$1`);
    expect(pages).toEqual({ source: '/(.*)', destination: '/index.html' });

    for (const path of ['/_serverFn/abc123', '/api/public/solve', '/api/public/member-auth']) {
      const rule = path.startsWith('/api/') ? api : serverFns;
      const rest = new RegExp(`^${rule.source}$`).exec(path)?.[1] ?? '';
      const target = new URL(rule.destination.replace('$1', rest));
      expect(target.host).toBe(LOVABLE_HOST);
      expect(target.pathname).toBe(path);
    }
  });

  it('renders in the browser on Vercel and on the server everywhere else', () => {
    const root = readFileSync('src/routes/__root.tsx', 'utf8');
    expect(root).toContain('ssr: import.meta.env.VITE_CLIENT_ONLY !== "1"');
  });
});
