import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

function focusAnswer() {
  vi.stubGlobal('CBSTheme', { subscribe: () => {} });
  vi.stubGlobal('chrome', { runtime: { onMessage: { addListener: () => {} } } });
  return new Function(`${readFileSync('CBS-quiz-answers/content.js', 'utf8')}; return cbsFocusAnswer;`)() as (box: HTMLElement) => void;
}
afterEach(() => { document.body.replaceChildren(); vi.unstubAllGlobals(); });
describe('essay entry keeps the end visible', () => {
  it('scrolls a textarea after a new line and as its answer grows', () => {
    const box = document.createElement('textarea'); document.body.append(box);
    let height = 80;
    Object.defineProperty(box, 'scrollHeight', { get: () => height });
    const focus = focusAnswer();
    box.value = '1. First line\n'; focus(box);
    expect(box.scrollTop).toBe(80);
    height = 160; box.value += '2. Next line'; focus(box);
    expect(box.scrollTop).toBe(160);
    expect(box.selectionStart).toBe(box.value.length);
    expect(box.selectionEnd).toBe(box.value.length);
    expect(document.activeElement).toBe(box);
  });
  it('also follows the end in a scrollable rich-text answer box', () => {
    const box = document.createElement('div'); box.tabIndex = 0; document.body.append(box);
    Object.defineProperty(box, 'isContentEditable', { value: true });
    Object.defineProperty(box, 'scrollHeight', { value: 300 });
    box.textContent = '1. First\n2. Second'; focusAnswer()(box);
    expect(box.scrollTop).toBe(300);
    expect(window.getSelection()?.isCollapsed).toBe(true);
    expect(document.activeElement).toBe(box);
  });
  it('keeps a single-line input end horizontally visible', () => {
    const box = document.createElement('input'); document.body.append(box);
    box.value = 'A long written answer';
    Object.defineProperty(box, 'scrollWidth', { value: 500 }); focusAnswer()(box);
    expect(box.scrollLeft).toBe(500);
    expect(box.selectionStart).toBe(box.value.length);
  });
});