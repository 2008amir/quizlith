import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';

function setup(fetchImpl: unknown) {
  const values: Record<string, unknown> = {};
  const context = {
    chrome: { extension: {}, storage: { local: {
      get: async (key: string) => ({ [key]: values[key] }),
      set: async (data: object) => Object.assign(values, data), remove: async () => {}
    } } },
    CBS_SERVER_URL: 'https://app.test',
    fetch: fetchImpl, Headers, Response, AbortController, DOMException, setTimeout, clearTimeout,
  };
  return runInNewContext(readFileSync('CBS-quiz-answers/auth-client.js', 'utf8') + '\nCBSAuth;', context) as {
    session: () => Promise<unknown>; apiFetch: (url: string, options?: object) => Promise<Response>;
  };
}
afterEach(() => vi.useRealTimers());
describe('extension request deadlines', () => {
  it('ends a stuck account count request after eight seconds', async () => {
    vi.useFakeTimers();
    const app = setup(() => new Promise(() => {}));
    const check = expect(app.apiFetch('https://app.test/api/public/account')).rejects.toThrow('took too long');
    await vi.advanceTimersByTimeAsync(8000);
    await check;
  });
  it('ends a stalled sign-in session lookup after eight seconds', async () => {
    vi.useFakeTimers();
    const app = setup(() => new Promise(() => {}));
    const check = expect(app.session()).rejects.toThrow('took too long');
    await vi.advanceTimersByTimeAsync(8000);
    await check;
  });
  it('cancels browser registration when a newer answer replaces the request', async () => {
    const app = setup(() => new Promise(() => {}));
    const controller = new AbortController();
    const check = expect(app.apiFetch('https://app.test/api/public/solve', { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
    controller.abort();
    await check;
  });
  it('bounds the response body, not only the response headers', async () => {
    vi.useFakeTimers();
    const app = setup(async () => ({ arrayBuffer: () => new Promise(() => {}) }));
    const check = expect(app.apiFetch('https://app.test/api/public/account')).rejects.toThrow('took too long');
    await vi.advanceTimersByTimeAsync(8000);
    await check;
  });
  it('registers a browser once and sends its server token with the answer', async () => {
    const fetchImpl = vi.fn(async (_url: string, _options: { headers: Headers }) => Response.json({ success: true, browserToken: 'server-token' }));
    const app = setup(fetchImpl);
    const response = await app.apiFetch('https://app.test/api/public/solve');
    expect(response.ok).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    const options = fetchImpl.mock.calls[1]?.[1] as { headers: Headers } | undefined;
    expect(options?.headers.get('X-CBS-Browser')).toBe('server-token');
  });
  it('uses the website sign-in and treats a refused request as signed out', async () => {
    const fetchImpl = vi.fn(async (_url: string, _options: { credentials: string }) => Response.json({ success: false }, { status: 401 }));
    const app = setup(fetchImpl);
    expect(await app.session()).toBeNull();
    expect(fetchImpl.mock.calls[0]?.[1].credentials).toBe('include');
  });
  it('never stores credentials or passes sign-in tokens across the page bridge', () => {
    for (const file of ['auth-client.js', 'background.js', 'popup.js', 'popup.html', 'account-bridge.js']) {
      expect(readFileSync(`CBS-quiz-answers/${file}`, 'utf8')).not.toMatch(/access_token|refresh_token/i);
    }
  });
});
