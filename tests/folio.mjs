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
  await click("Elev nou");
  await fill("surname", "Test");
  await fill("given_name", "Cursant");
  await fill("ren", "REN-TEST");
  await fill("address", "Adresă pentru test");
  if (process.env.SCREEN) await p.screenshot({ path: "../enroll.png" });
  await p.locator("#savePrint").click();
  await p.locator(".official").first().waitFor();
  const pick = (i) =>
    p.selectOption('[aria-label="Model de tipărit"]', String(i));
  async function check(n) {
    await p.emulateMedia({ media: "print" });
    const info = await p
      .locator(".official,.leaf")
      .evaluateAll((els) =>
        els.map((e) => [
          e.scrollHeight - e.clientHeight,
          e.scrollWidth - e.clientWidth,
        ]),
      );
    console.log(n, JSON.stringify(info));
    if (process.env.SCREEN)
      await p.pdf({ path: "../folio" + n + ".pdf", preferCSSPageSize: true });
    if (info.some((r) => r.some((x) => x > 3))) errors.push("overflow " + n);
    await p.emulateMedia({ media: "screen" });
  }
  for (const i of [0, 1, 2, 3, 4]) {
    await pick(i);
    if (i === 0) {
      assert.equal(await p.locator(".official").count(), 2);
      assert.match(
        await p.locator(".official").last().innerText(),
        /VIII. ALTE CLAUZE/,
      );
    }
    if (i === 1) {
      assert.equal(await p.locator(".official").count(), 2);
      assert.match(
        await p.locator(".official").last().innerText(),
        /CERTIFICAT DE ABSOLVIRE/,
      );
    }
    await check(i);
  }
  await pick(1);
  await click("Ajustează tabelul");
  const cell = p.locator(".examhead tr").nth(4).locator("td").nth(2);
  const before = await cell.boundingBox();
  await cell.click();
  await click("Mai lată");
  await click("Rând +");
  await click("Salvează formatul");
  await p.getByText(/Format salvat/).waitFor();
  const after = await cell.boundingBox();
  assert(after.width > before.width && after.height > before.height);
  await pick(2);
  await pick(1);
  await p.locator(".examhead colgroup").waitFor({ state: "attached" });
  assert(Math.abs((await cell.boundingBox()).width - after.width) < 1);
  await pick(3);
  assert.equal(
    await p
      .locator('[data-pages="8-1"] .leaf:first-child .enrolRequest')
      .count(),
    1,
  );
  const road = p.locator("table.road").first();
  assert.equal(await road.locator("tr").count(), 22);
  const boxes = await road
    .locator("tr:nth-child(3) td")
    .evaluateAll((cells) =>
      cells.map((c) => c.getBoundingClientRect().toJSON()),
    );
  assert.equal(boxes.length, 10);
  assert(boxes[0].height >= (7.5 * 96) / 25.4);
  assert(
    boxes[4].width > 2 * boxes[0].width && boxes[8].width > boxes[0].width,
  );

  const practiceRows = p.locator(".road tr:nth-child(n+3)");
  assert.equal(await practiceRows.count(), 40);
  assert((await practiceRows.allTextContents()).every((t) => !t.trim()));
  const practiceMode = p.getByLabel("Evidență practică");
  await practiceMode.selectOption("compact");
  assert.equal(await p.locator(".road").count(), 1);
  assert.equal(await practiceRows.count(), 40);
  await check("compact");
  await practiceMode.selectOption("hand");
  for (const [mode, count] of [
    ["long", 4],
    ["side0", 1],
    ["side1", 1],
    ["side2", 1],
    ["side3", 1],
    ["front", 2],
    ["back", 2],
    ["read", 8],
    ["both", 4],
  ]) {
    await p.selectOption('[aria-label="Așezare caiet"]', mode);
    assert.equal(await p.locator(".spread,.single").count(), count);
    if (mode === "long")
      assert.deepEqual(
        await p
          .locator(".spread[data-rotate=true]")
          .evaluateAll((es) => es.map((e) => e.dataset.pages)),
        ["2-7", "4-5"],
      );
    await check(mode);
  }
  assert.deepEqual(
    await p
      .locator(".spread")
      .evaluateAll((els) => els.map((e) => e.dataset.pages)),
    ["8-1", "2-7", "6-3", "4-5"],
  );
  assert((await p.locator(".folioPages").innerText()).includes("TEST CURSANT"));
  assert((await p.locator(".folioPages").innerText()).includes("REN-TEST"));
  await p.selectOption('[aria-label="Completare"]', "1");
  assert(
    !(await p.locator(".folioPages").innerText()).includes("TEST CURSANT"),
  );
  await click("← Înapoi");
  await click("Documente și tipărire");
  for (const i of [5, 6, 7, 8, 9, 10, 11, 12]) {
    await pick(i);
    await check(i);
  }
  await click("← Înapoi");
  await click("Fișă elev");
  assert.equal(await p.inputValue("[name=ren]"), "REN-TEST");
  await fill("given_name", "Modificat");
  await p.selectOption('[aria-label="Formulare complete"]', "2");
  await p.locator(".request").waitFor();
  assert((await p.locator(".request").innerText()).includes("TEST MODIFICAT"));
  await click("← Înapoi");
  await click("Fișă elev");
  await p.setViewportSize({ width: 375, height: 812 });
  assert(
    await p
      .locator(".enroll")
      .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
  );
  assert.deepEqual(errors, []);
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(-400), errors);
  throw e;
} finally {
  await browser.close();
}
