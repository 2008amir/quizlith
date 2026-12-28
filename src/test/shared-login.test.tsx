import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
const mocks = vi.hoisted(() => ({ invalidate: vi.fn(), invalidateQueries: vi.fn() }));
vi.mock('@tanstack/react-router', () => ({ useRouter: () => ({ invalidate: mocks.invalidate }) }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: mocks.invalidateQueries }) }));
import { SharedLogin } from '@/components/shared-login';
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.clearAllMocks(); });
describe('extension sign-in changes refresh website identity', () => {
  it.each([null, 'member'])('refreshes the root session for signed-in or signed-out website state %s', accountId => {
    const post = vi.spyOn(window, 'postMessage').mockImplementation(() => {});
    render(<SharedLogin accountId={accountId} />);
    const hello = post.mock.calls[0]?.[0] as { nonce: string };
    window.dispatchEvent(new MessageEvent('message', { source: window, origin: window.location.origin, data: { channel:'cbs-account-bridge', direction:'extension', nonce:hello.nonce, action:'ACCOUNT_CHANGED' } }));
    expect(mocks.invalidate).toHaveBeenCalledOnce();
  });
  it('rejects account notices with an incorrect nonce', () => {
    vi.spyOn(window, 'postMessage').mockImplementation(() => {});
    render(<SharedLogin accountId={null} />);
    window.dispatchEvent(new MessageEvent('message', { source: window, origin: window.location.origin, data: { channel:'cbs-account-bridge', direction:'extension', nonce:'wrong', action:'ACCOUNT_CHANGED' } }));
    expect(mocks.invalidate).not.toHaveBeenCalled();
  });
  it('rechecks session when returning to the website tab', () => {
    vi.spyOn(window, 'postMessage').mockImplementation(() => {});
    render(<SharedLogin accountId={null} />);
    window.dispatchEvent(new Event('focus'));
    expect(mocks.invalidate).toHaveBeenCalledOnce();
  });
});
