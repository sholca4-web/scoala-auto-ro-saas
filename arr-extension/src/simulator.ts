import { profiles, valid } from "./protocol.js";
import { execute } from "./adapter.js";
const output = document.querySelector("output")!;
const key = location.hash.slice(1);
const labels: Record<string, string> = {
  done: "Verificat • simulare încheiată",
  captcha: "Oprit la CAPTCHA",
  conflict: "Conflict • date păstrate",
  changed: "Formular modificat • oprit",
  uncertain: "Rezultat incert • verifică manual",
};
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (
    sender.id !== chrome.runtime.id ||
    sender.tab ||
    (sender.url && sender.url !== chrome.runtime.getURL("worker.js")) ||
    message.key !== key ||
    !valid(message.job)
  )
    return;
  const job: import("./protocol.js").Job = message.job;
  const form = document.querySelector("form")!;
  const fixture = profiles[job.profile];
  if (job.kind === "read")
    for (const [k, v] of Object.entries(fixture))
      (form.elements.namedItem(k) as HTMLInputElement).value = v;
  if (job.kind === "conflict")
    (form.elements.namedItem("surname") as HTMLInputElement).value =
      "Alt exemplu";
  if (job.kind === "changed") form.dataset.simulator = "2";
  if (job.kind === "captcha")
    document.querySelector<HTMLElement>("#challenge")!.dataset.captcha =
      "required";
  const result = execute(document, job);
  output.textContent = labels[result.state];
  document.querySelector("small")!.textContent =
    "Operațiunea " +
    job.id.slice(0, 8) +
    " · " +
    (job.kind === "read" ? "Citire" : "Completare");
  reply(result);
});
