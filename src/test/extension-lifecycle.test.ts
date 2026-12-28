import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
function setup() {
  let installed: (details: { reason: string }) => void = () => {};
  const create = vi.fn();
  const uninstall = vi.fn();
  runInNewContext(readFileSync("CBS-quiz-answers/background.js", "utf8"), {
    importScripts: () => {},
    CBS_SERVER_URL: "https://app.test",
    CBS_SITE_URL: "https://site.test",
    console,
    chrome: {
      runtime: {
        onInstalled: {
          addListener: (fn: typeof installed) => {
            installed = fn;
          },
        },
        setUninstallURL: uninstall,
        onMessage: { addListener: () => {} },
      },
      tabs: { create },
      contextMenus: {
        removeAll: (fn: () => void) => fn(),
        create: () => {},
        onClicked: { addListener: () => {} },
      },
      commands: { onCommand: { addListener: () => {} } },
      storage: { onChanged: { addListener: () => {} } },
    },
  });
  return { installed, create, uninstall };
}
describe("extension welcome and goodbye", () => {
  it("opens welcome only on first installation and registers goodbye", () => {
    const app = setup();
    app.installed({ reason: "install" });
    expect(app.create).toHaveBeenCalledWith({ url: "https://site.test/" });
    expect(app.uninstall).toHaveBeenCalledWith("https://site.test/goodbye");
  });
  it("does not interrupt users with welcome on update", () => {
    const app = setup();
    app.installed({ reason: "update" });
    expect(app.create).not.toHaveBeenCalled();
    expect(app.uninstall).toHaveBeenCalledWith("https://site.test/goodbye");
  });
  it("uses the public website domain for welcome and goodbye", () => {
    expect(readFileSync("CBS-quiz-answers/config.js", "utf8")).toContain(
      'const CBS_SITE_URL = "https://quizlith.codebreakers.uk";',
    );
  });
});
