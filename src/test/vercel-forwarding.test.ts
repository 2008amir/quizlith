import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
describe('Vercel without private keys', () => {
  it('forwards pages, server functions, extension APIs and assets to the same published release', () => {
    const config = JSON.parse(readFileSync('vercel.json', 'utf8'));
    const rule = config.rewrites[0];
    expect(config.framework).toBeNull();
    expect(config.outputDirectory).toBe('vercel-proxy');
    expect(rule.source).toBe('/:path*');
    for (const path of ['', 'auth', '_serverFn/example', 'api/public/solve', 'assets/example.js']) {
      const destination = rule.destination.replace(':path*', path);
      expect(new URL(destination).host).toBe('bright-idea-garden-293.lovable.app');
      expect(new URL(destination).pathname).toBe(`/${path}`);
    }
    expect(config.env).toBeUndefined();
    expect(config.buildCommand).not.toMatch(/vite|bun|npm/);
  });
});