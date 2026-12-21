import { parseCI, validCnp } from "./identity";
export { parseCI } from "./identity";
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
    if (!permit && !existingStudent && Object.keys(imported.current).length)
      syncFields(next);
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
      if (
        !detected.surname ||
        !detected.given_name ||
        !detected.ci_number ||
        !detected.ci_series
      ) {
        set("Verific zona cu caractere de la baza actului…");
        const { PSM } = await import("tesseract.js");
        const canvas = preview.current!,
          top = Math.floor(canvas.height * 0.69);
        await w.setParameters({
          tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
          tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<",
        });
        try {
          const bottom = await w.recognize(canvas, {
            rectangle: {
              left: 0,
              top,
              width: canvas.width,
              height: canvas.height - top,
            },
          });
          if (n !== seq.current) return;
          const machine = parseCI(
            bottom.data.text
              .split("\n")
              .filter((line) =>
                /^[I1]DR[O0]U|^[A-Z]{2}\d{6}<\dR[O0]U/.test(line),
              )
              .join("\n"),
          );
          for (const k of ["surname", "given_name", "ci_number", "ci_series"])
            detected[k] ||= machine[k] || "";
        } catch {
          /* Preserve the readable fields. */
        } finally {
          await w.setParameters({
            tessedit_char_whitelist: "",
            tessedit_pageseg_mode: PSM.AUTO,
          });
        }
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
      if (n !== seq.current) return;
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
      const filled =
        proposed.surname &&
        proposed.given_name &&
        proposed.cnp &&
        (!existingStudent || matches)
          ? syncFields(proposed)
          : 0;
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
            {Object.keys(fields).length} rubrici cu valori · verifică datele
            înainte de preluare
          </strong>
          {!permit &&
            ["surname", "given_name", "ci_series", "ci_number", "address"].some(
              (k) => !fields[k],
            ) && (
              <p role="status">
                De verificat sau completat manual –{" "}
                {["surname", "given_name", "ci_series", "ci_number", "address"]
                  .filter((k) => !fields[k])
                  .map((k) => labels[k])
                  .join(", ")}
                . Dacă reiei fotografia, încadrează doar actul, inclusiv cele
                două rânduri de jos.
              </p>
            )}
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
