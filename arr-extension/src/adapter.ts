import { profiles, type Job } from "./protocol.js";
export function execute(doc: Document, job: Job) {
  if (doc.querySelector("[data-captcha]")) return { state: "captcha" };
  const form = doc.querySelector<HTMLFormElement>("form[data-simulator='1']");
  const person = profiles[job.profile];
  const keys = Object.keys(person) as Array<keyof typeof person>;
  if (!form || form.elements.length !== keys.length)
    return { state: "changed" };
  const fields = keys.map((k) => form.elements.namedItem(k));
  if (
    fields.some(
      (el) =>
        !(el instanceof HTMLInputElement) ||
        el.type !== "text" ||
        el.disabled ||
        el.readOnly ||
        !el.getClientRects().length,
    )
  )
    return { state: "changed" };
  const inputs = fields as HTMLInputElement[];
  if (inputs.some((el, i) => el.value && el.value !== person[keys[i]]))
    return { state: "conflict" };
  if (job.kind !== "read")
    inputs.forEach((el, i) => {
      el.value = person[keys[i]];
      el.dispatchEvent(new Event("input", { bubbles: true }));
    });
  const values = inputs.map((el) => el.value);
  if (values.some((v, i) => v !== person[keys[i]]))
    return { state: "conflict" };
  if (job.kind === "uncertain") return { state: "uncertain" };
  return { state: "done", values };
}
