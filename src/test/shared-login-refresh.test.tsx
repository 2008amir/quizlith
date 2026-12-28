import { fireEvent, render, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const mocks = vi.hoisted(() => ({ invalidate: vi.fn(), queries: vi.fn() }));
vi.mock('@tanstack/react-router', () => ({ useRouter: () => ({ invalidate: mocks.invalidate }) }));
vi.mock('@tanstack/react-query', () => ({ useQueryClient: () => ({ invalidateQueries: mocks.queries }) }));
import { SharedLogin } from '@/components/shared-login';
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.clearAllMocks(); });
describe('website account changes from the extension', () => {
  it('reloads website sign-in state for an account notice but not a preference notice', () => {
    const post = vi.spyOn(window, 'postMessage').mockImplementation(() => {});
    render(<SharedLogin accountId="member" />);
    const hello = post.mock.calls[0]?.[0] as {nonce:string};
    const message = (action: string, nonce = hello.nonce) => fireEvent(window, new MessageEvent('message', { source:window, origin:window.location.origin, data:{channel:'cbs-account-bridge',direction:'extension',nonce,action} }));
    message('ACCOUNT_CHANGED', 'incorrect'); expect(mocks.invalidate).not.toHaveBeenCalled();
    message('PREFERENCES'); expect(mocks.invalidate).not.toHaveBeenCalled();
    message('ACCOUNT_CHANGED'); expect(mocks.invalidate).toHaveBeenCalledOnce();
  });
  it('forwards sign-in and sign-out notices separately from preferences without credentials', () => {
    let changed!: (changes: object, area: string) => void;
    let receive!: (event: object) => Promise<void>;
    const post = vi.fn();
    const win = {top:null as unknown, location:{origin:'https://app.test'}, postMessage:post, addEventListener:(_name:string, handler:typeof receive) => {receive=handler;}};
    win.top = win;
    runInNewContext(readFileSync('CBS-quiz-answers/account-bridge.js','utf8'), {window:win,URL,CBS_SERVER_URL:'https://app.test',chrome:{runtime:{sendMessage:vi.fn()},storage:{local:{get:async()=>({})},onChanged:{addListener:(handler:typeof changed)=>{changed=handler;}}}}});
    void receive({source:win,origin:win.location.origin,data:{channel:'cbs-account-bridge',direction:'website',nonce:'nonce',action:'HELLO'}});
    post.mockClear(); changed({accountChangedAt:{newValue:1}},'local');
    expect(post).toHaveBeenCalledWith({channel:'cbs-account-bridge',direction:'extension',nonce:'nonce',action:'ACCOUNT_CHANGED',preferences:undefined},'https://app.test');
  });
});