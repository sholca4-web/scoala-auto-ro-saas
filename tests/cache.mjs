import { readdirSync, writeFileSync } from "node:fs";
const assets = [
  ...readdirSync("out/apex").map((x) => "/apex/" + x),
  ...readdirSync("out/ocr").map((x) => "/ocr/" + x),
  "/",
  "/manifest.webmanifest",
  "/icon.svg",
  "/drive.svg",
  ...readdirSync("out/_next/static", { recursive: true })
    .filter((x) => /\.(js|css|woff2)$/.test(x))
    .map((x) => "/_next/static/" + x),
];
writeFileSync(
  "out/sw.js",
  `const v='auto-${Date.now()}'
oninstall=e=>e.waitUntil(caches.open(v).then(c=>c.addAll(${JSON.stringify(assets)})))
onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('auto-')&&k!==v).map(k=>caches.delete(k)))))
onfetch=e=>{let u=new URL(e.request.url);if(u.origin===location.origin&&e.request.method==='GET')e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))}
`,
);
