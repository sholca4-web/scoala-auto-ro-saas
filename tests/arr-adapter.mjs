import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await b.newPage();
  await page.route("https://test.invalid/**", (r) => {
    const file = new URL(r.request().url()).pathname.slice(1);
    if (
      !["simulator.html", "simulator.js", "protocol.js", "adapter.js"].includes(
        file,
      )
    )
      return r.abort();
    return r.fulfill({ path: "arr-extension/dist/" + file });
  });
  await page.addInitScript(() => {
    window.chrome ??= {};
    window.chrome.runtime = {
      id: "test",
      onMessage: {
        addListener(fn) {
          window.receive = fn;
        },
      },
    };
  });
  for (const kind of [
    "fill",
    "read",
    "conflict",
    "changed",
    "captcha",
    "uncertain",
  ]) {
    await page.goto("https://test.invalid/simulator.html?" + kind + "#abc");
    const result = await page.evaluate(
      (kind) =>
        new Promise((resolve) =>
          window.receive(
            {
              job: {
                id: crypto.randomUUID(),
                installation: crypto.randomUUID(),
                profile: "a",
                kind,
              },
              key: "abc",
            },
            { id: "test" },
            resolve,
          ),
        ),
      kind,
    );
    assert.equal(result.state, ["fill", "read"].includes(kind) ? "done" : kind);
  }
} finally {
  await b.close();
}
