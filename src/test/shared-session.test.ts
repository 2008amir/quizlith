import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
function setup() {
  let handler: (msg: object, sender: object, reply: (data: unknown) => void) => boolean = () =>
    false;
  const session = vi.fn(async () => ({ user: { id: "member" } }));
  const remove = vi.fn(async () => {});
  const set = vi.fn(async () => {});
  runInNewContext(readFileSync("CBS-quiz-answers/background.js", "utf8"), {
    importScripts: () => {},
    CBS_SERVER_URL: "https://app.test",
    CBS_API_URL: "https://app.test/solve",
    CBSAuth: { session },
    URL,
    Date,
    AbortController,
    console,
    chrome: {
      runtime: {
        onInstalled: { addListener: () => {} },
        onMessage: {
          addListener: (h: typeof handler) => {
            handler = h;
          },
        },
      },
      contextMenus: { onClicked: { addListener: () => {} } },
      commands: { onCommand: { addListener: () => {} } },
      storage: { local: { remove, set }, onChanged: { addListener: () => {} } },
    },
  });
  return { handler, session, remove, set };
}
describe("shared account bridge", () => {
  it.each(["https://evil.test", "https://app.test.evil.test"])(
    "rejects appearance changes from %s",
    (url) => {
      const app = setup();
      const reply = vi.fn();
      app.handler(
        { action: "WEBSITE_SET_PREFERENCES", preferences: { theme: "dark" } },
        { url, frameId: 0 },
        reply,
      );
      expect(reply).toHaveBeenCalledWith({ success: false });
      expect(app.session).not.toHaveBeenCalled();
    },
  );
  it("rejects direct preference messages from a quiz page", () => {
    const app = setup();
    const reply = vi.fn();
    app.handler(
      { action: "UPDATE_PREFERENCES", preferences: { theme: "dark" } },
      { url: "https://quiz.test", tab: { id: 1 } },
      reply,
    );
    expect(reply).toHaveBeenCalledWith({ success: false });
    expect(app.session).not.toHaveBeenCalled();
  });
  it.each(["https://evil.test", "https://app.test.evil.test", "http://app.test"])(
    "ignores account change notices from %s",
    (url) => {
      const app = setup();
      const reply = vi.fn();
      app.handler({ action: "WEBSITE_ACCOUNT_CHANGED" }, { url, frameId: 0 }, reply);
      expect(reply).toHaveBeenCalledWith({ success: false });
      expect(app.remove).not.toHaveBeenCalled();
    },
  );
  it("ignores account change notices from embedded frames", () => {
    const app = setup();
    const reply = vi.fn();
    app.handler(
      { action: "WEBSITE_ACCOUNT_CHANGED" },
      { url: "https://app.test/auth", frameId: 1 },
      reply,
    );
    expect(reply).toHaveBeenCalledWith({ success: false });
  });
  it("clears the previous member's answer when the website account changes", async () => {
    const app = setup();
    const result = await new Promise((resolve) =>
      app.handler(
        { action: "WEBSITE_ACCOUNT_CHANGED" },
        { url: "https://app.test/dashboard", frameId: 0 },
        resolve,
      ),
    );
    expect(result).toEqual({ success: true });
    expect(app.remove).toHaveBeenCalledWith(["lastResult", "lastError"]);
    expect(app.set).toHaveBeenCalledWith({ accountChangedAt: expect.any(Number) });
  });
  it("no longer hands sign-in sessions to any page", () => {
    const app = setup();
    const reply = vi.fn();
    expect(
      app.handler(
        { action: "WEBSITE_GET_SESSION" },
        { url: "https://app.test/auth", frameId: 0 },
        reply,
      ),
    ).toBe(false);
    expect(reply).not.toHaveBeenCalled();
  });
});


describe('extension model choice', () => {
  it('refuses model changes from the popup and directs members to the website', async () => {
    const app = setup();
    const result = await new Promise(resolve => app.handler({ action: 'UPDATE_PREFERENCES', preferences: { aiProvider: 'groq' } }, {}, resolve));
    expect(result).toEqual({ success: false, error: 'Choose your AI model on the website.' });
    expect(app.session).not.toHaveBeenCalled();
    expect(app.set).not.toHaveBeenCalled();
  });
});
