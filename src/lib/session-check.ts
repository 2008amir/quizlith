// The last account the server confirmed in this browser tab. `undefined` means nothing confirmed yet.
let known: unknown;
let hasKnown = false;

export function rememberSession<T>(session: T): void {
  known = session;
  hasKnown = true;
}

/**
 * Asks the server who is signed in. When the browser cannot reach the server at all
 * (a dropped connection, a restart), keep showing the page with the last confirmed
 * account instead of replacing it with the error screen. Every private read is still
 * verified by the server, so a stale value here grants nothing.
 */
export async function checkSession<T>(load: () => Promise<T>): Promise<T> {
  try {
    const session = await load();
    rememberSession(session);
    return session;
  } catch (error) {
    // Browsers report an unreachable server as a TypeError; server refusals are not swallowed.
    if (typeof window !== 'undefined' && hasKnown && error instanceof TypeError) return known as T;
    throw error;
  }
}

export function forgetSessionForTests(): void {
  known = undefined;
  hasKnown = false;
}
