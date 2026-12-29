import { afterEach, describe, expect, it, vi } from "vitest";
import { solveQuestion } from "@/lib/solve.server";
import { DEFAULT_MODELS, readModels } from "@/lib/ai-models";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const text = (answer: string) => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ answer, explanation: "Because.", confidence: "High" }) }] } }] });
const mcq = { provider: "gemini" as const, question: "Which planet is the Red Planet?", options: ["A. Venus", "B. Mars"], type: "multiple_choice", brief: true };
const essay = { ...mcq, options: [], type: "essay" };
function stub(decision: () => Response) {
  vi.stubEnv("GEMINI_API_KEY", "test");
  const used: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
    const isDecision = url.endsWith("/decisions");
    used.push(isDecision ? JSON.parse(String(init.body)).model : url.split("/models/")[1]!.split(":")[0]!);
    return isDecision ? decision() : text("B. Mars");
  }));
  return used;
}
const picks = () => Response.json({ answers: { answer: { type: "choice", choice: "option_2", confidence: 0.97 } } });

describe("admin-chosen AI models", () => {
  it("defaults to Decision 2 for MCQ and 3.5 Flash Lite for essays", async () => {
    const used = stub(picks);
    expect(await solveQuestion(mcq)).toMatchObject({ success: true, answer: "B. Mars", confidence: "High" });
    await solveQuestion(essay);
    expect(used).toEqual(["gemini-decision-2", "gemini-3.5-flash-lite"]);
  });
  it("uses the selected model for each kind of question", async () => {
    const used = stub(picks);
    const models = { essay: "gemini-3.6-flash", mcq: "gemini-3.1-flash-lite" } as const;
    await solveQuestion(mcq, undefined, [], models);
    await solveQuestion(essay, undefined, [], models);
    expect(used).toEqual(["gemini-3.1-flash-lite", "gemini-3.6-flash"]);
  });
  it("falls back to 3.5 Flash Lite when the selected model refuses", async () => {
    const used = stub(() => new Response("{}", { status: 404 }));
    expect(await solveQuestion(mcq)).toMatchObject({ success: true, answer: "B. Mars" });
    expect(used).toEqual(["gemini-decision-2", "gemini-3.5-flash-lite"]);
  });
  it("still explains a Decision choice on the website", async () => {
    stub(picks);
    expect(await solveQuestion({ ...mcq, brief: false })).toMatchObject({ answer: "B. Mars", explanation: "Because." });
  });
  it("replaces an unknown saved model with the default", () => {
    expect(readModels({ essay_model: "gemini-decision-2", mcq_model: "x" })).toEqual(DEFAULT_MODELS);
  });
});
