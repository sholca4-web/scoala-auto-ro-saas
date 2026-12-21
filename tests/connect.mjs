import { chromium } from "playwright";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const path = resolve("arr-extension/dist"),
  id = readFileSync("lib/arr-id.ts", "utf8").split('"')[1];
const ctx = await chromium.launchPersistentContext("", {
  channel: "chromium",
  executablePath: process.env.CHROMIUM_PATH,
  headless: true,
  ignoreDefaultArgs: ["--disable-extensions"],
  args: ["--disable-extensions-except=" + path, "--load-extension=" + path],
});
try {
  const p = await ctx.newPage();
  const origin = "https://autopilot-pro-ro.pages.dev";
  await ctx.route("https://**/*", (route) =>
    route.fulfill({ contentType: "text/html", body: "<h1>Test local</h1>" }),
  );
  await p.goto(origin);
  const send = (m) =>
    p.evaluate(([id, msg]) => chrome.runtime.sendMessage(id, msg), [id, m]);
  const { installation, version } = await send({ type: "hello" });
  assert.equal(version, "0.2.0");
  for (const kind of [
    "fill",
    "read",
    "conflict",
    "changed",
    "captcha",
    "uncertain",
  ]) {
    const m = {
      type: "simulate",
      job: { installation, id: randomUUID(), profile: "a", kind },
    };
    assert.equal(
      (await send({ ...m, job: { ...m.job, installation: randomUUID() } }))
        .state,
      "denied",
    );
    const r = await send(m);
    console.log(kind, r);
    assert.equal(r.state, ["fill", "read"].includes(kind) ? "done" : kind);
    assert.equal((await send(m)).state, "uncertain");
  }
  await p.goto("https://example.org");
  assert.equal(
    await p.evaluate(() => !!window.chrome?.runtime?.sendMessage),
    false,
  );
} finally {
  await ctx.close();
}
