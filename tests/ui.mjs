import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--no-sandbox"],
});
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
    c.width = 1450;
    c.height = 1100;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 1450, 1100);
    ctx.font = "52px Arial";
    ctx.fillStyle = "black";
    ctx.fillText("CNP 1960523420017", 30, 100);
    [
      "NUME / NOM / LAST NAME",
      "POPESCU",
      "PRENUME / PRENOM / FIRST NAME",
      "ANA",
      "LOCUL NASTERII / PLACE OF BIRTH",
      "Jud. CJ Mun. CLUJ",
      "DOMICILIU / DOMICILE / ADDRESS",
      "Jud. SV Mun. SUCEAVA",
      "Str. LUNGA Nr. 12 Bl. 4 Sc. A Et. 2 Ap. 8",
      "SPCLEP TEST",
      "21.03.22 - 23.05.2032",
    ].forEach((line, i) => ctx.fillText(line, 30, 180 + i * 80));
    return c.toDataURL().split(",")[1];
  });
  await page.locator(".idscan input[type=file]").setInputFiles({
    name: "test.png",
    mimeType: "image/png",
    buffer: Buffer.from(sample, "base64"),
  });
  await page
    .getByText("Completează fișa", { exact: true })
    .waitFor({ timeout: 20000 });
  for (const [key, value] of Object.entries({
    cnp: "1960523420017",
    sex: "M",
    given_name: "ANA",
    surname: "POPESCU",
    county: "SV",
    city: "SUCEAVA",
    street: "LUNGA",
    house: "12",
    block: "4",
    stairs: "A",
    floor: "2",
    flat: "8",
    birthCounty: "CJ",
    birthCity: "CLUJ",
  }))
    assert.equal(await page.inputValue("[name=" + key + "]"), value, key);
  await page.fill("[name=house]", "12A");
  await page.getByLabel("Verifică Prenume", { exact: true }).fill("ANA-MARIA");
  assert.equal(await page.inputValue("[name=given_name]"), "ANA-MARIA");
  await page.getByLabel("Verifică Prenume", { exact: true }).fill("ANA");
  await click("Completează fișa");
  assert.equal(await page.inputValue("[name=house]"), "12A");
  await page.getByText(/câmpuri preluate/).waitFor({ timeout: 20000 });
  assert.equal(await page.inputValue("[name=cnp]"), "1960523420017");
  assert.equal(await page.inputValue("[name=surname]"), "POPESCU");
  assert.equal(await page.inputValue("[name=birth]"), "1996-05-23");
  assert.equal(await page.inputValue("[name=issuer]"), "SPCLEP TEST");
  assert.equal(await page.inputValue("[name=issued_on]"), "2022-03-21");
  assert.equal(await page.inputValue("[name=expires_on]"), "2032-05-23");
  assert.equal(await page.inputValue("[name=given_name]"), "ANA");
  await page.fill("[name=given_name]", "Ana");
  await page.fill("[name=surname]", "Test");
  await click("Salvează");
  await page.getByText("Ana Test").first().waitFor();
  await page
    .locator(".person")
    .getByText("Documente", { exact: true })
    .first()
    .click();
  const studio = page.locator(".studio");
  const choose = async (n) =>
    studio.locator("select[aria-label=Document]").selectOption(String(n));
  assert.equal(
    await studio.locator('option[value="100"],option[value="112"]').count(),
    0,
  );
  for (const n of [0, 12]) {
    await choose(n);
    assert.equal(await page.locator(".folio .official").count(), 2);
    await page.getByText(/^2 · Verso/).click();
    assert(
      await page
        .locator(".folio .official")
        .last()
        .evaluate((el) => el.getBoundingClientRect().top < innerHeight),
    );
    await click("← Înapoi");
    await page
      .locator(".person")
      .getByText("Documente", { exact: true })
      .first()
      .click();
  }
  await choose(7);
  assert((await studio.locator(".entry").count()) > 0);
  await studio.getByLabel("Text document").fill("Repetăm parcarea cu spatele");
  await studio.getByText("Semnează", { exact: true }).first().click();
  const canvas = studio.locator("canvas");
  await canvas.scrollIntoViewIfNeeded();
  const box = await canvas.boundingBox();
  await page.mouse.move(box.x + 10, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(box.x + 80, box.y + 40, { steps: 10 });
  await page.mouse.up();
  await studio.getByText("Salvează", { exact: true }).click();
  await studio.getByText("Document salvat").waitFor();
  await page.reload();
  await page.locator(".mobile").click();
  await page.locator("aside").getByText("Elevi", { exact: true }).click();
  await page
    .locator(".person")
    .getByText("Documente", { exact: true })
    .first()
    .click();
  await choose(7);
  assert.equal(
    await studio.getByLabel("Text document").inputValue(),
    "Repetăm parcarea cu spatele",
  );
  assert.equal(await studio.locator(".sig img").count(), 1);
  await studio.getByText("Previzualizare").click();
  assert(await studio.evaluate((e) => e.scrollWidth <= e.clientWidth));
  await page.evaluate(() => (window.print = () => {}));
  await studio.getByText("Tipărește / PDF").click();
  await page.locator(".print article").waitFor({ state: "attached" });
  assert(
    (await page.locator(".print article").textContent()).includes(
      "Repetăm parcarea",
    ),
  );
  await studio.getByText("Editează").click();
  await choose(13);
  const blank = await browser.newPage();
  await blank.setContent("<h1>Fișa test</h1>");
  const pdf = await blank.pdf();
  await blank.close();
  await studio.locator("input[type=file]").setInputFiles({
    name: "model.pdf",
    mimeType: "application/pdf",
    buffer: pdf,
  });
  await studio.getByText("Adaugă rubrică").click({ timeout: 15000 });
  assert.equal(await studio.locator(".scan span").innerText(), "Elena Ionescu");
  await studio.getByText("Salvează", { exact: true }).click();
  await studio.getByText("Document salvat").waitFor();
  await studio.getByText("Închide").click();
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
  await page.locator(".print article").nth(1).waitFor({ state: "attached" });
  await page.emulateMedia({ media: "print" });
  await page.locator("article").first().waitFor();
  assert.equal(await page.locator("article").count(), 2);
  assert((await page.pdf({ preferCSSPageSize: true })).length > 1000);
  console.log("OCR, batch print, mobile, signatures, offline, registration OK");
} finally {
  await browser.close();
}
