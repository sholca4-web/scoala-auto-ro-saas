export function detect(text: string) {
  const t = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
  const kind = /CARTE DE IDENTITATE|IDENTITY CARD|IDROU/.test(t)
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
    /(?:EXPIRA(?:RE)?|VALABIL[A]? PANA(?: LA(?: DATA DE)?)?|4B)[ .:\-]*(\d{2})[./-](\d{2})[./-](\d{4})/,
  );
  const iso = match ? match[3] + "-" + match[2] + "-" + match[1] : "";
  const expires =
    iso &&
    Number.isFinite(Date.parse(iso)) &&
    new Date(iso).toISOString().startsWith(iso)
      ? iso
      : "";
  const number = t.match(/(?:^|\n)\s*5[. ]+([A-Z0-9]{5,15})\b/)?.[1] || "";
  return { kind, expires, number };
}
