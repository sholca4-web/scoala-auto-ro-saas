import { detect, parsePermit } from "./dossier";
import { useEffect, useRef, useState } from "react";
import type { Worker } from "tesseract.js";
import { CopyDraft, printCI, SavedCI } from "./ci-copy";
import { db } from "./session";
type Values = Record<string, string>;
const labels: Values = {
  permitNo: "Număr permis",
  permitBy: "Autoritatea emitentă",
  permitDate: "Data emiterii permisului",
  permitExpires: "Expirare permis",
  prior: "Categorii deținute",
  country: "Țara domiciliului",
  citizenship: "Cetățenie",
  birthCountry: "Țara nașterii",
  surname: "Nume",
  given_name: "Prenume",
  cnp: "CNP",
  birth: "Data nașterii",
  sex: "Sex",
  ci_series: "Serie CI",
  ci_number: "Număr CI",
  issuer: "Emis de",
  issued_on: "Data emiterii",
  expires_on: "Data expirării",
  address: "Adresă",
  county: "Județ",
  city: "Localitate",
  street: "Stradă",
  house: "Număr",
  block: "Bloc",
  stairs: "Scară",
  floor: "Etaj",
  flat: "Apartament",
  birthCity: "Localitatea nașterii",
  birthCounty: "Județul nașterii",
};
function iso(y: number, m: number, d: number) {
  const value = new Date(Date.UTC(y, m - 1, d));
  return value.getUTCFullYear() === y &&
    value.getUTCMonth() === m - 1 &&
    value.getUTCDate() === d
    ? value.toISOString().slice(0, 10)
    : "";
}
function validCnp(c: string) {
  if (!/^[1-9]\d{12}$/.test(c)) return false;
  const digit =
    [..."279146358279"].reduce((t, k, i) => t + Number(k) * Number(c[i]), 0) %
    11;
  return (digit === 10 ? 1 : digit) === +c[12];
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
    .match(/(?:[I1]DR[O0]U|^|\n)([A-Z]+(?:<[A-Z]+)*)<<([A-Z]+(?:<[A-Z]+)*)/);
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
        if (
          /^[A-ZĂÂÎȘȚ][A-ZĂÂÎȘȚ '’-]{1,60}$/.test(v) &&
          !/\b(?:FIRST|LAST|NAME|NAMES|GIVEN|SURNAME|FAMILY|NOM|PRENOM|ROM[ÂA]N[ĂA])\b/.test(
            v,
          )
        )
          return put(key, v);
      }
    }
    if (alt) put(key, alt.replace(/</g, " "));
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
  const home = /\b(?:DOM[I1]C[I1]L[I1]U(?:L)?|DOMICILE|ADRES[AĂ]|ADDRESS)\b/;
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
    /^(?:DOMICILE|ADDRESS|ADRES[AĂ]|[\s/:|.-])+/,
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
  if (addr) put("address", addr);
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
    put(birth ? "birthCity" : "city", city);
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
  return out;
}
// Re-run OCR on an enlarged, locally normalised crop when the first pass misses data.
export async function readRegions(
  w: Worker,
  canvas: HTMLCanvasElement,
  detected: Values,
) {
  const { PSM } = await import("tesseract.js");
  const crop = document.createElement("canvas");
  const ctx = crop.getContext("2d")!;
  const horizontal = canvas.width > canvas.height * 1.25;
  const left = horizontal ? Math.floor(canvas.width * 0.265) : 0;
  const top = horizontal ? Math.floor(canvas.height * 0.09) : 0;
  const width = canvas.width - left,
    height = Math.floor(canvas.height * (horizontal ? 0.71 : 1));
  const scale = Math.min(2.5, 1950 / Math.max(width, height));
  crop.width = Math.round(width * scale);
  crop.height = Math.round(height * scale);
  ctx.drawImage(
    canvas,
    left,
    top,
    width,
    height,
    0,
    0,
    crop.width,
    crop.height,
  );
  const pixels = ctx.getImageData(0, 0, crop.width, crop.height),
    data = pixels.data;
  const gray = new Uint8Array(data.length / 4);
  for (let i = 0; i < gray.length; i++)
    gray[i] = (data[i * 4] + data[i * 4 + 1] * 2 + data[i * 4 + 2]) / 4;
  for (let y = 0; y < crop.height; y += 120)
    for (let x = 0; x < crop.width; x += 120) {
      const endX = Math.min(crop.width, x + 120),
        endY = Math.min(crop.height, y + 120);
      let sum = 0;
      for (let j = y; j < endY; j++)
        for (let i = x; i < endX; i++) sum += gray[j * crop.width + i];
      const mean = sum / ((endX - x) * (endY - y));
      for (let j = y; j < endY; j++)
        for (let i = x; i < endX; i++) {
          const k = j * crop.width + i;
          data[4 * k] =
            data[4 * k + 1] =
            data[4 * k + 2] =
              235 + (gray[k] - mean) * 1.8;
        }
    }
  ctx.putImageData(pixels, 0, 0);
  await w.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
  const { data: result } = await w.recognize(crop, { rotateAuto: true });
  const extra = parseCI(result.text);
  if (extra.cnp && detected.cnp && extra.cnp !== detected.cnp) return;
  for (const [k, v] of Object.entries(extra)) detected[k] ||= v;
}

export function Scan({
  draft,
  existingStudent,
}: {
  draft: CopyDraft;
  existingStudent: boolean;
}) {
  const [permit, mode] = useState(false);
  const [keep, remember] = useState(false);
  const [attached, attach] = useState(false);
  function jpeg(store = false) {
    const img = source.current!,
      c = document.createElement("canvas");
    const angleRad = (angle * Math.PI) / 180;
    const w = img.width / zoom,
      h = img.height / zoom,
      k = Math.min(1, (store ? 1500 : 1800) / Math.max(w, h));
    c.width = (angle % 180 ? h : w) * k;
    c.height = (angle % 180 ? w : h) * k;
    const ctx = c.getContext("2d")!;
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate(angleRad);
    ctx.drawImage(
      img,
      ((img.width - w) * x) / 100,
      ((img.height - h) * y) / 100,
      w,
      h,
      (-w * k) / 2,
      (-h * k) / 2,
      w * k,
      h * k,
    );
    return c.toDataURL("image/jpeg", store ? 0.8 : 0.88);
  }

  const [msg, set] = useState(""),
    [live, camera] = useState(false),
    [ready, show] = useState(false),
    [busy, wait] = useState(false),
    [fields, review] = useState<Values>({}),
    [zoom, scale] = useState(1),
    [contrast, enhance] = useState(true),
    [angle, turn] = useState(0),
    [x, left] = useState(50),
    [y, top] = useState(50),
    [dim, resize] = useState(0);
  const root = useRef<HTMLDivElement>(null),
    file = useRef<HTMLInputElement>(null),
    video = useRef<HTMLVideoElement>(null),
    stream = useRef<MediaStream | null>(null),
    source = useRef<HTMLCanvasElement | null>(null),
    preview = useRef<HTMLCanvasElement>(null),
    worker = useRef<Worker | null>(null),
    auto = useRef(false),
    seq = useRef(0);
  function stop() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    camera(false);
  }
  const imported = useRef<Values>({});
  const [before, snapshot] = useState<Values>({});
  const [replace, select] = useState<string[]>([]);
  function syncFields(values: Values) {
    const f = root.current?.closest("form");
    if (!f) return 0;
    const cnp = (f.elements.namedItem("cnp") as HTMLInputElement)?.value;
    if (cnp && cnp !== imported.current.cnp && values.cnp && cnp !== values.cnp)
      return 0;
    for (const key of new Set([
      ...Object.keys(imported.current),
      ...Object.keys(values),
    ])) {
      const input = f.elements.namedItem(key) as HTMLInputElement | null;
      if (!input) continue;
      if (input.value !== (imported.current[key] ?? "")) continue;
      input.value = values[key]?.trim() || "";
      if (input.value) imported.current[key] = input.value;
      else delete imported.current[key];
    }
    const count = Object.keys(imported.current).length;
    if (count) f.dataset.dirty = "1";
    return count;
  }
  function discard() {
    syncFields({});
    imported.current = {};
    review({});
    select([]);
    snapshot({});
  }
  function correct(next: Values) {
    if (!permit && !existingStudent) syncFields(next);
    review(next);
  }
  function clear() {
    seq.current++;
    stop();
    void worker.current?.terminate();
    worker.current = null;
    wait(false);
    auto.current = false;
    remember(false);
    source.current = null;
    discard();
    show(false);
    set("");
    scale(1);
    turn(0);
    left(50);
    top(50);
  }
  useEffect(
    () => () => {
      seq.current++;
      stream.current?.getTracks().forEach((t) => t.stop());
      void worker.current?.terminate();
    },
    [],
  );
  async function start() {
    clear();
    const n = seq.current;
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 2560 },
          height: { ideal: 1600 },
        },
        audio: false,
      });
      if (seq.current !== n) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = media;
      camera(true);
      video.current!.srcObject = media;
      await video.current!.play();
    } catch {
      stop();
      set(
        "Camera nu este disponibilă. Permite accesul sau alege o fotografie din telefon.",
      );
    }
  }
  function load(img: CanvasImageSource, w: number, h: number) {
    if (!w || !h) {
      set("Așteaptă focalizarea camerei.");
      return;
    }
    const canvas = document.createElement("canvas"),
      ratio = Math.min(1, 3000 / Math.max(w, h));
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    source.current = canvas;
    stop();
    show(true);
    resize((n) => n + 1);
    set(
      w < 900
        ? "Rezoluție mică. Pentru rezultate mai bune apropie documentul."
        : "Verifică dacă se văd toate marginile actului.",
    );
  }
  useEffect(() => {
    const img = source.current,
      c = preview.current;
    if (!img || !c || !ready) return;
    const w = img.width / zoom,
      h = img.height / zoom;
    const factor = Math.min(2, 2200 / Math.max(w, h));
    c.width = (angle % 180 ? h : w) * factor;
    c.height = (angle % 180 ? w : h) * factor;
    const ctx = c.getContext("2d")!;
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((angle * Math.PI) / 180);
    if (contrast) ctx.filter = "grayscale(100%) contrast(135%)";
    ctx.drawImage(
      img,
      ((img.width - w) * x) / 100,
      ((img.height - h) * y) / 100,
      w,
      h,
      (-w * factor) / 2,
      (-h * factor) / 2,
      w * factor,
      h * factor,
    );
  }, [zoom, x, y, angle, contrast, ready, dim]);
  useEffect(() => {
    if (ready && auto.current) {
      auto.current = false;
      void scan();
    }
  }, [ready, dim]);
  async function scan() {
    const n = ++seq.current;
    wait(true);
    discard();
    set("Se citește imaginea pe acest dispozitiv…");
    try {
      const { createWorker } = await import("tesseract.js");
      const base = location.origin + "/ocr";
      const w = await createWorker("ron", 1, {
        workerPath: base + "/worker.min.js",
        corePath: base + "/tesseract-core-lstm.wasm.js",
        langPath: base,
      });
      if (n !== seq.current) {
        await w.terminate();
        return;
      }
      worker.current = w;
      const { data } = await w.recognize(preview.current!);
      if (n !== seq.current) return;
      const kind = detect(data.text).kind;
      if (permit && kind === "ci") {
        set(
          "Ai fotografiat un buletin. Selectează Buletin / CI și reia citirea.",
        );
        return;
      }
      if (permit || kind === "permit") {
        mode(true);
        const result = parsePermit(data.text);
        if (
          !result.permitNo ||
          !result.prior ||
          !result.permitBy ||
          !result.permitExpires
        ) {
          const { PSM } = await import("tesseract.js");
          await w.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
          const more = await w.recognize(preview.current!, {
            rotateAuto: true,
          });
          if (n !== seq.current) return;
          for (const [k, v] of Object.entries(parsePermit(more.data.text)))
            result[k] ||= v;
        }
        review({
          surname: "",
          given_name: "",
          birth: "",
          permitNo: "",
          permitBy: "",
          permitDate: "",
          permitExpires: "",
          prior: "",
          ...result,
        });
        set(
          "Verifică titularul, numărul, datele și categoriile înainte de preluare.",
        );
        return;
      }
      const detected = parseCI(data.text);
      const missing = () =>
        [
          "issuer",
          "issued_on",
          "expires_on",
          "address",
          "birthCity",
          "sex",
          "city",
          "street",
        ].some((key) => !detected[key]);
      if (
        !detected.cnp ||
        !detected.surname ||
        !detected.given_name ||
        missing()
      ) {
        set("Verific identitatea, domiciliul și valabilitatea…");
        const { PSM } = await import("tesseract.js");
        await w.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
        const second = await w.recognize(preview.current!);
        if (n !== seq.current) return;
        for (const [key, value] of Object.entries(parseCI(second.data.text)))
          detected[key] ||= value;
      }
      if (missing()) {
        const { PSM } = await import("tesseract.js");
        await w.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
        const canvas = preview.current!;
        const top = Math.floor(canvas.height * 0.4);
        const lower = await w.recognize(canvas, {
          rectangle: {
            left: 0,
            top,
            width: canvas.width,
            height: canvas.height - top,
          },
        });
        if (n !== seq.current) return;
        const extra = parseCI(lower.data.text);
        for (const key of [
          "sex",
          "country",
          "issuer",
          "issued_on",
          "expires_on",
          "birthCity",
          "birthCounty",
          "address",
          "county",
          "city",
          "street",
          "house",
          "block",
          "stairs",
          "floor",
          "flat",
        ])
          if (extra[key]) detected[key] ||= extra[key];
      }
      if (
        (!detected.cnp ||
          !detected.issuer ||
          !detected.address ||
          !detected.expires_on ||
          !detected.ci_number) &&
        n === seq.current
      ) {
        set("Recitesc rubricile neclare cu lumină și contrast corectate…");
        try {
          await readRegions(w, preview.current!, detected);
        } catch {
          /* Keep the successful first pass. */
        }
        if (n !== seq.current) return;
      }
      const proposed: Values = {
        ci_series: "",
        ci_number: "",
        sex: "",
        birth: "",
        surname: "",
        given_name: "",
        cnp: "",
        issuer: "",
        issued_on: "",
        expires_on: "",
        address: "",
        ...detected,
      };
      review(proposed);
      const f = root.current?.closest("form");
      const value = (k: string) =>
        (f?.elements.namedItem(k) as HTMLInputElement)?.value;
      const norm = (s: string) =>
        s
          ?.normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toUpperCase()
          .replace(/[ -]/g, "");
      if (existingStudent)
        snapshot(
          Object.fromEntries(
            Object.keys(proposed).map((k) => [k, value(k) || ""]),
          ),
        );
      const matches =
        existingStudent &&
        !!proposed.cnp &&
        (value("cnp")
          ? value("cnp") === proposed.cnp
          : !!proposed.surname &&
            !!proposed.given_name &&
            ["surname", "given_name"].every(
              (k) => norm(value(k)) === norm(proposed[k]),
            ));
      const filled = !existingStudent || matches ? syncFields(proposed) : 0;
      if (existingStudent && !matches) {
        set(
          "Verifică titularul. Datele nu au fost preluate automat deoarece identitatea nu a putut fi confirmată.",
        );
        return;
      }
      set(
        filled
          ? filled +
              " câmpuri completate în fișă. Verifică datele înainte de salvare."
          : Object.keys(detected).length
            ? "Verifică datele și apasă „Completează fișa”. Rubricile existente se păstrează."
            : "Nu am identificat datele. Rotește, decupează sau refă fotografia fără reflexii.",
      );
    } catch {
      if (n === seq.current)
        set(
          "Citirea a eșuat. Încearcă altă fotografie sau completează manual.",
        );
    } finally {
      if (seq.current === n) {
        await worker.current?.terminate();
        worker.current = null;
        wait(false);
      }
    }
  }
  function apply() {
    const f = root.current!.closest("form")!;
    const existing = (f.elements.namedItem("cnp") as HTMLInputElement)?.value;
    if (permit) {
      const input = (k: string) => f.elements.namedItem(k) as HTMLInputElement;
      const norm = (x: string) =>
        x
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, "");
      if (
        ["surname", "given_name", "birth"].some(
          (k) =>
            input(k).value &&
            fields[k] &&
            norm(input(k).value) !== norm(fields[k]),
        )
      ) {
        set("Titular diferit. Verifică numele și data nașterii.");
        return;
      }
      if (!fields.permitNo?.trim()) {
        set("Verifică numărul permisului.");
        return;
      }
      if (
        fields.permitExpires &&
        fields.permitDate &&
        fields.permitExpires < fields.permitDate
      ) {
        set("Verifică perioada de valabilitate.");
        return;
      }
      const vals: Values = { ...fields, license: "Dețin permis" };
      const diff = Object.keys(vals).filter(
        (k) =>
          vals[k] && input(k).value && norm(input(k).value) !== norm(vals[k]),
      );
      if (
        diff.length &&
        !confirm(
          "Înlocuiești datele existente?\n" +
            diff
              .map(
                (k) =>
                  (labels[k] || "Permis") +
                  " · " +
                  input(k).value +
                  " → " +
                  vals[k],
              )
              .join("\n"),
        )
      )
        return;
      for (const [k, v] of Object.entries(vals))
        if (v && (!input(k).value || diff.includes(k))) input(k).value = v;
      f.dataset.dirty = "1";
      clear();
      set("Permis preluat. Verifică fișa și salvează.");
      return;
    }
    if (
      existing &&
      existing !== imported.current.cnp &&
      fields.cnp &&
      existing !== fields.cnp
    ) {
      set(
        "CNP-ul din fișă diferă de cel citit. Verifică dacă ai selectat elevul corect.",
      );
      return;
    }
    if (
      existingStudent &&
      (!existing || !fields.cnp) &&
      !confirm(
        "Confirmi că actul aparține cursantului selectat? Se vor completa doar câmpurile goale.",
      )
    )
      return;
    for (const k of replace) {
      const el = f.elements.namedItem(k) as HTMLInputElement;
      if (
        !existing ||
        existing !== fields.cnp ||
        k === "cnp" ||
        !fields[k] ||
        el.value !== before[k]
      ) {
        set("Fișa s-a schimbat. Verifică din nou diferențele.");
        return;
      }
    }
    for (const k of replace) {
      const el = f.elements.namedItem(k) as HTMLInputElement;
      el.value = fields[k];
      f.dataset.dirty = "1";
    }
    if (keep) {
      draft.photo = jpeg(true);
      draft.cnp = fields.cnp || existing || "";
      attach(true);
      remember(false);
    }
    const count = syncFields(fields) + replace.length;
    imported.current = {};
    clear();
    set(count + " câmpuri preluate. Verifică manual înainte de salvare.");
  }
  return (
    <div ref={root} className="idscan">
      <div className="ops">
        {["Buletin / CI", "Permis de conducere"].map((label, i) => (
          <button
            type="button"
            className={permit === !!i ? "primary" : "secondary"}
            key={i}
            aria-pressed={permit === !!i}
            disabled={busy}
            onClick={() => {
              if (permit !== !!i) {
                clear();
                mode(!!i);
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="ops">
        <button type="button" onClick={start} disabled={busy}>
          {permit ? "Fotografiază permisul" : "Fotografiază CI"}
        </button>
        <button
          type="button"
          onClick={() => file.current?.click()}
          disabled={busy}
        >
          Alege imagine
        </button>
        <input
          hidden
          ref={file}
          type="file"
          accept="image/*"
          onChange={async (e) => {
            const img = e.target.files?.[0];
            e.target.value = "";
            if (!img) return;
            clear();
            const n = seq.current;
            try {
              if (img.size > 20 * 1024 * 1024) throw Error();
              const bitmap = await createImageBitmap(img);
              if (n === seq.current) {
                auto.current = true;
                load(bitmap, bitmap.width, bitmap.height);
              }
              bitmap.close();
            } catch {
              set("Alege o fotografie lizibilă JPG sau PNG de maximum 20 MB.");
            }
          }}
        />
        {(live || ready) && (
          <button type="button" onClick={clear}>
            Anulează
          </button>
        )}
      </div>
      <small>
        {permit
          ? "Fotografiază fața permisului, inclusiv rubrica 9. Imaginea se prelucrează local."
          : "Citire locală. Copia se păstrează doar dacă alegi să o atașezi."}
      </small>
      {existingStudent && <SavedCI draft={draft} />}
      {ready && !permit && (
        <button type="button" onClick={() => printCI(jpeg())}>
          Tipărește fotografia CI
        </button>
      )}
      {attached && (
        <div>
          Copie pregătită pentru salvare.{" "}
          <button
            type="button"
            onClick={() => {
              delete draft.photo;
              attach(false);
            }}
          >
            Renunță la copie
          </button>
        </div>
      )}

      <video hidden={!live} ref={video} playsInline muted />
      {live && (
        <>
          <p>Ține actul drept, pe un fundal închis, fără reflexii.</p>
          <button
            className="primary"
            type="button"
            onClick={() => {
              const v = video.current!;
              load(v, v.videoWidth, v.videoHeight);
            }}
          >
            Capturează
          </button>
        </>
      )}
      <canvas hidden={!ready} ref={preview} />
      {ready && !busy && (
        <div className="ops" onChange={discard}>
          <button
            type="button"
            onClick={() => {
              turn((angle + 90) % 360);
              discard();
            }}
          >
            Rotește 90°
          </button>
          <label>
            Decupare{" "}
            <input
              type="range"
              min="1"
              max="3"
              step=".05"
              value={zoom}
              onChange={(e) => scale(+e.target.value)}
            />
          </label>
          {zoom > 1 && (
            <>
              <label>
                Stânga / dreapta
                <input
                  type="range"
                  value={x}
                  onChange={(e) => left(+e.target.value)}
                />
              </label>
              <label>
                Sus / jos
                <input
                  type="range"
                  value={y}
                  onChange={(e) => top(+e.target.value)}
                />
              </label>
            </>
          )}
          <label>
            <input
              type="checkbox"
              checked={contrast}
              onChange={(e) => enhance(e.target.checked)}
            />{" "}
            Contrast sporit
          </label>
          <button className="primary" type="button" onClick={scan}>
            Citește datele
          </button>
        </div>
      )}
      <p role="status">{msg}</p>
      {!!Object.keys(fields).length && (
        <>
          <strong>
            {Object.values(fields).filter((v) => v?.trim()).length} din{" "}
            {Object.keys(fields).length} rubrici completate · verifică datele
            înainte de preluare
          </strong>
          {!permit && !fields.cnp && (
            <p role="alert">
              CNP necitit sau invalid. Introdu cele 13 cifre ori reia citirea.
            </p>
          )}
          {existingStudent && !permit && (
            <div className="folderTool">
              <b>Compară cu fișa cursantului</b>
              {Object.keys(before)
                .filter(
                  (k) =>
                    fields[k] &&
                    before[k] &&
                    before[k].trim().toUpperCase() !==
                      fields[k].trim().toUpperCase(),
                )
                .map((k) => (
                  <label key={k}>
                    {k !== "cnp" && before.cnp && before.cnp === fields.cnp && (
                      <input
                        type="checkbox"
                        checked={replace.includes(k)}
                        onChange={(e) =>
                          select(
                            e.target.checked
                              ? [...replace, k]
                              : replace.filter((v) => v !== k),
                          )
                        }
                      />
                    )}
                    {labels[k]} · în fișă {before[k]} → pe act {fields[k]}
                  </label>
                ))}
              <small>
                Poți înlocui valorile diferite doar dacă CNP-ul coincide.
                Bifează ce ai verificat, apoi apasă „Completează fișa”.
              </small>
            </div>
          )}
          <div className="fields">
            {Object.entries(fields).map(([k, v]) => (
              <label key={k}>
                {labels[k]}
                <input
                  type={
                    [
                      "issued_on",
                      "expires_on",
                      "birth",
                      "permitDate",
                      "permitExpires",
                    ].includes(k)
                      ? "date"
                      : "text"
                  }
                  aria-label={"Verifică " + labels[k]}
                  value={v}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (k !== "cnp") return correct({ ...fields, [k]: value });
                    const derived = validCnp(value) ? parseCI(value) : {};
                    correct({
                      ...fields,
                      cnp: value,
                      birth: derived.birth || "",
                      sex: derived.sex || "",
                    });
                  }}
                />
              </label>
            ))}
          </div>
          {db && !permit && (
            <label>
              <input
                type="checkbox"
                checked={keep}
                onChange={(e) => remember(e.target.checked)}
              />{" "}
              Păstrează copia CI la salvarea elevului, dacă ai dreptul să o
              arhivezi.
            </label>
          )}
          {fields.cnp && !validCnp(fields.cnp) && (
            <p role="alert">
              Cifra de control CNP nu corespunde. Verifică pe act.
            </p>
          )}
          <button
            type="button"
            className="primary"
            disabled={!!fields.cnp && !validCnp(fields.cnp)}
            onClick={apply}
          >
            {permit ? "Preia permisul" : "Completează fișa"}
          </button>
        </>
      )}
    </div>
  );
}
