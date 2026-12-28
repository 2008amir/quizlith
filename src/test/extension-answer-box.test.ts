import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Message = { action: string; result?: Record<string, unknown> };
beforeEach(() => { HTMLElement.prototype.scrollIntoView = vi.fn(); HTMLElement.prototype.animate = vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }) as unknown as Animation); });
afterEach(() => { document.documentElement.querySelector('#cbs-floating-panel')?.remove(); document.documentElement.querySelector('#cbs-panel-style')?.remove(); document.body.innerHTML = ''; vi.unstubAllGlobals(); vi.restoreAllMocks(); });

function extension(saved: Record<string, boolean>) {
  let listener: (message: Message, sender: unknown, respond: (value: unknown) => void) => unknown = () => {};
  vi.stubGlobal('CBSTheme', { subscribe: () => {}, apply: () => {} });
  vi.stubGlobal('chrome', {
    runtime: { onMessage: { addListener: (handler: typeof listener) => { listener = handler; } } },
    storage: { local: { get: () => Promise.resolve(saved), set: () => Promise.resolve() }, onChanged: { addListener: () => {} } },
  });
  const source = readFileSync('CBS-quiz-answers/answer-match.js', 'utf8') + '\n' + readFileSync('CBS-quiz-answers/content.js', 'utf8');
  const app = new Function(`${source}; return { analyzePage, saved: () => cbsSavedAnswers.size, prefs: cbsPrefs };`)() as { analyzePage: () => { success: boolean; question: string; questionKey?: string; questionNumber?: string; options: string[] }; saved: () => number; prefs: Record<string, boolean> };
  return { ...app, send: (result: Record<string, unknown>) => { listener({ action: 'SHOW_ANSWER_PANEL', result }, {}, () => {}); } };
}
const panel = () => document.documentElement.querySelector('#cbs-floating-panel');
const several = '<section><h2>Question 1</h2><p>Which planet is red?</p><label><input type="radio" name="q1" value="A">A. Earth</label><label><input type="radio" name="q1" value="B">B. Mars</label></section><section><h2>Question 2</h2><p>Which planet is largest?</p><label><input type="radio" name="q2" value="A">A. Jupiter</label><label><input type="radio" name="q2" value="B">B. Venus</label></section><section><h2>Question 3</h2><p>Which planet has rings?</p><label><input type="radio" name="q3" value="A">A. Saturn</label><label><input type="radio" name="q3" value="B">B. Mercury</label></section>';
const checked = (name: string) => [...document.querySelectorAll<HTMLInputElement>(`[name="${name}"]`)].filter(input => input.checked).length;

describe('answer box setting', () => {
  it('shows the answer box by default', async () => {
    document.body.innerHTML = several;
    const app = extension({});
    const question = app.analyzePage();
    app.send({ ...question, success: true, answer: 'B. Mars' });
    expect(panel()).not.toBeNull();
    await vi.waitFor(() => expect(checked('q1')).toBe(1));
  });

  it('answers on the page without the box when the answer box is disabled', async () => {
    document.body.innerHTML = several;
    const app = extension({ answerBox: false, cursorMoving: false });
    await vi.waitFor(() => expect(app.prefs['answerBox']).toBe(false));
    const question = app.analyzePage();
    app.send({ success: true, loading: true, question: question.question });
    expect(panel()).toBeNull();
    app.send({ ...question, success: true, answer: 'B. Mars', cursorMoving: false });
    await vi.waitFor(() => expect((document.querySelector('[name="q1"][value="B"]') as HTMLInputElement).checked).toBe(true));
    expect(panel()).toBeNull();
    expect(app.saved()).toBe(1);
  });

  it('still shows the sign-in notice when the answer box is disabled', async () => {
    const app = extension({ answerBox: false });
    await vi.waitFor(() => expect(app.prefs['answerBox']).toBe(false));
    app.send({ success: false, signInRequired: true, error: 'Sign in to continue using' });
    expect(panel()).not.toBeNull();
  });
});

describe('notify when error', () => {
  it('is off by default: a failed answer changes nothing on the page', async () => {
    document.body.innerHTML = several;
    const app = extension({ answerBox: false });
    await vi.waitFor(() => expect(app.prefs['answerBox']).toBe(false));
    app.analyzePage();
    app.send({ success: false, error: 'AI could not generate an answer.' });
    await new Promise(resolve => setTimeout(resolve, 30));
    expect(checked('q1') + checked('q2') + checked('q3')).toBe(0);
    expect(panel()).toBeNull();
  });

  it('does nothing while the answer box is shown, where the error is already visible', async () => {
    document.body.innerHTML = several;
    const app = extension({ answerBox: true, errorNotify: true });
    await vi.waitFor(() => expect(app.prefs['errorNotify']).toBe(true));
    app.analyzePage();
    app.send({ success: false, error: 'AI could not generate an answer.' });
    await new Promise(resolve => setTimeout(resolve, 30));
    expect(checked('q2')).toBe(0);
    expect(panel()?.textContent).toContain('AI could not generate an answer.');
  });

  it('picks a random option on the next question of the same page, without saving or counting it', async () => {
    document.body.innerHTML = several;
    const app = extension({ answerBox: false, errorNotify: true, cursorMoving: false });
    await vi.waitFor(() => expect(app.prefs['errorNotify']).toBe(true));
    const first = app.analyzePage();
    app.send({ ...first, success: true, answer: 'B. Mars', cursorMoving: false });
    await vi.waitFor(() => expect(app.saved()).toBe(1));
    expect(app.analyzePage().questionNumber).toBe('2');
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    app.send({ success: false, error: 'AI could not generate an answer.' });
    await vi.waitFor(() => expect((document.querySelector('[name="q3"][value="B"]') as HTMLInputElement).checked).toBe(true));
    expect(checked('q2')).toBe(0);
    expect(app.saved()).toBe(1);
    // The failed question is still the next one to answer, and question 3 is not treated as answered.
    expect(app.analyzePage().questionNumber).toBe('2');
  });

  it('moves to the next question page when the page holds one objective question', async () => {
    document.body.innerHTML = '<section><h2>Question 4</h2><p>Which planet is red?</p><label><input type="radio" name="q" value="A">A. Earth</label><label><input type="radio" name="q" value="B">B. Mars</label></section><button id="prev">Previous</button><button id="submit">Submit</button><button id="next">Next</button>';
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 200, height: 40 } as DOMRect);
    const next = vi.fn(); const submit = vi.fn();
    document.getElementById('next')!.addEventListener('click', next);
    document.getElementById('submit')!.addEventListener('click', submit);
    const app = extension({ answerBox: false, errorNotify: true });
    await vi.waitFor(() => expect(app.prefs['errorNotify']).toBe(true));
    app.analyzePage();
    app.send({ success: false, error: 'AI could not generate an answer.' });
    await vi.waitFor(() => expect(next).toHaveBeenCalledTimes(1));
    expect(submit).not.toHaveBeenCalled();
    expect(checked('q')).toBe(0);
  });

  it('types three dots for an essay question', async () => {
    document.body.innerHTML = '<section><h2>Question 1</h2><p>Explain why the sky appears blue during the day.</p><textarea></textarea></section>';
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 200, height: 40 } as DOMRect);
    const app = extension({ answerBox: false, errorNotify: true });
    await vi.waitFor(() => expect(app.prefs['errorNotify']).toBe(true));
    expect(app.analyzePage().options).toHaveLength(0);
    app.send({ success: false, error: 'AI could not generate an answer.' });
    await vi.waitFor(() => expect(document.querySelector('textarea')!.value).toBe('...'));
  });
});
