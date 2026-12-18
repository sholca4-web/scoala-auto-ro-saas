// Run against next dev on port 3001 with NEXT_PUBLIC_SUPABASE_URL=https://test.invalid and a dummy public key.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ["--no-sandbox"],
});
try {
  const page = await browser.newPage({ serviceWorkers: "block" });
  page.setDefaultTimeout(6000);
  page.on("pageerror", console.error);
  const schools = ["Arad", "Brașov"].map((name) => ({
    name,
    school_id: name,
    role_name: "office",
    display_name: "Test",
    status: "active",
    expires_at: "2099-01-01",
  }));
  let account = "one";
  const unfiltered = [];
  await page.route("**/*", async (route) => {
    if (new URL(route.request().url()).hostname === "localhost")
      return route.continue();
    const url = new URL(route.request().url()),
      t = url.pathname.split("/").pop();
    let data = [];
    const s = url.searchParams.get("school_id")?.slice(3);
    if (t === "token")
      data = {
        user: { id: account },
        access_token: [
          { alg: "HS256" },
          { aal: "aal1", exp: Math.floor(Date.now() / 1000) + 3600 },
          "test",
        ]
          .map((x) => Buffer.from(JSON.stringify(x)).toString("base64url"))
          .join("."),
        refresh_token: "fake",
        token_type: "bearer",
        expires_in: 3600,
      };
    else if (t === "owner_access") data = false;
    else if (t === "my_schools")
      data = account === "one" ? schools : schools.slice(1);
    else if (t === "logout" || t === "accept_admin") data = {};
    else if (!s) unfiltered.push(t);
    else if (t === "schools") data = schools.filter((x) => x.school_id === s);
    else if (t === "students")
      data = [
        {
          school_id: s,
          id: "same",
          given_name: "Elev",
          surname: s,
          registration: "1",
          category: "B",
        },
      ];
    await route.fulfill({ json: data });
  });
  await page.goto("http://localhost:3001");
  async function login() {
    await page.fill("[name=email]", account + "@example.com");
    await page.fill("[name=password]", "test-only");
    await page.locator("form .primary").click();
  }
  async function inspect(name, other) {
    await page.locator(".school strong").getByText(name).waitFor();
    await page.getByText("Elev nou", { exact: true }).waitFor();
    await page.locator("aside").getByText("Elevi", { exact: true }).click();
    await page.getByText("Elev " + name, { exact: true }).waitFor();
    assert.equal(
      await page.getByText("Elev " + other, { exact: true }).count(),
      0,
    );
  }
  await login();
  await page.locator(".login button").filter({ hasText: "Arad" }).click();
  await inspect("Arad", "Brașov");
  await page.getByText("Schimbă școala").click();
  await page.locator(".login button").filter({ hasText: "Brașov" }).click();
  await inspect("Brașov", "Arad");
  await page.locator(".profile button").click();
  await page.locator("[name=email]").waitFor();
  account = "two";
  await login();
  await inspect("Brașov", "Arad");
  assert.equal(await page.getByText("Schimbă școala").count(), 0);
  assert.deepEqual(unfiltered, []);
  console.log("Choice, switching, logout and single-school sign-in OK");
} finally {
  await browser.close();
}
