export function detect(text: string) {
  const t = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
  const kind = /FISA MEDICALA|CERTIFICAT MEDICAL/.test(t)
    ? "medical"
    : /CARTE DE IDENTITATE|IDENTITY CARD|IDROU/.test(t)
      ? "ci"
      : /PERMIS DE CONDUCERE|DRIVING LICEN[CS]E/.test(t)
        ? "permit"
        : /PSIHOLOG/.test(t)
          ? "psihologic"
          : /CAZIER JUDICIAR/.test(t)
            ? "cazier"
            : /FISA MEDICALA|CERTIFICAT MEDICAL|UNITATE MEDICALA/.test(t)
              ? "medical"
              : /CHITANTA|DOVADA PLATII|TAXA PERMIS/.test(t)
                ? "taxa"
                : "";
  const match = t.match(
    /(?:EXPIRA(?:RE)?|VALABIL[A]?\s+PANA(?:\s+LA(?:\s+DATA\s+DE)?)?|4B)[\s.:\-]*(\d{2})[./-](\d{2})[./-](\d{4})/,
  );
  const iso = match ? match[3] + "-" + match[2] + "-" + match[1] : "";
  const expires =
    iso &&
    Number.isFinite(Date.parse(iso)) &&
    new Date(iso).toISOString().startsWith(iso)
      ? iso
      : "";
  const number = t.match(/(?:^|\n)\s*5[. ]+([A-Z0-9]{5,15})\b/)?.[1] || "";
  const medicalWarning =
    /\b(?:INAPT[A]?|NEAPT[A]?|APT[A]? CONDITIONAT[A]?|RESTRICTII)\b/.test(t);
  const medicalNumber =
    t.match(
      /(?:FISA MEDICALA|CERTIFICAT MEDICAL|INREGISTRARE)\s*(?:NR|NUMAR)[. :]+([A-Z0-9/-]*\d[A-Z0-9/-]*)\b/,
    )?.[1] || "";
  return { kind, expires, number, medicalWarning, medicalNumber };
}

export function parsePermit(raw: string) {
  const t = raw
    .toUpperCase()
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/(\b4)\s+([ABC])/g, "$1$2");
  const data: Record<string, string> = {};
  const dt = (s?: string) => {
    const m = s?.match(/(\d{2})[./ -](\d{2})[./ -](\d{4})/);
    if (!m) return "";
    const value = m[3] + "-" + m[2] + "-" + m[1];
    return Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().startsWith(value)
      ? value
      : "";
  };
  const field = (k: string) =>
    t
      .match(
        new RegExp(
          "(?:^|\\s)" +
            k +
            "[. :)-]+(?:\\n)?(.+?)(?=\\s+(?:4[ABC]|[1-59])[.: ]|\\n|$)",
        ),
      )?.[1]
      ?.trim() || "";
  for (const [k, n] of [
    ["surname", "1"],
    ["given_name", "2"],
  ]) {
    const value = field(n);
    if (
      /^[A-ZĂÎÂȘȚŞŢ '\u2019-]{2,55}$/.test(value) &&
      !/NUME|NAME|PERMIS|DRIVING/.test(value)
    )
      data[k] = value;
  }
  data.birth = dt(field("3"));
  data.permitDate = dt(field("4A"));
  data.permitExpires = dt(field("4B"));
  data.permitBy = field("4C").split(/\s+4D/)[0].slice(0, 70);
  data.permitNo = field("5").match(/^[A-Z0-9]{5,15}\b/)?.[0] || "";
  data.prior = Array.from(
    new Set(
      field("9").match(
        /\b(?:AM|A1|A2|A|B1|BE|B|C1E|C1|CE|C|D1E|D1|DE|D|TR1?|TB|TV)\b/g,
      ) || [],
    ),
  ).join("; ");
  return Object.fromEntries(Object.entries(data).filter(([, v]) => v));
}
