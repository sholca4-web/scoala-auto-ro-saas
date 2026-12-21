import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--no-sandbox"],
});
const p = await browser.newPage({
  viewport: { width: 1440, height: 950 },
  serviceWorkers: "block",
});
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("dialog", (d) => d.accept());
p.setDefaultTimeout(4500);
const click = (t) => p.getByText(t, { exact: true }).first().click();
const fill = (k, v) => p.fill('[name="' + k + '"]', v);
try {
  await p.goto(process.env.LOCAL_TEST || "http://localhost:3000");
  await p.locator("aside").getByText("Grupe și serii").click();
  await click("+ Creează grupă");
  for (const [k, v] of Object.entries({
    series: "77",
    name: "B2",
    starts: "2027-01-01",
    ends: "2027-03-01",
    t00: "09:00-11:00",
  }))
    await fill(k, v);
  await click("Salvează");
  for (let n = 1; n <= 7; n++) {
    await click("Elev nou");
    await fill("surname", "Test");
    await fill("given_name", "Cursant " + n);
    await fill("ren", "REN-" + n);
    await click("Salvează");
    await p.locator(".enroll").waitFor({ state: "hidden" });
  }
  await click("Documente și tipărire");
  for (const type of [10, 11, 12]) {
    await p.selectOption('[aria-label="Model de tipărit"]', String(type));
    const pages = p.locator(".groupCatalog");
    const count = type === 10 ? 2 : 1;
    assert.equal(await pages.count(), count);
    assert.equal(
      await pages.first().locator("tbody tr").count(),
      type === 10 ? 15 : 7,
    );
    if (type === 12) {
      assert.match(await pages.first().innerText(), /COMPONENȚĂ GRUPĂ/);
      assert.doesNotMatch(await pages.first().innerText(), /Seria nr|Agenția/);
    }
    assert.match(await pages.last().innerText(), /REN-7/);
    const { PDFDocument } = await import("pdf-lib");
    const bytes = await p.pdf({ preferCSSPageSize: true });
    const pdf = await PDFDocument.load(bytes);
    assert.equal(pdf.getPageCount(), count);
    assert(pdf.getPage(0).getWidth() > pdf.getPage(0).getHeight());
    await p.selectOption('[aria-label="Completare"]', "1");
    assert(!(await p.locator(".folioPages").innerText()).includes("REN-7"));
    await p.selectOption('[aria-label="Completare"]', "0");
  }
  console.log("Catalog și tabel nominal OK");
} finally {
  await browser.close();
}
