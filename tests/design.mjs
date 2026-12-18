import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 940 },
  });
  page.setDefaultTimeout(5000);
  page.on("pageerror", console.error);
  await page.goto("http://localhost:3000");
  await page.locator(".scenic").waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.keyboard.press("Control+k");
  await page.locator(".finder input").fill("elena");
  await page.keyboard.press("Enter");
  await page.locator(".progress").first().waitFor();
  assert.equal(
    await page.locator(".roster tbody").first().locator("tr").count(),
    1,
  );
  const go = async (label) =>
    page.locator("aside").getByText(label, { exact: true }).click();
  await go("Panou general");
  await page.locator(".legend").last().click();
  assert.equal(
    await page.locator(".roster tbody").first().locator("tr").count(),
    4,
  );
  await go("Calendar");
  await page.locator(".filters select").first().selectOption("i0");
  assert.equal(await page.locator(".lesson").count(), 2);
  await page.locator(".filters select").last().selectOption("done");
  await page.getByText("Resetează filtrele").click();
  await page.locator("[title=Temă]").click();
  await page.reload();
  await page.locator(".scenic").waitFor();
  assert.equal(await page.locator("html").getAttribute("data-mode"), "dark");
  await page.locator("[title=Temă]").click();
  for (const width of [320, 390, 768, 900, 1180, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    if (width === 390) {
      await page.locator(".dock").getByText("Elevi").click();
      await page.locator(".progress").first().waitFor();
      assert(
        await page
          .locator(".scroll")
          .first()
          .evaluate((e) => e.scrollWidth <= e.clientWidth),
      );
      await page.locator(".dock").getByText("Panou general").click();
    }
  }
  console.log("Search, filters, theme, dock and responsive layout OK");
} finally {
  await browser.close();
}
