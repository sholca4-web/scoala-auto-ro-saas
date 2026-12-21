import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  let p = await b.newPage({ serviceWorkers: "block" });
  p.setDefaultTimeout(5000);
  const url = process.env.TEST_BASE || "http://localhost:3000";
  await p.clock.install({ time: new Date(2026, 1, 1, 8) });
  await p.goto(url);
  await p.locator(".layoutEdit").waitFor();
  for (const [hour, phase] of [
    [8, "morning"],
    [12, "day"],
    [19, "sunset"],
    [23, "night"],
  ]) {
    await p.clock.setSystemTime(new Date(2026, 1, 1, hour));
    await p.clock.fastForward(61000);
    await p.locator(".app[data-phase=" + phase + "]").waitFor();
  }
  await p.close();
  p = await b.newPage({ serviceWorkers: "block" });
  p.setDefaultTimeout(10000);
  await p.goto(url);
  await p.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await p
      .locator(".app main>.content")
      .evaluate((el) => getComputedStyle(el).animationName),
    "none",
  );
  const edit = p.locator(".layoutEdit");
  await edit.locator("summary").click();
  const items = edit.locator(":scope > div");
  await items.first().dragTo(items.nth(1));
  const order = () => p.locator(".apexHero + .cards").waitFor();
  await order();
  await p.reload();
  await order();
  await p.setViewportSize({ width: 390, height: 844 });
  await edit.locator("summary").click();
  await p.getByLabel("Mută sus Indicatori").click();
  await p.locator(".cards + .apexHero").waitFor();
  await edit.getByText("Restabilește ordinea").click();
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.locator("aside").getByText("Setări", { exact: true }).click();
  await p.locator(".schoolColor input").fill("#012345");
  await p.getByText("Aplică culoarea").click();
  await p.locator('.app[style*="012345"]').waitFor();
  console.log("Appearance OK");
} catch (e) {
  console.error("::error::" + e.message.split("\n").slice(0, 4).join(" "));
  throw e;
} finally {
  await b.close();
}
