import { Dictate } from "./Platform";
import { Paper, detectGrid } from "./paper";
import { useRef, useState } from "react";
import { ScanLine, Camera, FileUp, X } from "lucide-react";
import { Data, Row, Op, uid } from "./data";
import { pageImage } from "./import-page";
import { db } from "./session";
const labels = [
  "Fișă de școlarizare",
  "Contract",
  "Cerere",
  "Adeverință",
  "Declarație",
  "Act adițional",
  "Alte documente",
];
const slots = [
  "Nume complet",
  "Nume",
  "Prenume",
  "CNP",
  "Data nașterii",
  "Telefon",
  "E-mail",
  "Adresă",
  "Localitate",
  "Județ",
  "Serie CI",
  "Număr CI",
  "Emitent CI",
  "Data emiterii",
  "Expirare CI",
  "Categorie",
  "Instructor",
  "Școală",
  "CUI",
  "Autorizație ARR",
  "Grupă",
  "Serie grupă",
  "Nr. contract",
  "Data curentă",
];
const standard = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export function suggest(text: string) {
  const lines = text
    .split(/\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  const found = lines
    .slice(0, 14)
    .map((line) => ({
      line,
      kind: labels
        .slice(0, -1)
        .find((k) => standard(line).includes(standard(k))),
    }))
    .find((x) => x.kind && x.line.length < 110);
  const body = text.replace(
    /([a-zĂÂÎȘȚŞŢăâîșțşţ .-]{2,45})\s*(:?)[._… ]{3,}/gi,
    (all, key, sep) => {
      const clean = standard(key.trim());
      const slot =
        [...slots]
          .sort((a, b) => b.length - a.length)
          .find((k) => clean.endsWith(standard(k))) ||
        (/subsemnat|numele si prenumele/.test(clean) ? slots[0] : undefined);
      return slot ? key.trimEnd() + sep + " {{" + slot + "}} " : all;
    },
  );
  return {
    title: (found?.line || lines[0] || "").slice(0, 100),
    category: found?.kind || labels.at(-1)!,
    body,
  };
}
export function scanned(d: Data): Row[] {
  return (d.templates || [])
    .flatMap((r) => {
      if (r.kind !== "scan-" + r.id) return [];
      try {
        const x = JSON.parse(r.html);
        if (
          typeof x.title !== "string" ||
          !labels.includes(x.category) ||
          !Array.isArray(x.pages) ||
          !x.pages.every((s: any) => typeof s === "string")
        )
          return [];
        return [
          {
            ...r,
            title: x.title as string,
            category: x.category as string,
            pages: x.pages as string[],
          },
        ];
      } catch {
        return [];
      }
    })
    .sort((a, b) => a.title.localeCompare(b.title, "ro"));
}
export function fillScan(text: string, m: Row) {
  const { s, c, a, g, h, name, teacher, num } = m;
  const day = (v: string) => v?.slice(0, 10).split("-").reverse().join(".");
  const values = [
    name,
    s.surname,
    s.given_name,
    c.cnp,
    day(a.birth),
    s.phone,
    c.email,
    c.address,
    a.city,
    a.county,
    c.ci_series,
    c.ci_number,
    c.issuer,
    day(c.issued_on),
    day(c.expires_on),
    s.category,
    teacher,
    h.name,
    h.cui,
    h.arr_number,
    g.name,
    g.series,
    num,
    name ? new Date().toLocaleDateString("ro-RO") : "",
  ];
  return text.replace(
    /\{\{([^{}]+)\}\}/g,
    (_, key) => values[slots.indexOf(key.trim())] || "....................",
  );
}
export function ScanLibrary({
  d,
  save,
  owner = false,
  voice = true,
  refresh,
}: {
  d: Data;
  save?: (...ops: Op[]) => Promise<void>;
  owner?: boolean;
  voice?: boolean;
  refresh?: () => Promise<any>;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [open, toggle] = useState(false),
    [school, pick] = useState(""),
    [id, choose] = useState(""),
    [title, name] = useState(""),
    [category, group] = useState(labels.at(-1)!),
    [pages, change] = useState([""]),
    [index, turn] = useState(0),
    [status, say] = useState(""),
    [busy, wait] = useState(false),
    [dirty, mark] = useState(false),
    [photo, preview] = useState(""),
    [revision, rev] = useState(0);
  const target = school || d.schools[0]?.school_id;
  const models = scanned(d).filter((x) => !owner || x.school_id === target);
  function reset(r?: Row) {
    choose(r?.id || "");
    rev(r?.revision || 0);
    name(r?.title || "");
    group(r?.category || labels.at(-1)!);
    change(r?.pages || [""]);
    turn(0);
    mark(false);
    say("");
    preview("");
  }
  function permit() {
    return !dirty || confirm("Renunți la modificările nesalvate?");
  }
  function replace(text: string) {
    change(pages.map((v, i) => (i === index ? text : v)));
    mark(true);
  }
  async function read(files: File[]) {
    if (!files.length) return;
    wait(true);
    say("Se pregătește citirea locală…");
    let worker: import("tesseract.js").Worker | undefined;
    try {
      const { createWorker } = await import("tesseract.js");
      const base = location.origin + "/ocr";
      worker = await createWorker("ron", 1, {
        workerPath: base + "/worker.min.js",
        corePath: base + "/tesseract-core-lstm.wasm.js",
        langPath: base,
      });
      let first = true;
      const next = pages.length === 1 && !pages[0].trim() ? [] : [...pages];
      const start = next.length;
      for (const file of files) {
        if (next.length >= 12) throw Error("Maximum 12 pagini pe model.");
        const image = await pageImage(file);
        if (first) preview(image);
        say("Se citește pagina " + (next.length + 1) + "…");
        const { data } = await worker.recognize(
          image,
          {},
          { text: true, blocks: true },
        );
        const layout = await detectGrid(image, data);
        if (!layout.trim())
          throw Error(
            "Textul nu este lizibil. Încearcă din nou, cu foaia dreaptă, în lumină bună.",
          );
        const x = suggest(layout);
        if (first && !title) {
          name(x.title);
          group(x.category);
        }
        next.push(x.body);
        first = false;
        change([...next]);
        turn(start);
        mark(true);
      }
      say(
        "Verifică textul, câmpurile și ordinea paginilor. Fotografia nu se salvează.",
      );
    } catch (e: any) {
      say(e.message || "Citirea a eșuat.");
    } finally {
      await worker?.terminate();
      wait(false);
    }
  }
  async function store() {
    if (!title.trim() || pages.some((p) => !p.trim()))
      return say("Completează titlul și toate paginile.");
    if (pages.some((p) => /\d{13}/.test(p)))
      return say("Înlocuiește CNP-ul cu câmpul {{CNP}}.");
    if (
      !confirm(
        "Ai eliminat toate datele personale din model? Personalul autorizat al școlii va putea folosi acest text pentru alți elevi.",
      )
    )
      return;
    wait(true);
    try {
      const key = id || uid(),
        row = {
          id: key,
          kind: "scan-" + key,
          version: 1,
          html: JSON.stringify({ title: title.trim(), category, pages }),
          school_id: target,
        };
      if (owner) {
        const q = db!.from("templates");
        const result = await (
          id
            ? q
                .update({ html: row.html })
                .eq("school_id", target)
                .eq("id", id)
                .eq("revision", revision)
            : q.insert(row)
        )
          .select("id")
          .single();
        if (result.error) throw result.error;
        await refresh?.();
      } else
        await save!({
          table: "templates",
          edit: !!id,
          row: id ? { ...row, revision } : row,
        });
      reset();
      say("Model salvat. Îl găsești în Documente și în lista de tipărire.");
    } catch (e: any) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="scanlib">
      <button
        className="secondary"
        disabled={!target || busy}
        onClick={() => {
          if (!open || permit()) {
            reset();
            toggle(!open);
          }
        }}
      >
        <ScanLine />
        Scanează model
      </button>
      {open && (
        <div className="scanbox">
          <header>
            <h2>Modele de documente</h2>
            <button
              aria-label="Închide scanarea"
              disabled={busy}
              onClick={() => {
                if (permit()) {
                  reset();
                  toggle(false);
                }
              }}
            >
              <X />
            </button>
          </header>
          <fieldset disabled={busy}>
            {owner && (
              <label>
                Școala
                <select
                  value={target}
                  onChange={(e) => {
                    if (permit()) {
                      pick(e.target.value);
                      reset();
                    }
                  }}
                >
                  {d.schools.map((s) => (
                    <option key={s.school_id} value={s.school_id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Model
              <select
                value={id}
                onChange={(e) => {
                  if (permit())
                    reset(models.find((x) => x.id === e.target.value));
                }}
              >
                <option value="">+ Model nou</option>
                {models.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title}
                  </option>
                ))}
              </select>
            </label>
            <p>
              Folosește un formular necompletat. Se extrage textul, inclusiv din
              imagini. Tabelele și aspectul original pot necesita refacere.
              Pentru PDF alege câte o pagină.
            </p>
            <div className="ops">
              {[false, true].map((camera) => (
                <label key={String(camera)}>
                  {camera ? (
                    <>
                      <Camera /> Fotografiez
                    </>
                  ) : (
                    <>
                      <FileUp /> Aleg PDF sau poze
                    </>
                  )}
                  <input
                    type="file"
                    capture={camera ? "environment" : undefined}
                    multiple={!camera}
                    accept={
                      camera
                        ? "image/*"
                        : "image/png,image/jpeg,application/pdf"
                    }
                    onChange={(e) => {
                      read(Array.from(e.target.files || []));
                      e.target.value = "";
                    }}
                  />
                </label>
              ))}
            </div>
            <label>
              Titlu
              <input
                value={title}
                onChange={(e) => {
                  name(e.target.value);
                  mark(true);
                }}
              />
            </label>
            <label>
              Categorie
              <select
                value={category}
                onChange={(e) => {
                  group(e.target.value);
                  mark(true);
                }}
              >
                {labels.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <div className="ops">
              {pages.map((_, i) => (
                <button
                  key={i}
                  aria-pressed={i === index}
                  onClick={() => turn(i)}
                >
                  Pagina {i + 1}
                </button>
              ))}
              <button
                disabled={pages.length >= 12}
                onClick={() => {
                  turn(pages.length);
                  change([...pages, ""]);
                  mark(true);
                }}
              >
                + Pagină
              </button>
              {pages.length > 1 && (
                <button
                  onClick={() => {
                    if (confirm("Elimini pagina curentă?")) {
                      change(pages.filter((_, i) => i !== index));
                      turn(0);
                      mark(true);
                    }
                  }}
                >
                  Elimină pagina
                </button>
              )}
            </div>
            <label>
              Inserează în text
              <select
                value=""
                onChange={(e) => {
                  const el = ref.current!;
                  el.setRangeText(
                    "{{" + e.target.value + "}}",
                    el.selectionStart,
                    el.selectionEnd,
                    "end",
                  );
                  replace(el.value);
                  el.focus();
                }}
              >
                <option value="" disabled>
                  Alege un câmp automat
                </option>
                {slots.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <div className="ops">
              {voice && (
                <Dictate onText={(t) => replace(pages[index] + " " + t)} />
              )}
              <button
                type="button"
                onClick={() => {
                  const cols = Number(prompt("Număr de coloane (1–16)", "3")),
                    rows = Number(prompt("Număr de rânduri (1–60)", "5"));
                  if (
                    Number.isInteger(cols) &&
                    Number.isInteger(rows) &&
                    cols > 0 &&
                    cols <= 16 &&
                    rows > 0 &&
                    rows <= 60
                  )
                    replace(
                      pages[index] +
                        "\n" +
                        Array(rows)
                          .fill("|" + "   |".repeat(cols))
                          .join("\n") +
                        "\n",
                    );
                }}
              >
                + Tabel
              </button>
              <small>Scrie între barele | pentru a completa celulele.</small>
            </div>
            <div className="scanwork">
              {photo && <img alt="Ultima scanare, prima imagine" src={photo} />}
              <textarea
                aria-label="Textul modelului"
                ref={ref}
                value={pages[index]}
                onChange={(e) => replace(e.target.value)}
              />
            </div>
            <details>
              <summary>Previzualizare pagină</summary>
              <div
                className="scannedPage"
                style={{
                  whiteSpace: "pre-wrap",
                  color: "black",
                  background: "white",
                  padding: 16,
                }}
              >
                <Paper text={pages[index]} />
              </div>
            </details>
            <button className="primary" onClick={store}>
              Salvează modelul
            </button>
          </fieldset>
          <p role="status">{status}</p>
        </div>
      )}
    </div>
  );
}
