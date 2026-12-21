export const profiles = {
  a: { surname: "Exemplu", given: "Ada", category: "B", registry: "SIM-001" },
  b: { surname: "Test", given: "Dorin", category: "CE", registry: "SIM-002" },
} as const;
export const modes = [
  "read",
  "fill",
  "conflict",
  "changed",
  "captcha",
  "uncertain",
] as const;
export type Job = {
  id: string;
  kind: (typeof modes)[number];
  profile: keyof typeof profiles;
  installation: string;
};
export const uuid = (v: unknown): v is string =>
  typeof v === "string" &&
  /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(v);
export function valid(j: any): j is Job {
  return (
    j &&
    uuid(j.id) &&
    uuid(j.installation) &&
    modes.includes(j.kind) &&
    Object.hasOwn(profiles, j.profile) &&
    typeof j.profile === "string"
  );
}
