import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => { HTMLElement.prototype.scrollIntoView = vi.fn(); HTMLElement.prototype.animate = vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }) as unknown as Animation); });
afterEach(() => { document.body.innerHTML = ''; vi.unstubAllGlobals(); vi.restoreAllMocks(); });
function detector() {
  vi.stubGlobal('CBSTheme', { subscribe: () => {} });
  vi.stubGlobal('chrome', { runtime: { onMessage: { addListener: () => {} } } });
  const source = readFileSync('CBS-quiz-answers/answer-match.js', 'utf8') + '\n' + readFileSync('CBS-quiz-answers/content.js', 'utf8');
  return new Function(`${source}; return { analyzePage, save: result => cbsSavedAnswers.set(result.questionKey, result), restore: () => cbsRestoreSaved(cbsTypingRevision, null), complete: key => cbsAnsweredQuestions.add(key), fill: answer => cbsFillAnswerBox(answer, false, cbsTypingRevision), apply: result => applyAnswerToPage(result, cbsTypingRevision) };`)() as {
    analyzePage: () => { success: boolean; question: string; questionKey: string; options: string[]; error?: string };
    save: (result: { questionKey: string; answer: string; options: string[] }) => void; restore: () => Promise<number>;
    complete: (key: string) => void; fill: (answer: string) => Promise<boolean>;
    apply: (result: { answer: string; options: string[]; cursorMoving?: boolean }) => Promise<{done: boolean}>;
  };
}
describe('one numbered question per extension request', () => {
  it('returns focus to the exam keyboard surface instead of the selected radio', async () => {
    document.body.innerHTML = '<section tabindex="0"><h2>Question 1</h2><p>Which planet is red?</p><label><input type="radio" name="q1" value="A">A. Earth</label><label><input type="radio" name="q1" value="B">B. Mars</label></section>';
    const exam = document.querySelector('section')!;
    const target = document.querySelector('[value="B"]') as HTMLInputElement;
    const next = vi.fn();
    exam.addEventListener('keydown', event => {
      if (event.target === exam && (event as KeyboardEvent).key === 'n') next();
    });
    target.addEventListener('click', () => target.focus());
    const app = detector(), question = app.analyzePage();
    expect(await app.apply({ answer: 'B. Mars', options: question.options, cursorMoving: true } as {answer: string; options: string[]})).toMatchObject({ done: true });
    expect(target.checked).toBe(true);
    expect(document.activeElement).toBe(exam);
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }));
    expect(next).toHaveBeenCalledOnce();
  });
  it('presses a native option and leaves N available to the exam keyboard handler', async () => {
    document.body.innerHTML = '<section><h2>Question 1</h2><p>Which planet is red?</p><label><input type="radio" name="q1" value="A">A. Earth</label><label><input type="radio" name="q1" value="B">B. Mars</label></section>';
    const target = document.querySelector('[value="B"]') as HTMLInputElement;
    const events: string[] = [];
    for (const name of ['mousedown', 'mouseup', 'click', 'change']) target.addEventListener(name, () => events.push(name));
    const next = vi.fn();
    target.closest('section')!.addEventListener('keydown', event => { if ((event as KeyboardEvent).key === 'n') next(); });
    const app = detector(), question = app.analyzePage();
    expect(await app.apply({ answer: 'B. Mars', options: question.options, cursorMoving: true } as {answer: string; options: string[]})).toMatchObject({ done: true });
    expect(events).toEqual(['mousedown', 'mouseup', 'click', 'change']);
    expect(document.activeElement).toBe(target);
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }));
    expect(next).toHaveBeenCalledOnce();
  });
  it('focuses custom option cards and does not intercept their N key', async () => {
    document.body.innerHTML = '<section><h2>Question 1</h2><p>Which planet is red?</p><div role="radio" aria-checked="false"><span>A. Earth</span></div><div role="radio" aria-checked="false"><span>B. Mars</span></div></section>';
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 200, height: 40 } as DOMRect);
    const target = document.querySelectorAll('[role="radio"]')[1] as HTMLElement;
    const next = vi.fn();
    target.addEventListener('mousedown', () => target.setAttribute('data-pressed', 'true'));
    target.addEventListener('click', () => target.setAttribute('aria-checked', 'true'));
    target.addEventListener('keydown', event => { if (event.key === 'n') next(); });
    const app = detector(), question = app.analyzePage();
    expect(await app.apply({ answer: 'B. Mars', options: question.options, cursorMoving: true } as {answer: string; options: string[]})).toMatchObject({ done: true });
    expect(target.getAttribute('data-pressed')).toBe('true');
    expect(target.getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(target);
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true }));
    expect(next).toHaveBeenCalledOnce();
    vi.restoreAllMocks();
  });
  it('keeps an already selected checkbox selected on another request', async () => {
    document.body.innerHTML = '<section><h2>Question 1</h2><p>Which planet is red?</p><label><input type="checkbox" value="A">A. Earth</label><label><input type="checkbox" value="B" checked>B. Mars</label></section>';
    const app = detector(), question = app.analyzePage();
    expect(await app.apply({ answer: 'B. Mars', options: question.options, cursorMoving: false } as {answer: string; options: string[]})).toMatchObject({ done: true });
    expect((document.querySelector('[value="B"]') as HTMLInputElement).checked).toBe(true);
  });
  it('answers objective questions in page order, retries failures, and stops after the last', () => {
    document.body.innerHTML = '<section><h2>Question 1</h2><p>Which planet is red?</p><label>A. Earth</label><label>B. Mars</label></section><section><h2>Question 2</h2><p>Which planet is largest?</p><label>A. Jupiter</label><label>B. Venus</label></section><p role="status">Ready</p>';
    const app = detector(); const first = app.analyzePage();
    expect(first.question).toContain('Which planet is red?');
    expect(app.analyzePage().questionKey).toBe(first.questionKey);
    app.complete(first.questionKey);
    const second = app.analyzePage(); expect(second.question).toContain('Which planet is largest?');
    app.complete(second.questionKey);
    document.querySelector('[role="status"]')!.textContent = 'Question answered';
    expect(app.analyzePage()).toMatchObject({ success: false, error: 'All detected questions on this page have been answered. Changed options are put back to the saved answers.' });
  });
  it('reanswers a single numbered question on every request', () => {
    document.body.innerHTML = '<section><h2>Question 4</h2><p>Which planet is red?</p><label>A. Earth</label><label>B. Mars</label></section>';
    const app = detector(); const first = app.analyzePage();
    app.complete(first.questionKey);
    expect(app.analyzePage()).toMatchObject({ success: true, questionKey: first.questionKey });
  });
  it('puts a changed earlier option back without disturbing the next question', async () => {
    document.body.innerHTML = '<section><h2>Question 1</h2><p>Which planet is red?</p><label><input type="radio" name="q1" value="A">A. Earth</label><label><input type="radio" name="q1" value="B">B. Mars</label></section><section><h2>Question 2</h2><p>Which planet is largest?</p><label><input type="radio" name="q2" value="A">A. Jupiter</label><label><input type="radio" name="q2" value="B">B. Venus</label></section>';
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 200, height: 40 } as DOMRect);
    HTMLElement.prototype.scrollIntoView = vi.fn();
    HTMLElement.prototype.animate = vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }) as unknown as Animation);
    const app = detector(), first = app.analyzePage();
    const result = { questionKey: first.questionKey, options: first.options, answer: 'B. Mars' };
    expect((await app.apply(result)).done).toBe(true);
    app.save(result); app.complete(first.questionKey);
    expect(app.analyzePage().question).toContain('largest');
    (document.querySelector('[name="q1"][value="A"]') as HTMLInputElement).click();
    const currentChoice = document.querySelector('[name="q2"][value="A"]') as HTMLInputElement;
    currentChoice.focus();
    expect(await app.restore()).toBe(1);
    expect((document.querySelector('[name="q1"][value="B"]') as HTMLInputElement).checked).toBe(true);
    expect(document.activeElement).toBe(currentChoice);
    expect(app.analyzePage().question).toContain('largest');
    expect(await app.restore()).toBe(0);
    vi.restoreAllMocks();
  });
  it('matches reference native selection without press events, focus changes or repeat clicks when disabled', async () => {
    document.body.innerHTML = '<section tabindex="0"><h2>Question 1</h2><p>Which planet is red?</p><label><input type="radio" name="q1" value="A">A. Earth</label><label><input type="radio" name="q1" value="B">B. Mars</label></section><button>Existing focus</button>';
    const focused = document.querySelector('button')!; focused.focus();
    const target = document.querySelector('[value="B"]') as HTMLInputElement;
    const events: string[] = [];
    for (const name of ['pointerdown', 'mousedown', 'mouseup', 'click', 'change']) target.addEventListener(name, () => events.push(name));
    const app = detector(), question = app.analyzePage();
    const answer = { answer: 'B. Mars', options: question.options, cursorMoving: false };
    expect(await app.apply(answer)).toMatchObject({done:true});
    expect(events).toEqual(['click', 'change']);
    expect(document.activeElement).toBe(focused);
    expect(await app.apply(answer)).toMatchObject({done:true});
    expect(events).toEqual(['click', 'change']);
  });
  it('matches reference custom selection using only click when disabled', async () => {
    document.body.innerHTML = '<section><h2>Question 1</h2><p>Which planet is red?</p><div role="radio" aria-checked="false">A. Earth</div><div role="radio" aria-checked="false">B. Mars</div></section><button>Existing focus</button>';
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 200, height: 40 } as DOMRect);
    const focused = document.querySelector('button')!; focused.focus();
    const target = document.querySelectorAll('[role="radio"]')[1] as HTMLElement;
    const press = vi.fn(); target.addEventListener('mousedown', press);
    target.addEventListener('click', () => target.setAttribute('aria-checked', 'true'));
    const app = detector(), question = app.analyzePage();
    expect(await app.apply({ answer: 'B. Mars', options: question.options, cursorMoving: false })).toMatchObject({done:true});
    expect(target.getAttribute('aria-checked')).toBe('true');
    expect(press).not.toHaveBeenCalled(); expect(document.activeElement).toBe(focused);
  });
  it('selects straight away without a moving arrow when it is disabled', async () => {
    document.body.innerHTML = '<section><h2>Question 1</h2><p>Which planet is red?</p><label><input type="radio" name="q1" value="A">A. Earth</label><label><input type="radio" name="q1" value="B">B. Mars</label></section>';
    HTMLElement.prototype.scrollIntoView = vi.fn();
    const app = detector(), question = app.analyzePage();
    expect(await app.apply({ answer: 'B. Mars', options: question.options, cursorMoving: false } as {answer: string; options: string[]})).toMatchObject({done:true});
    expect(document.getElementById('quizlith-answer-pointer')).toBeNull();
    expect((document.querySelector('[value="B"]') as HTMLInputElement).checked).toBe(true);
  });
  it('inserts each essay into its own answer field instead of the first field', async () => {
    document.body.innerHTML = '<section><h2>Question 1</h2><p>Explain the meaning of a noun.</p><textarea aria-label="First answer"></textarea></section><section><h2>Question 2</h2><p>Explain the process of the Krebs cycle.</p><textarea aria-label="Second answer"></textarea></section>';
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 200, height: 40 } as DOMRect);
    HTMLElement.prototype.scrollIntoView = vi.fn();
    HTMLElement.prototype.animate = vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }) as unknown as Animation);
    const app = detector(); const first = app.analyzePage();
    expect(await app.fill('First essay')).toBe(true); app.complete(first.questionKey);
    expect(app.analyzePage().question).toContain('Krebs');
    expect(await app.fill('Second essay')).toBe(true);
    expect((document.querySelector('[aria-label="First answer"]') as HTMLTextAreaElement).value).toBe('First essay');
    expect((document.querySelector('[aria-label="Second answer"]') as HTMLTextAreaElement).value).toBe('Second essay');
    vi.restoreAllMocks();
  });
  it('always moves the essay arrow even when the objective arrow switch is off', async () => {
    document.body.innerHTML = '<section><h2>Question 1</h2><p>Explain a noun.</p><textarea aria-label="Essay answer"></textarea></section>';
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 200, height: 40 } as DOMRect);
    const animate = vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }) as unknown as Animation);
    HTMLElement.prototype.animate = animate;
    const app = detector(); app.analyzePage();
    expect(await app.apply({ answer: 'A noun names a person, place or thing.', options: [], cursorMoving: false, type: 'essay', humanTyping: false } as {answer: string; options: string[]})).toMatchObject({ done: true });
    expect(animate).toHaveBeenCalledOnce();
    expect((document.querySelector('textarea') as HTMLTextAreaElement).value).toBe('A noun names a person, place or thing.');
    expect(document.activeElement).toBe(document.querySelector('textarea'));
  });
  it('waits for the moving pointer before selecting an objective option', async () => {
    document.body.innerHTML = '<section><h2>Question 1</h2><p>Which planet is red?</p><label><input type="radio" name="q1" value="A">A. Earth</label><label><input type="radio" name="q1" value="B">B. Mars</label></section>';
    HTMLElement.prototype.scrollIntoView = vi.fn();
    let finish!: () => void;
    const finished = new Promise<void>(resolve => { finish = resolve; });
    HTMLElement.prototype.animate = vi.fn(() => ({ finished, cancel: vi.fn() }) as unknown as Animation);
    const app = detector(), question = app.analyzePage();
    const task = app.apply({ answer:'B. Mars', options:question.options });
    expect((document.querySelector('[value="B"]') as HTMLInputElement).checked).toBe(false);
    expect(document.getElementById('quizlith-answer-pointer')).not.toBeNull();
    finish();
    expect(await task).toMatchObject({done:true});
    expect((document.querySelector('[value="B"]') as HTMLInputElement).checked).toBe(true);
  });
});