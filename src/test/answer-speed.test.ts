import { afterEach, describe, expect, it, vi } from "vitest";
import { solveQuestion as solve } from "@/lib/solve.server";

const lite = { essay: "gemini-3.5-flash-lite", mcq: "gemini-3.5-flash-lite" } as const;
const solveQuestion = (value: Parameters<typeof solve>[0], signal?: AbortSignal, trace?: string[]) => solve(value, signal, trace, lite);

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

const good = () => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ answer: "B. Mars", explanation: "", confidence: "High" }) }] } }] });
const busy = () => new Response("{}", { status: 503 });
const input = { provider: "gemini" as const, question: "Which planet is the Red Planet?", options: ["A. Venus", "B. Mars"], type: "multiple_choice", brief: true };
const modelOf = (call: unknown[]) => String(call[0]).split("/models/")[1]?.split(":")[0];

describe("busy AI model", () => {
  it("moves straight to a different model and records the failure for the error log", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test");
    const fetchMock = vi.fn().mockImplementationOnce(async () => busy()).mockImplementation(async () => good());
    vi.stubGlobal("fetch", fetchMock);
    const trace: string[] = [];
    expect(await solveQuestion(input, undefined, trace)).toMatchObject({ success: true, answer: "B. Mars" });
    expect(fetchMock.mock.calls.length).toBe(2);
    expect(modelOf(fetchMock.mock.calls[1]!)).not.toBe(modelOf(fetchMock.mock.calls[0]!));
    expect(trace).toHaveLength(1);
  });

  it("gives up with a clear message only after every model was tried", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test");
    const fetchMock = vi.fn(async () => busy());
    vi.stubGlobal("fetch", fetchMock);
    const trace: string[] = [];
    const result = await solveQuestion(input, undefined, trace);
    expect(result).toMatchObject({ success: false });
    expect(new Set(fetchMock.mock.calls.map(modelOf)).size).toBe(3);
    expect(trace.length).toBe(fetchMock.mock.calls.length);
  });
});
