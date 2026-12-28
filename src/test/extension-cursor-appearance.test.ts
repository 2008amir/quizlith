import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

function cursorHelpers() {
  vi.stubGlobal('CBSTheme', { subscribe: () => {} });
  vi.stubGlobal('chrome', { runtime: { onMessage: { addListener: () => {} } } });
  return new Function(`${readFileSync('CBS-quiz-answers/content.js', 'utf8')}; return { read: cbsPageCursor, render: cbsRenderCursor, release: cbsReleasePointer };`)() as {
    read: (x: number, y: number, fallback: Element) => string;
    render: (pointer: HTMLElement, cursor: string) => void;
    release: () => void;
  };
}
afterEach(() => {
  document.body.replaceChildren();
  document.getElementById('quizlith-pointer-style')?.remove();
  vi.restoreAllMocks(); vi.unstubAllGlobals();
});
describe('moving cursor follows page appearance', () => {
  it.each(['pointer', 'not-allowed', 'text', 'none', 'crosshair'])('uses the page %s cursor, not the hiding rule', cursor => {
    const target = document.createElement('button'); document.body.append(target);
    const hide = document.createElement('style'); hide.id = 'quizlith-pointer-style'; hide.media = 'all'; document.head.append(hide);
    vi.spyOn(window, 'getComputedStyle').mockImplementation(() => {
      expect(hide.media).toBe('not all');
      return { cursor } as CSSStyleDeclaration;
    });
    const helper = cursorHelpers(), pointer = document.createElement('div');
    helper.render(pointer, helper.read(20, 20, target));
    expect(pointer.dataset['cursor']).toBe(cursor);
    expect(hide.media).toBe('all');
    expect(pointer.style.display).toBe(cursor === 'none' ? 'none' : 'block');
    if (cursor === 'text') expect(pointer.innerHTML).toContain('M12 4v16');
    if (cursor === 'pointer') expect(pointer.innerHTML).toContain('M9 12V3');
    if (cursor === 'not-allowed') expect(pointer.querySelector('circle')).not.toBeNull();
  });
  it('changes artwork as the cursor crosses page surfaces', () => {
    const helper = cursorHelpers(), pointer = document.createElement('div');
    helper.render(pointer, 'pointer'); const hand = pointer.innerHTML;
    helper.render(pointer, 'text'); expect(pointer.innerHTML).not.toBe(hand);
    helper.render(pointer, 'not-allowed'); expect(pointer.querySelector('circle')).not.toBeNull();
  });
  it('preserves a custom page cursor image and hotspot', () => {
    const pointer = document.createElement('div');
    cursorHelpers().render(pointer, 'url("https://example.com/cursor.png") 7 11, pointer');
    expect(pointer.style.backgroundImage).toContain('https://example.com/cursor.png');
    expect(pointer.style.marginLeft).toBe('-7px'); expect(pointer.style.marginTop).toBe('-11px');
    expect(pointer.querySelector('svg')).toBeNull();
  });
  it.each(['<a href="/">Next</a>', '<textarea></textarea>'])('resolves browser auto cursors for %s', html => {
    document.body.innerHTML = html;
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({ cursor: 'auto' } as CSSStyleDeclaration);
    expect(cursorHelpers().read(0, 0, document.body.firstElementChild!)).toBe(html.startsWith('<a') ? 'pointer' : 'text');
  });
});