import type { Data, Row } from "./data";
export const vehicles: Record<string, number> = {
  AM: 2,
  A1: 1,
  A2: 1,
  A: 1,
  B1: 0,
  B: 0,
  BE: 9,
  C1: 3,
  C: 3,
  C1E: 4,
  CE: 4,
  D1: 10,
  D: 5,
  D1E: 11,
  DE: 11,
  Tr: 6,
  Tr1: 6,
  Tb: 8,
  Tv: 7,
};
export function available(d: Data, keep?: string) {
  const enabled = d.schools[0]?.paperwork?.categories;
  return Object.keys(vehicles).filter(
    (k) => k === keep || !Array.isArray(enabled) || enabled.includes(k),
  );
}
export function checkClass(d: Data, v: Row) {
  if (!available(d).includes(v.category))
    throw Error("Categoria nu este activă la școală.");
  const i = d.instructors.find((x) => x.id === v.instructor_id);
  if (i?.categories && !i.categories.includes(v.category))
    throw Error("Alege un instructor pentru categoria " + v.category);
}
export function selection(
  keys: string[],
  current: string[],
  submit: (codes: string[]) => any,
) {
  return {
    title: "Categorii autorizate",
    fields: Object.fromEntries(keys.map((k) => [k, [k, "checkbox", true]])),
    initial: Object.fromEntries(keys.map((k) => [k, current.includes(k)])),
    submit: (v: Row) => {
      const codes = keys.filter((k) => v[k]);
      if (!codes.length) throw Error("Selectează cel puțin o categorie.");
      return submit(codes);
    },
  };
}
