import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: [
    "--no-sandbox",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const p = await browser.newPage({
    permissions: ["camera"],
    serviceWorkers: "block",
  });
  p.setDefaultTimeout(7500);
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  await p.goto(process.env.LOCAL_TEST || "http://localhost:3000");
  await click("Elev nou");
  await click("Fotografiază CI");
  await p.waitForFunction(
    () => document.querySelector("video")?.videoWidth > 0,
  );
  await click("Capturează");
  await p.locator(".idscan canvas").waitFor();
  assert.equal(
    await p
      .locator(".idscan video")
      .evaluate((v) => v.srcObject.getTracks()[0].readyState),
    "ended",
  );
  const w = await p.locator(".idscan canvas").evaluate((c) => c.width);
  await click("Rotește 90°");
  await p.waitForFunction(
    (width) => document.querySelector(".idscan canvas").height === width,
    w,
  );
  await click("Tipărește fotografia CI");
  await p.waitForFunction(
    () =>
      document.querySelector("iframe")?.contentDocument?.querySelector("img")
        ?.naturalWidth > 0,
  );
  assert(
    await p
      .locator("iframe")
      .evaluate((f) =>
        f.contentDocument
          .querySelector("img")
          .src.startsWith("data:image/jpeg;base64,"),
      ),
  );
  await click("Anulează");
  assert(await p.locator(".idscan canvas").isHidden());
  console.log("Camera simulată, captură, oprirea camerei și rotire OK");
} finally {
  await browser.close();
}
