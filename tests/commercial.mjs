import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--no-sandbox"],
});
try {
  const p = await browser.newPage({ serviceWorkers: "block" });
  p.setDefaultTimeout(5000);
  for (const width of [320, 390, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    for (const path of ["prezentare", "ghid", ""]) {
      await p.goto("http://localhost:3000/" + path);
      await p.locator(path ? ".sales" : ".scenic").waitFor();
      await p.evaluate(() => document.fonts.ready);
      assert(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
        width + " " + path,
      );
      if (path === "prezentare") {
        await p.getByText("Camion cu remorcă").first().click();
        await p.getByText("Marchează ca efectuată").click();
        await p.getByText(/1\/4 efectuate/).waitFor();
      }
    }
  }
  await p.getByTitle("Actualizează", { exact: true }).click();
  await p.getByText("Aplicația este la zi.").waitFor();
  await p.route("**/version.json", (r) =>
    r.fulfill({ json: { id: "next-build" } }),
  );
  await p.evaluate(() => window.dispatchEvent(new Event("focus")));
  await p.getByTitle("Versiune nouă · Actualizează").waitFor();
  console.log("Demo, guide, responsive layout and update detection OK");
} finally {
  await browser.close();
}
