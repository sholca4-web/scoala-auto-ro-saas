import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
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
try {
  await p.goto(process.env.LOCAL_TEST || "http://localhost:3000");
  await p.locator("aside").getByText("Dosare", { exact: true }).click();
  await p.locator(".hubOpen").click();
  await p
    .locator(".hub")
    .getByText("Dosare incomplete", { exact: true })
    .click();
  assert.match(await p.locator(".hub p").first().innerText(), /\w/);
  await p.locator(".hub button[aria-label]").first().click();
  await click("Carduri");
  await click("Listă");
  await click("Scanează model");
  const data = await p.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = 1100;
    c.height = 650;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = "black";
    ctx.font = "58px Arial";
    ctx.fillText("CERERE", 400, 110);
    ctx.fillText("Nume: ...................", 70, 245);
    for (const x of [70, 550, 1030]) ctx.fillRect(x, 320, 4, 284);
    for (const y of [320, 460, 600]) ctx.fillRect(70, y, 964, 4);
    return c.toDataURL().split(",")[1];
  });
  await p
    .locator(".scanbox input[type=file]")
    .first()
    .setInputFiles({
      name: "formular.png",
      mimeType: "image/png",
      buffer: Buffer.from(data, "base64"),
    });
  const box = p.locator(".scanbox textarea");
  await p.waitForFunction(
    () => document.querySelector(".scanbox textarea")?.value.includes("CERERE"),
    null,
    { timeout: 30000 },
  );
  assert.equal(
    await p.locator(".scanbox select").nth(1).inputValue(),
    "Cerere",
  );
  assert.ok((await box.inputValue()).includes("|||"));
  await box.fill("CERERE {{Nume complet}}\n|Școală|Dată|\n| | |");
  await click("+ Pagină");
  await box.fill("Verso model");
  await click("Salvează modelul");
  await p
    .getByText(/Model salvat/)
    .first()
    .waitFor();
  await p.reload();
  await p.locator("aside").getByText("Dosare", { exact: true }).click();
  await p.locator('button[aria-label^="Tipărește pentru"]').first().click();
  await p.getByLabel("Model de tipărit").selectOption("1000");
  assert.equal(await p.locator(".scannedPage").count(), 2);
  assert.match(
    await p.locator(".scannedPage").first().innerText(),
    /^CERERE [A-Z]+ [A-Z]+/,
  );
  assert.equal(await p.locator(".scannedPage td").count(), 4);
  for (const name of ["Word", "PDF editabil"]) {
    const download = p.waitForEvent("download", { timeout: 20000 });
    await click(name);
    const bytes = await readFile(await (await download).path());
    if (name === "Word") assert.equal(bytes.subarray(0, 2).toString(), "PK");
    else {
      const pdf = await PDFDocument.load(bytes);
      assert.equal(pdf.getPageCount(), 2);
      assert.equal(pdf.getForm().getFields().length, 6);
      assert.equal(pdf.getForm().getTextField("camp2").getText(), "Școală");
    }
  }
  assert.deepEqual(errors, []);
  console.log("Scan OK");
} finally {
  await browser.close();
}
