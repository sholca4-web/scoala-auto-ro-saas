import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const p = await b.newPage({
    viewport: { width: 1440, height: 900 },
    serviceWorkers: "block",
  });
  p.setDefaultTimeout(4500);
  p.on("pageerror", console.error);
  p.on("dialog", (d) => d.accept());
  await p.goto(process.env.LOCAL_TEST || "http://localhost:3000");
  const nav = (t) => p.locator("aside").getByText(t, { exact: true }).click();
  await nav("Elevi");
  await p.locator(".person").first().waitFor();
  for (const width of [390, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    await p.waitForTimeout(300);
    if (process.env.SHOTS)
      await p.screenshot({ path: "../list" + width + ".jpg" });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await nav("Documente");
  const model = (t) =>
    p.locator(".docGrid button").filter({ hasText: t }).first().click();
  await model("Adeverință");
  const picker = p.locator(".pickPupil");
  await picker.getByText("Completez manual").click();
  const name = p
    .locator(".studio")
    .getByLabel("Nume și prenume", { exact: true })
    .first();
  await name.fill("Test Manual");
  assert.match(await p.locator(".print").textContent(), /Test Manual/);
  if (process.env.SHOTS)
    await p.pdf({ path: "../manual-lib.pdf", preferCSSPageSize: true });
  const close = () =>
    p.locator(".studio").getByText("Închide", { exact: true }).click();
  await close();
  await model("Adeverință");
  await picker.getByText("+ Elev nou").click();
  await p.locator(".enroll [name=given_name]").fill("Ada");
  await p.locator(".enroll [name=surname]").fill("TestDocument");
  await p.getByText("Salvează și deschide documentul").click();
  await name.waitFor();
  assert.match(await name.inputValue(), /TestDocument/i);
  await close();
  await p.locator(".docContext select").first().selectOption({ index: 1 });
  await model("Adeverință");
  await picker.locator(".pickRows button").first().click();
  assert(await name.inputValue());
  await close();
  await model("Contract de școlarizare");
  await picker.getByRole("searchbox").fill("ionescu");
  await picker.locator(".pickRows button").first().click();
  await p.locator(".folio .official").first().waitFor();
  assert.equal(await p.locator(".folio .official").count(), 2);
} finally {
  await b.close();
}
