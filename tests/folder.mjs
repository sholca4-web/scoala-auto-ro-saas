import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  page.setDefaultTimeout(4500);
  await page.goto("http://localhost:3000");
  await page.locator("aside").getByText("Elevi", { exact: true }).click();
  const click = (name) => page.getByText(name, { exact: true }).first().click();
  await click("Verifică dosarele");
  await page
    .getByText(/Inspector de dosare/)
    .first()
    .waitFor();
  await click("Închide verificarea");
  await page.locator(".heading").getByText("Elev nou").click();
  for (const [k, v] of Object.entries({
    given_name: "Test",
    surname: "Dosar",
    cnp: "1960523420017",
  }))
    await page.fill("[name=" + k + "]", v);
  await click("Salvează");
  await page.getByText("Test Dosar").first().waitFor();
  await page
    .locator("tr")
    .filter({ hasText: "Test Dosar" })
    .getByText("Editează")
    .click();
  await click("Adaugă categorie");
  assert.equal(await page.inputValue("[name=cnp]"), "1960523420017");
  await page.fill("[name=target_minutes]", "1200");
  await page.selectOption("[name=category]", "B");
  await click("Salvează");
  await page.getByText(/Acest CNP este deja/).waitFor();
  await page.selectOption("[name=category]", "C");
  await click("Salvează");
  await page
    .locator(".person")
    .filter({ hasText: "Test Dosar" })
    .nth(1)
    .waitFor();
  console.log("Inspector, categorii și duplicate OK");
} finally {
  await browser.close();
}
