import { useEffect, useRef, useState } from "react";
import type { Worker } from "tesseract.js";
type Values = Record<string, string>;
const labels: Values = {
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
  const c = t
    .match(/(?:C[ .]?N[ .]?P[^\d\n]*)?\b([1-9](?:[ -]?\d){12})\b/)?.[1]
    ?.replace(/\D/g, "");
  put("cnp", c);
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
    .match(/IDROU([A-Z]+(?:<[A-Z]+)*)<<([A-Z]+(?:<[A-Z]+)*)/);
  const lines = t
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);
  const get = (label: RegExp) => {
    const i = lines.findIndex((x) => label.test(x));
    if (i < 0) return "";
    const value = lines[i].replace(label, "").replace(/^[\s:./-]+/, "");
    if (
      !value ||
      /SURNAME|PR[EÉ]NOM|GIVEN NAME|FIRST NAME|NOM\b|ADDRESS|DOMICILE|ISSUED BY|DELIVR|PLACE OF BIRTH/.test(
        value,
      )
    )
      return lines[i + 1] || "";
    return value;
  };
  const name = (key: string, label: RegExp, alt?: string) => {
    const v = get(label) || alt?.replace(/</g, " ") || "";
    if (
      /^[A-ZĂÂÎȘȚ][A-ZĂÂÎȘȚ '’-]{1,60}$/.test(v) &&
      !/^(PRENUME|NUME|SEX|CNP|CETĂȚENIE|DOMICILIU|ROMÂNIA)\b/.test(v)
    )
      put(key, v);
  };
  name("surname", /^NUME\b/, mrz?.[1]);
  name("given_name", /^PRENUME\b/, mrz?.[2]);
  put("ci_series", t.match(/\bSERIA\s*[:.]?\s*([A-Z]{2})\b/)?.[1]);
  put(
    "ci_number",
    t.match(
      /(?:SERIA\s*[A-Z]{2}\s*|\b)(?:NR\.?|NUMĂR DOCUMENT)\s*:?\s*(\d{6,9})\b/,
    )?.[1],
  );
  const dates = Array.from(
    t.matchAll(/\b(\d{2})[./-](\d{2})[./-](\d{4})\b/g),
    (m) => iso(+m[3], +m[2], +m[1]),
  )
    .filter((x) => x && x !== out.birth)
    .sort();
  if (dates.length === 2 && dates[0] < dates[1]) {
    put("issued_on", dates[0]);
    put("expires_on", dates[1]);
  }
  const addr = get(/^DOMICILIU\b/);
  if (addr && !/^EMIS|^ELIBERAT/.test(addr)) {
    const next = lines[lines.indexOf(addr) + 1];
    put(
      "address",
      addr + (/^STR\.|^STRADA |^BD\./.test(next || "") ? " " + next : ""),
    );
  }
  put(
    "issuer",
    t.match(
      /(?:^|\n)((?:S\.?P\.?C\.?L?\.?E\.?P\.?|D\.?G\.?E\.?P\.?)[A-ZĂÂÎȘȚ .-]+)/,
    )?.[1],
  );
  const loc = get(/^LOC(?:UL)? NA[ȘS]TERII/);
  put("birthCity", loc.match(/(?:MUN|ORAȘ|COM|SAT)\.?\s+([A-ZĂÂÎȘȚ -]+)/)?.[1]);
  put("birthCounty", loc.match(/JUD\.?\s+([A-ZĂÂÎȘȚ-]+)/)?.[1]);
  return out;
}
export function Scan() {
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
    seq = useRef(0);
  function stop() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    camera(false);
  }
  function clear() {
    seq.current++;
    stop();
    void worker.current?.terminate();
    worker.current = null;
    wait(false);
    source.current = null;
    review({});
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
  async function scan() {
    const n = ++seq.current;
    wait(true);
    review({});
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
      const detected = parseCI(data.text);
      review(detected);
      set(
        Object.keys(detected).length
          ? "Verifică valorile citite. Câmpurile deja completate rămân neschimbate."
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
    let count = 0;
    for (const [k, v] of Object.entries(fields)) {
      const input = f.elements.namedItem(k) as HTMLInputElement;
      if (input && !input.value && v.trim()) {
        input.value = v.trim();
        count++;
      }
    }
    if (count) f.dataset.dirty = "1";
    clear();
    set(count + " câmpuri preluate. Verifică manual înainte de salvare.");
  }
  return (
    <div ref={root} className="idscan">
      <div className="ops">
        <button type="button" onClick={start} disabled={busy}>
          Fotografiază CI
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
              if (n === seq.current) load(bitmap, bitmap.width, bitmap.height);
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
      <small>Citire locală • Fotografia nu se salvează în dosar.</small>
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
        <div className="ops" onChange={() => review({})}>
          <button
            type="button"
            onClick={() => {
              turn((angle + 90) % 360);
              review({});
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
          <div className="fields">
            {Object.entries(fields).map(([k, v]) => (
              <label key={k}>
                {labels[k]}
                <input
                  aria-label={"Verifică " + labels[k]}
                  value={v}
                  onChange={(e) => review({ ...fields, [k]: e.target.value })}
                />
              </label>
            ))}
          </div>
          {fields.cnp && !validCnp(fields.cnp) && (
            <p role="alert">
              Cifra de control CNP nu corespunde. Verifică pe act.
            </p>
          )}
          <button type="button" className="primary" onClick={apply}>
            Completează fișa
          </button>
        </>
      )}
    </div>
  );
}
