import { afterEach, describe, expect, it, vi } from "vitest";
import { solveQuestion } from "@/lib/solve.server";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("complete written answers across website and extension", () => {
  it.each([
    { provider: "gemini", type: "essay", brief: false },
    { provider: "gemini", type: "unknown", brief: true },
    { provider: "groq", type: "essay", brief: true },
  ] as const)("requires every task for $provider / $type / brief=$brief", async ({ provider, type, brief }) => {
    vi.stubEnv(`${provider.toUpperCase()}_API_KEY`, "test-key");
    const question = "What is noun, list and explain the types of noun, define the process of kreb circle";
    const answer = { answer: "Full written response", explanation: "", confidence: "Medium" };
    const fetchMock = vi.fn(async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      const system = provider === "gemini"
        ? body.systemInstruction.parts[0].text
        : body.messages[0].content;
      const prompt = provider === "gemini" ? body.contents[0].parts[0].text : body.messages[1].content;
      const budget = provider === "gemini" ? body.generationConfig.maxOutputTokens : body.max_tokens;
      expect(system).toContain("EVERY requested task and topic");
      expect(system).toContain("explain EACH one separately");
      expect(system).toContain("ordered stages, outputs");
      expect(system).toContain('COMPLETE response in "answer"');
      expect(system).toContain('"kreb circle" means Krebs cycle');
      expect(system).not.toContain("keep the response short");
      expect(prompt).toContain(question);
      expect(budget).toBe(4096);
      return Response.json(provider === "gemini"
        ? { candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] }
        : { choices: [{ message: { content: JSON.stringify(answer) } }] });
    });
    vi.stubGlobal("fetch", fetchMock);
    expect(await solveQuestion({ question, options: [], type, brief, provider })).toMatchObject({ success: true, ...answer });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("keeps multiple-choice shortcuts brief with exact option selection", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubGlobal("fetch", vi.fn(async (_url: unknown, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body));
      expect(body.systemInstruction.parts[0].text).toContain("keep the response short");
      expect(body.systemInstruction.parts[0].text).not.toContain("EVERY requested task and topic");
      expect(body.generationConfig.maxOutputTokens).toBe(700);
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ answer: "A. Person", explanation: "", confidence: "High" }) }] } }] });
    }));
    expect(await solveQuestion({ question: "Which is a noun?", options: ["A. Person", "B. Quickly"], type: "multiple_choice", provider: "gemini", brief: true })).toMatchObject({ success: true, answer: "A. Person" });
  });
});