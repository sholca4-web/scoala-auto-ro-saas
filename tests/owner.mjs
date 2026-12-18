import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({ serviceWorkers: "block" });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const jwt = [
    { alg: "HS256" },
    { aal: "aal1", exp: Math.floor(Date.now() / 1000) + 3600 },
    "test",
  ]
    .map((x) => Buffer.from(JSON.stringify(x)).toString("base64url"))
    .join(".");
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "localhost") return route.continue();
    const t = url.pathname.split("/").pop();
    if (!url.hostname.endsWith(".supabase.co")) return route.abort();
    const data =
      t === "token"
        ? {
            user: { id: "owner" },
            access_token: jwt,
            refresh_token: "test",
            token_type: "bearer",
            expires_in: 3600,
          }
        : t === "owner_access"
          ? true
          : [];
    return route.fulfill({ json: data });
  });
  await page.goto("http://localhost:3001");
  await page.fill("[name=email]", "owner@example.invalid");
  await page.fill("[name=password]", "test-only");
  await page.locator("form .primary").click();
  await page.locator(".owner").waitFor();
  assert.equal(await page.locator(".counts b").first().innerText(), "0");
  for (const width of [1440, 375]) {
    await page.setViewportSize({ width, height: 890 });
    for (const button of await page.locator(".ownerTabs button").all()) {
      await button.click();
      assert(
        await page.evaluate(() => document.body.scrollWidth <= innerWidth),
        await button.innerText(),
      );
    }
    await page.locator(".ownerTabs button").first().click();
    if (process.env.SCREEN)
      await page.screenshot({ path: process.env.SCREEN + width + ".png" });
  }
  await page.getByText("Școală nouă", { exact: true }).first().click();
  await page.locator("input[name=mail]").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Owner, empty state, tabs, responsive layout and invitation form OK",
  );
} finally {
  await browser.close();
}
