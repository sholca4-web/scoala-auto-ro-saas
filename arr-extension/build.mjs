import { readFile, writeFile, copyFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import Zip from "jszip";
const dir = "arr-extension/",
  zip = new Zip();
const manifest = JSON.parse(await readFile(dir + "manifest.json", "utf8"));
const id = createHash("sha256")
  .update(Buffer.from(manifest.key, "base64"))
  .digest("hex")
  .slice(0, 32)
  .replace(/./g, (x) => String.fromCharCode(97 + parseInt(x, 16)));
if (!(await readFile("lib/arr-id.ts", "utf8")).includes('"' + id + '"'))
  throw Error("ID diferit");
for (const name of [
  "manifest.json",
  "simulator.html",
  "worker.js",
  "adapter.js",
  "protocol.js",
  "simulator.js",
]) {
  if (!name.endsWith(".js")) await copyFile(dir + name, dir + "dist/" + name);
  zip.file(name, await readFile(dir + "dist/" + name), {
    date: new Date("2025-01-01T00:00:00Z"),
  });
}
await writeFile(
  "public/AutoPilot-ARR-Connect.zip",
  await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }),
);
