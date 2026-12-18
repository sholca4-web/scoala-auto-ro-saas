import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
try {
  const page = await browser.newPage({
    viewport: { width: 1380, height: 910 },
  });
  page.setDefaultTimeout(5000);
  page.on("pageerror", console.error);
  await page.goto("http://localhost:3000");
  const click = (name) => page.getByText(name, { exact: true }).first().click();
  await page.locator(".lesson").first().waitFor();
  console.log(await page.locator("h1").innerText());
  await page.locator(".lesson").first().click();
  await click("Salvează");
  await click("În curs");
  for (const pad of await page.locator("canvas").all()) {
    await pad.scrollIntoViewIfNeeded();
    const b = await pad.boundingBox();
    await page.mouse.move(b.x + 15, b.y + 30);
    await page.mouse.down();
    await page.mouse.move(b.x + 70, b.y + 50, { steps: 10 });
    await page.mouse.up();
  }
  await click("Salvează");
  await page.getByText("Finalizată").first().waitFor();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.context().setOffline(true);
  await page.reload();
  await page.getByText("Finalizată").first().waitFor();
  await page.setViewportSize({ width: 375, height: 812 });
  assert(await page.evaluate(() => document.body.scrollWidth <= 375));
  await page.locator(".mobile").click();
  await page.locator("aside").getByText("Elevi", { exact: true }).click();
  await page.locator(".heading").getByText("Elev nou").click();
  const sample = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 900;
    c.height = 180;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 900, 180);
    ctx.font = "52px Arial";
    ctx.fillStyle = "black";
    ctx.fillText("CNP 1999999999999", 30, 100);
    return c.toDataURL().split(",")[1];
  });
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "test.png",
      mimeType: "image/png",
      buffer: Buffer.from(sample, "base64"),
    });
  await page.getByText(/câmpuri preluate/).waitFor({ timeout: 20000 });
  assert.equal(await page.inputValue("[name=cnp]"), "1999999999999");
  await page.fill("[name=given_name]", "Ana");
  await page.fill("[name=surname]", "Test");
  await click("Salvează");
  await page.getByText("Ana Test").first().waitFor();
  await page.locator("tbody input[type=checkbox]").first().check();
  await page.locator("tbody input[type=checkbox]").nth(1).check();
  await click("Tipărește (2)");
  await click("Tipărește / Salvează PDF");
  await page
    .locator("[role=alert]")
    .filter({ hasText: /CNP/ })
    .first()
    .waitFor();
  await page.locator('input[name="Fișa elevului"]').uncheck();
  await page.locator('input[name="Copertă dosar"]').check();
  await page.evaluate(() => (window.print = () => {}));
  await click("Tipărește / Salvează PDF");
  await page.emulateMedia({ media: "print" });
  await page.locator("article").first().waitFor();
  assert.equal(await page.locator("article").count(), 2);
  assert((await page.pdf({ preferCSSPageSize: true })).length > 1000);
  console.log("OCR, batch print, mobile, signatures, offline, registration OK");
} finally {
  await browser.close();
}
