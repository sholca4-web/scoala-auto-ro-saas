const makes: Record<string, string> = {
  WVW: "Volkswagen",
  WVG: "Volkswagen",
  TMB: "Škoda",
  UU1: "Dacia",
  VF1: "Renault",
  WBA: "BMW",
  WAU: "Audi",
  VF3: "Peugeot",
  VF7: "Citroën",
  W0L: "Opel",
  WDB: "Mercedes-Benz",
  ZFA: "Fiat",
  WF0: "Ford",
  VSS: "SEAT",
};
// European type identifiers only. Ambiguous series are left for manual entry.
const series: Record<string, string> = {
  TMB1Z: "Octavia II",
  TMB5E: "Octavia III",
  TMBNX: "Octavia IV",
  TMB3T: "Superb II",
  TMB3V: "Superb III",
  TMBNJ: "Fabia III",
  WVW3C: "Passat",
  WVW6R: "Polo",
  WVW6C: "Polo",
  WVWCD: "Golf VIII",
  WAU8V: "A3",
  WAU8P: "A3",
  WAU8K: "A4",
  WAU8W: "A4",
  WAU4G: "A6",
};
export function suggest(form: HTMLFormElement, vin: string) {
  const make = form.elements.namedItem("make") as HTMLInputElement;
  if (!make) return;
  const code = vin.trim().toUpperCase();
  if (!make.value || make.dataset.auto === make.value) {
    make.value = /^[A-HJ-NPR-Z0-9]{17}$/.test(code)
      ? makes[code.slice(0, 3)] || ""
      : "";
    make.dataset.auto = make.value;
  }
  const model = form.elements.namedItem("model") as HTMLInputElement;
  if (model && (!model.value || model.value === model.dataset.auto)) {
    model.value =
      make.value &&
      make.value === makes[code.slice(0, 3)] &&
      /^[A-HJ-NPR-Z0-9]{17}$/.test(code)
        ? series[code.slice(0, 3) + code.slice(6, 8)] || ""
        : "";
    model.dataset.auto = model.value;
  }
}
export function vehicleImage(v: any, all: any[], fallback: string) {
  const norm = (a: string) => a?.trim().toLowerCase().replace(/\s+/g, " ");
  const same =
    v &&
    norm(v.make) &&
    norm(v.model) &&
    all.find(
      (x) =>
        x.photo &&
        x.category === v.category &&
        norm(x.make) === norm(v.make) &&
        norm(x.model) === norm(v.model),
    );
  const photo = v?.photo || same?.photo;
  if (photo?.startsWith("data:image/webp;base64,")) return photo;
  const vin = v?.vin?.trim().toUpperCase() || "";
  if (v?.category !== "B" || !/^[A-HJ-NPR-Z0-9]{17}$/.test(vin))
    return fallback;
  const model =
    norm(v.model) || norm(series[vin.slice(0, 3) + vin.slice(6, 8)]);
  const make = norm(v.make) || norm(makes[vin.slice(0, 3)]);
  const library: Record<string, Record<string, string>> = {
    volkswagen: { passat: "passat", golf: "0", polo: "0" },
    skoda: { octavia: "octavia", superb: "octavia", fabia: "0" },
    audi: { a3: "a4", a4: "a4", a6: "a4" },
    dacia: { logan: "logan", duster: "duster" },
    renault: { clio: "clio" },
    bmw: { "3": "bmw", "seria 3": "bmw", "series 3": "bmw" },
  };
  const options =
    library[make === "vw" ? "volkswagen" : make === "škoda" ? "skoda" : make];
  const key =
    options &&
    Object.keys(options).find((k) => model === k || model?.startsWith(k + " "));
  return key ? "/apex/" + options[key] + ".webp" : fallback;
}
