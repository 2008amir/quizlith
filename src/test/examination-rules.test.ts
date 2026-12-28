import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseAIResponse, solveQuestion } from '@/lib/solve.server';

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
const rules = [
  ['define', 'direct answer or exact meaning'],
  ['state', 'short, specific answer without unnecessary explanation'],
  ['list', 'separate points without explanation'],
  ['list and explain', 'first give the complete numbered list under "List", then explain EACH listed item separately under "Explanation of each item", using the same order, names and numbering'],
  ['enumerate', 'number the points'],
  ['outline', 'main points briefly'],
  ['describe', 'features, appearance or process clearly in detail'],
  ['explain', 'include how or why, not just a list'],
  ['discuss', 'short introduction, separate paragraphs and a conclusion'],
  ['differentiate', 'compare corresponding differences in a table'],
  ['compare', 'include both similarities and differences'],
  ['contrast', 'focus on differences'],
  ['illustrate', 'relevant examples or a diagram'],
  ['justify', 'valid supporting reasons'],
  ['calculate', 'formula, working and final answer with units'],
  ['analyse', 'break the topic into parts and examine each'],
  ['evaluate', 'weigh advantages and disadvantages and reach a conclusion'],
  ['summarize', 'only important points'],
  ['classify', 'arrange items into appropriate groups'],
  ['trace', 'development or stages in order'],
  ['demonstrate', 'how something works or is performed'],
  ['draw and label', 'clear labelled text diagram'],
  ['five points', 'exactly the requested count'],
  ['NOT / EXCEPT / ALL / BEST', 'Pay attention to NOT, EXCEPT, ALL and BEST'],
  ['answer relevance', 'avoid irrelevant information'],
] as const;
describe.each(['gemini', 'groq'] as const)('%s examination instructions', provider => {
  it.each(rules)('passes the uploaded rule for %s to the provider', async (command, expected) => {
    vi.stubEnv(`${provider.toUpperCase()}_API_KEY`, 'test-key');
    const fetchMock = vi.fn(async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      const system = provider === 'gemini' ? body.systemInstruction.parts[0].text : body.messages[0].content;
      expect(system).toContain(expected);
      if (command === 'list and explain') {
        expect(system).toContain('Put both sections in "answer"');
        expect(system).toContain('This combined command overrides the list-only rule');
        expect(system).toContain('Do not stop after the list, skip any listed item');
      }
      expect(system).toContain('Never give only a list when asked to explain');
      expect(system).toContain('Start every numbered item and every bullet point on a new line');
      expect(system).toContain('Never run multiple numbered or bulleted points together in one paragraph');
      const result = JSON.stringify({ answer: 'Study response', explanation: '', confidence: 'Medium' });
      return Response.json(provider === 'gemini'
        ? { candidates: [{ content: { parts: [{ text: result }] } }] }
        : { choices: [{ message: { content: result } }] });
    });
    vi.stubGlobal('fetch', fetchMock);
    expect(await solveQuestion({ question: `Command: ${command}`, options: [], type: 'essay', brief: true, provider })).toMatchObject({ success: true });
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
it('preserves separate lines for numbered items and bullets in the decoded answer', () => {
  const answer = 'List\n1. First item\n2. Second item\nExplanation of each item\n1. First explanation\n- Supporting detail\n2. Second explanation\n- Another detail';
  expect(parseAIResponse(JSON.stringify({ answer, explanation: '', confidence: 'High' })).answer).toBe(answer);
});