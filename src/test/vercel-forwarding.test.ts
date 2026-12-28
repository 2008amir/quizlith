import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
describe('Vercel without private keys', () => {
  it('forwards pages, server functions, extension APIs and assets to the same published release', () => {
    const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
    const [home, rule] = config.rewrites;
    expect(config.framework).toBeNull();
    expect(config.outputDirectory).toBe('vercel-proxy');
    // The home page needs its own rule: the catch-all alone answered 404 on Vercel for "/".
    expect(home).toEqual({ source: '/', destination: 'https://bright-idea-garden-293.lovable.app/' });
    expect(rule.source).toBe('/(.*)');
    for (const path of ['auth', '_serverFn/example', 'api/public/solve', 'assets/example.js']) {
      expect(new RegExp(`^${rule.source}$`).test(`/${path}`)).toBe(true);
      const destination = rule.destination.replace('$1', path);
      expect(new URL(destination).host).toBe('bright-idea-garden-293.lovable.app');
      expect(new URL(destination).pathname).toBe(`/${path}`);
    }
    expect(config.env).toBeUndefined();
    expect(config.buildCommand).not.toMatch(/vite|bun|npm/);
  });
});