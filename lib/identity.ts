type Values = Record<string, string>;
function iso(y: number, m: number, d: number) {
  const value = new Date(Date.UTC(y, m - 1, d));
  return value.getUTCFullYear() === y &&
    value.getUTCMonth() === m - 1 &&
    value.getUTCDate() === d
    ? value.toISOString().slice(0, 10)
    : "";
}
export function validCnp(c: string) {
  if (!/^[1-9]\d{12}$/.test(c)) return false;
  const digit =
    [..."279146358279"].reduce((t, k, i) => t + Number(k) * Number(c[i]), 0) %
    11;
  return (digit === 10 ? 1 : digit) === +c[12];
}
function plausible(s: string) {
  return (
    !/(.)\1\1|\b(?:NAN|NULL|ADDRESS|ADRESSE|DOMICILE|ROMANIA|CARD|IDENTITY|IDENTITATE|SERIA|CNP|SEX|FAMILY|LAST|FIRST|NAME|NOM|PRENOM|GIVEN|NATIONALITY|NUME|PRENUME|SURNAME|PLACE|BIRTH)\b/.test(
      s,
    ) &&
    /^[A-ZĂÂÎȘȚ][A-ZĂÂÎȘȚ'’-]*(?: [A-ZĂÂÎȘȚ][A-ZĂÂÎȘȚ'’-]*){0,4}$/.test(s) &&
    s.split(" ").every((x) => x.length >= 2) &&
    s.length <= 60
  );
}
export function parseCI(raw: string) {
  const t = raw
    .toUpperCase()
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/Ş/g, "Ș")
    .replace(/Ţ/g, "Ț");
  const out: Values = {};
  const put = (k: string, s?: string) => {
    if (s?.trim()) out[k] = s.trim();
  };
  const candidates = Array.from(
    t.matchAll(
      /(?:C[ .]?N[ .]?P[.: ]*|\b)([1-9IOLSB](?:[ .-]*[0-9OILSB|]){12})(?![A-Z0-9])/g,
    ),
    (m) =>
      m[1]
        .replace(/[ .-]/g, "")
        .replace(/O/g, "0")
        .replace(/[IL|]/g, "1")
        .replace(/S/g, "5")
        .replace(/B/g, "8"),
  );
  const c = candidates.find(validCnp);
  if (c) put("cnp", c);
  if (c && validCnp(c) && +c[0] <= 6) {
    put(
      "birth",
      iso(
        [0, 1900, 1900, 1800, 1800, 2000, 2000][+c[0]] + +c.slice(1, 3),
        +c.slice(3, 5),
        +c.slice(5, 7),
      ),
    );
    put("sex", +c[0] % 2 ? "M" : "F");
  }
  const mrz = t
    .replace(/ /g, "")
    .replace(/[«]/g, "<<")
    .replace(/[‹〈]/g, "<")
    .match(/(?:[I1]DR[O0]U)([A-Z]+(?:<[A-Z]+)*)<<([A-Z]+(?:<[A-Z]+)*)/);
  const lines = t
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
  const last = /\b(?:NUME(?:LE)?|SURNAME|LAST\s*NAME|FAMILY\s*NAME|NOM)\b/;
  const first =
    /\b(?:PRENUME(?:LE)?|GIVEN\s*NAMES?|FIRST\s*NAMES?|PR[EÉ]NOMS?)\b/;
  const header =
    /^(?:\d+[. ]+)?(?:NUME|PRENUME|SEX|CNP|CET[ĂA][ȚT]EN|DOMICILI|ROM[ÂA]NIA|LOC(?:UL)? NA|DATA |EMIS |VALABIL|NATIONALITY|SERIA|IDROU)/;
  function name(key: string, label: RegExp, alt?: string) {
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(label);
      if (!m) continue;
      for (let j = i; j <= i + 3 && j < lines.length; j++) {
        if (j > i && (key === "surname" ? first : last).test(lines[j])) break;
        let v = j === i ? lines[j].slice(m.index! + m[0].length) : lines[j];
        v = v
          .replace(
            /(?:LAST|FIRST|FAMILY|GIVEN)\s*NAMES?|SURNAME|PR[EÉ]NOMS?|\bNOM\b|\b(?:LAST|FIRST|NAMES?|GIVEN)\b/g,
            " ",
          )
          .split(/\b(?:PRENUME|CET[ĂA][ȚT]ENIE|SEX|CNP|LOCUL)\b/)[0]
          .replace(/^[^A-ZĂÂÎȘȚ]+|[^A-ZĂÂÎȘȚ]+$/g, "")
          .replace(/\s+/g, " ");
        if (!v) continue;
        if (header.test(v) || last.test(v) || first.test(v)) break;
        if (!plausible(v)) continue;
        if (
          /^[A-ZĂÂÎȘȚ][A-ZĂÂÎȘȚ '’-]{1,60}$/.test(v) &&
          !/\b(?:FIRST|LAST|NAME|NAMES|GIVEN|SURNAME|FAMILY|NOM|PRENOM|ROM[ÂA]N[ĂA])\b/.test(
            v,
          )
        )
          return put(key, v);
      }
    }
    if (alt && plausible(alt.replace(/</g, " ")))
      put(key, alt.replace(/</g, " "));
  }
  name("surname", last, mrz?.[1]);
  name("given_name", first, mrz?.[2]);
  put("ci_series", t.match(/\bSERIA\s*[:.]?\s*([A-Z]{2})\b/)?.[1]);
  put(
    "ci_number",
    t.match(
      /(?:SERIA\s*[A-Z]{2}\s*|\b)(?:NR\.?|NUMĂR DOCUMENT)\s*:?\s*(\d{6,9})\b/,
    )?.[1],
  );
  const serial = t.match(
    /\bSERIA\s*[:.]?\s*([A-Z]{2})\s*(?:NR[.: ]*)?(\d{6})\b/,
  );
  if (serial) {
    put("ci_series", serial[1]);
    put("ci_number", serial[2]);
  }
  const spaced = t.match(
    /\bSER[I1]A[. :]*([A-Z]) *([A-Z])[ .:]*(?:N[R]?|N°)[ .:]*(\d(?: *\d){5})\b/,
  );
  if (spaced) {
    out.ci_series = spaced[1] + spaced[2];
    out.ci_number = spaced[3].replace(/ /g, "");
  }
  const machine = t
    .replace(/ /g, "")
    .match(/(?:^|\n)([A-Z]{2})(\d{6})<\dR[O0]U(\d{6})\d([MF])(\d{6})\d/);
  if (machine) {
    out.ci_series ||= machine[1];
    out.ci_number ||= machine[2];
    out.sex ||= machine[4];
    const expiry = machine[5];
    put(
      "expires_on",
      iso(
        2000 + Number(expiry.slice(0, 2)),
        Number(expiry.slice(2, 4)),
        Number(expiry.slice(4)),
      ),
    );
  }
  const dateText = t
    .replace(/[–—−]/g, "-")
    .replace(
      /([0-9OIL]{2}) *[.,/\-] *([0-9OIL]{2}) *[.,/\-] *([0-9OIL]{4}|[0-9OIL]{2})(?!\d)/g,
      (_, d, m, y) =>
        [d, m, y].join(".").replace(/O/g, "0").replace(/[IL]/g, "1"),
    );
  const pair = dateText.match(
    /\b(\d{2})\.(\d{2})\.(\d{4}|\d{2})[\s\-:/]+(\d{2})\.(\d{2})\.(\d{4})\b/,
  );
  const dates = new Set<string>();
  if (pair) {
    const y = +pair[6],
      start =
        pair[3].length === 4
          ? +pair[3]
          : Math.floor(y / 100) * 100 +
            +pair[3] -
            (+pair[3] > y % 100 ? 100 : 0);
    dates.add(iso(start, +pair[2], +pair[1]));
    dates.add(iso(y, +pair[5], +pair[4]));
  }
  for (const match of dateText.matchAll(/\b(\d{2})\.(\d{2})\.(\d{4})\b/g)) {
    const value = iso(+match[3], +match[2], +match[1]);
    if (!value || value === out.birth) continue;
    dates.add(value);
    const before = dateText
      .slice(0, match.index)
      .split("\n")
      .slice(-2)
      .join(" ")
      .split(/\d{2}\.\d{2}\.\d{4}/)
      .pop()!;
    if (/EXPIR|VALID UNTIL|VALABIL[ĂA]? P[ÂA]N/.test(before))
      put("expires_on", value);
    else if (/EMITER|ELIBER[ĂA]R|DATE OF ISSUE/.test(before))
      put("issued_on", value);
  }
  const valid = [...dates].filter((v) => v && v !== out.birth).sort();
  if (
    valid.length === 2 &&
    +valid[1].slice(0, 4) - +valid[0].slice(0, 4) <= 20
  ) {
    put("issued_on", valid[0]);
    put("expires_on", valid[1]);
  }
  if (/ROM[ÂA]N[ĂA](?![A-ZĂÂÎȘȚ])/.test(t)) put("citizenship", "ROMÂNĂ");
  if (!out.sex)
    put(
      "sex",
      t.match(
        /\bSEX(?:UL|E)?(?:[\s/|:.-]+SEX(?:E)?)*[\s/|:.-]+([MF])\b/,
      )?.[1] ||
        lines.find(
          (l, i) =>
            /^[MF]$/.test(l) &&
            lines.slice(Math.max(i - 2, 0), i).some((v) => /\bSEX/.test(v)),
        ) ||
        t.match(/\bROM[ÂA]N[ĂA]\s+([MF])\b/)?.[1],
    );
  const birthLabel =
    /\b(?:LOC(?:UL)? NA[ȘS]TERII|LIEU DE NAISSANCE|PLACE OF BIRTH)\b/;
  const home =
    /\b(?:DOM[I1]C[I1]L[I1]U(?:L)?|DOMICILE|ADRESSE|ADRES[AĂ]|ADDRESS)\b/;
  const street =
    /\b(?:STRADA|STR|BD|B-DUL|BDUL|BULEVARDUL|CALEA|ALEEA|[ȘS]OS(?:EAUA)?|INTRAREA)[. ]+/;
  const clean = (v: string) =>
    v
      .replace(/[|,;]+/g, " ")
      .replace(/([a-zĂÂÎȘȚ0-9])\.(?=[A-ZĂÂÎȘȚ0-9])/gi, "$1. ")
      .replace(/\s+/g, " ")
      .trim();
  function area(label: RegExp, stop: RegExp) {
    const i = lines.findIndex((l) => label.test(l));
    if (i < 0) return "";
    const parts = [];
    for (let j = i; j < Math.min(lines.length, i + 5); j++) {
      const l = lines[j],
        stopAt = l.search(stop);
      let piece = stopAt < 0 ? l : l.slice(0, stopAt);
      if (j === i) piece = piece.slice(piece.search(label));
      piece = piece
        .replace(label, "")
        .replace(label, "")
        .replace(label, "")
        .replace(/^[^A-ZĂÂÎȘȚ0-9]+/, "");
      if (piece) parts.push(piece);
      if (stopAt >= 0) break;
    }
    return clean(parts.join(" "));
  }
  const end =
    /\b(?:ELIBERAT|EMIS|DELIVR|ISSUED|VALID|VALABIL|SPCLEP|SPCEP|IDROU|CNP|EXPIR)|\d{2}[./-]\d{2}[./-]\d{2}/;
  let addr = area(home, end).replace(
    /^(?:DOMICILE|ADRESSE|ADDRESS|ADRES[AĂ]|[\s/:|.-])+/,
    "",
  );
  if (!addr || (!street.test(addr) && lines.some((l) => street.test(l)))) {
    const i = lines.findIndex((l) => street.test(l));
    if (i >= 0)
      addr = clean(
        [
          i > 0 && /\b(?:JUD|MUN|SAT|COM|SECTOR)\b/.test(lines[i - 1])
            ? lines[i - 1]
            : "",
          lines[i],
          /^(?:NR|BL|SC|ET|AP)\b/.test(lines[i + 1] || "") ? lines[i + 1] : "",
        ].join(" "),
      );
  }
  const start = addr.search(
    /\b(?:JUD(?:E[ȚT]UL)?|MUN(?:ICIPIUL)?|SAT|COM|SECTOR|BUCURE[ȘS]TI|STRADA|STR|ORA[ȘS]|LOC)\b/,
  );
  if (start > 0 && /[=_/]|ADRES|ADDRES/.test(addr.slice(0, start)))
    addr = addr.slice(start);
  if (
    start >= 0 &&
    !/[=_<>]|\/{2}|—|\b(?:NAN|NULL|ADRESSE|ADDRESS|DOMICILE|EEE)\b/.test(addr)
  )
    put("address", addr);
  const authority = t.match(
    /\b(?:S[. ]*P[. ]*C[. ]*(?:L[. ]*)?E[. ]*P|D[. ]*(?:G[. ]*)?E[. ]*P(?:[. ]*A[. ]*B[. ]*D)?|D[. ]*L[. ]*E[. ]*P)\.? *(?:\n(?=[A-ZĂÂÎȘȚ]))?[A-ZĂÂÎȘȚ .’'-]+/,
  );
  if (authority)
    put(
      "issuer",
      authority[0]
        .replace(/\n/g, " ")
        .split(/VALABIL|VALIDIT|EXPIR|EMIS LA/)[0]
        .replace(/[ .-]+$/, ""),
    );
  const loc = area(birthLabel, home);
  function place(v: string, birth: boolean) {
    const county = v.match(
      /\b(?:JUD(?:E[ȚT]UL)?|SECTOR(?:UL)?|SECT)[. ]+([A-ZĂÂÎȘȚ0-9-]+)/,
    )?.[1];
    put(birth ? "birthCounty" : "county", county);
    const city =
      v
        .split(street)[0]
        .match(
          /\b(?:MUN(?:ICIPIUL)?|ORA[ȘS](?:UL)?|COM(?:UNA)?|SAT(?:UL)?|LOC(?:ALITATEA)?)[. ]+(.+?)(?= (?:NR|BL|SECTOR|JUD|COM|SAT|STR)\b|$)/,
        )?.[1] || v.match(/BUCURE[ȘS]TI/)?.[0];
    if (city && plausible(city.trim())) put(birth ? "birthCity" : "city", city);
    if (/ROM[ÂA]NIA/.test(v))
      put(birth ? "birthCountry" : "country", "ROMÂNIA");
  }
  place(loc, true);
  place(addr, false);
  const address = addr || "";
  put("street", address.split(street)[1]?.split(/\s+(?:NR|BL|SC|ET|AP)\b/)[0]);
  const born = dateText.match(
    /(?:DATA NA[ȘS]TERII|DATE OF BIRTH|DATE DE NAISSANCE)[^\d]{0,55}(\d{2})\.(\d{2})\.(\d{4})/,
  );
  if (!out.birth && born) put("birth", iso(+born[3], +born[2], +born[1]));
  for (const [k, tag] of Object.entries({
    house: "NR",
    block: "BL",
    stairs: "SC",
    floor: "ET",
    flat: "AP",
  }))
    put(k, address.match(new RegExp("\\b" + tag + "[. ]+([A-Z0-9-]+)"))?.[1]);
  for (const key of ["house", "block", "stairs", "floor", "flat"]) {
    const value = out[key];
    if (
      value &&
      (!/^(?:[A-Z]?\d{1,5}[A-Z]?(?:-\d{1,4})?|[A-Z])$/.test(value) ||
        (["flat", "house"].includes(key) && !/\d/.test(value)))
    ) {
      delete out[key];
      delete out.address;
    }
  }
  if (
    out.street &&
    (!/^[A-ZĂÂÎȘȚ0-9 .’'-]+$/.test(out.street) ||
      /\b(?:NAN|NULL|EEE|ADDRESS)\b/.test(out.street))
  ) {
    delete out.street;
    delete out.address;
  }
  if (!out.city && /\b(?:MUN|ORA[ȘS]|SAT|LOC)\b/.test(addr)) delete out.address;
  return out;
}
// Re-run OCR on an enlarged, locally normalised crop when the first pass misses data.
