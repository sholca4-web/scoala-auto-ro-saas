import { createPortal } from "react-dom";
import { scanned } from "./scans";
import { DuplexPrint } from "./folio";
import { pageImage } from "./import-page";
import { useEffect, useRef, useState } from "react";
import { Printer, Save, X, Eye, PenLine, Plus } from "lucide-react";
import SignaturePad from "signature_pad";
import { Data, Row, Op, uid, date, docs } from "./data";
import { full, papers, missing } from "./students";

const kind = (n: number, p?: Row) =>
  n === 7 ? "book" : n === 5 ? "receipt-" + p?.id : "form-" + n;
function draft(d: Data, id: string, n: number, p?: Row) {
  return d.drafts?.find((r) => r.student_id === id && r.kind === kind(n, p));
}
function layout(d: Data, n: number) {
  const record = d.templates
    .filter((r) => r.kind === "layout-" + n)
    .sort((a, b) => b.version - a.version)[0];
  try {
    return JSON.parse(record.html);
  } catch {
    return {};
  }
}
function number(d: Data, id: string, p?: Row) {
  const series = d.series.find((x) => x.kind === (p ? "chitanta" : "contract"));
  const doc = d.printed.find(
    (x) =>
      x.student_id === id &&
      x.series_id === series?.id &&
      (!p || x.payment_id === p.id),
  );
  return doc?.number ? series?.prefix + " " + doc.number : "Ciornă";
}
const duration = (m: number) => Math.floor(m / 60) + " h " + (m % 60) + " min";
const safe = (v: string) =>
  typeof v === "string" && /^data:image\/(png|jpeg);base64,/.test(v)
    ? v
    : undefined;
function defaults(d: Data, id: string, n: number, p?: Row) {
  const s = d.students.find((x) => x.id === id) || ({} as Row),
    ci = n === 7 ? {} : d.identities.find((x) => x.student_id === id) || {},
    school = d.schools[0];
  const teacher = id
    ? d.members.find((x) => x.user_id === s.instructor_id)?.display_name || ""
    : "";
  const total =
    n === 7
      ? 0
      : d.charges
          .filter((x) => x.student_id === id)
          .reduce((a, b) => a + Number(b.amount), 0);
  const body = [
    school.contract_text ||
      "Școala asigură pregătirea teoretică și practică pentru categoria indicată. Elevul se obligă să respecte programul convenit și să achite tarifele prevăzute în contract.",
    "Observații privind dosarul și parcursul elevului",
    "Observații privind pregătirea practică",
    "Solicit înscrierea la examenul pentru obținerea permisului de conducere pentru categoria indicată mai sus.",
    "Confirm primirea informării privind scopul, temeiul, durata prelucrării datelor personale și exercitarea drepturilor mele.",
    "Detalii suplimentare privind încasarea",
    "Dosar de pregătire pentru obținerea permisului de conducere",
    "Obiective pentru următoarea ședință",
    "Observații privind pregătirea teoretică",
    "Solicit înscrierea la cursurile de pregătire teoretică și practică organizate de școala menționată.",
    "Declar pe propria răspundere că informațiile pe care le-am furnizat pentru înscriere sunt corecte și complete.",
    "Se adeverește că persoana identificată mai sus este înscrisă la cursurile școlii noastre.",
    "Perioada pregătirii și rezultatele evaluării finale",
    "",
  ][n];
  return {
    title: papers[n],
    body,
    day: date(),
    name: id ? full(s) : "",
    category: s.category,
    registration: s.registration,
    teacher,
    phone: s.phone || "",
    address: ci.address || "",
    cnp: ci.cnp || "",
    identity: [
      ci.ci_series,
      ci.ci_number,
      ci.issuer,
      ci.issued_on,
      ci.expires_on,
    ]
      .filter(Boolean)
      .join(" · "),
    course: s.course_type || "",
    email: ci.email || "",
    total,
    notes: "",
    rows: [],
    ...layout(d, n),
    ...draft(d, id, n, p)?.payload,
  };
}
function Signature({
  label,
  value,
  update,
}: {
  label: string;
  value: string;
  update?: (s: string) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    [drawing, start] = useState(false);
  useEffect(() => {
    if (!update) start(false);
  }, [!!update]);
  useEffect(() => {
    if (!value) start(false);
  }, [value]);
  useEffect(() => {
    if (!drawing || !ref.current) return;
    const pad = new SignaturePad(ref.current!);
    pad.addEventListener("endStroke", () => update?.(pad.toDataURL()));
    return () => pad.off();
  }, [drawing, !!update]);
  return (
    <div className="sig">
      <b>{label}</b>
      {drawing && update ? (
        <canvas ref={ref} width={244} height={95} />
      ) : safe(value) ? (
        <img src={value} />
      ) : (
        <div className="baseline" />
      )}
      {update && (
        <button
          type="button"
          onClick={() => {
            if (drawing) {
              start(false);
              update("");
            } else start(true);
          }}
        >
          {drawing ? "Șterge" : value ? "Refă semnătura" : "Semnează"}
        </button>
      )}
    </div>
  );
}
function Sheet({
  d,
  id,
  n,
  p,
  v,
  set,
}: {
  d: Data;
  id: string;
  n: number;
  p?: Row;
  v: Row;
  set?: (fields: Row) => void;
}) {
  const s = d.students.find((x) => x.id === id) || ({} as Row),
    school = d.schools[0],
    book = n === 7,
    practice = book || n === 2;
  const lessons = d.lessons
    .filter(
      (x) => x.student_id === id && ["done", "interrupted"].includes(x.status),
    )
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const mins = (l: Row) =>
    Math.max(
      0,
      Math.round(
        (Date.parse(l.actual_end || l.ends_at) -
          Date.parse(l.actual_start || l.starts_at)) /
          60000,
      ),
    );
  const done = lessons
      .filter((l) => l.status === "done")
      .reduce((a, b) => a + mins(b), 0),
    target = s.target_minutes || 0;
  const field = (key: string, label: string, multi = false) => {
    const props = {
      "aria-label": label,
      value: v[key] ?? "",
      onChange: (e: any) => set?.({ [key]: e.target.value }),
    };
    return set ? (
      multi ? (
        <textarea rows={4} {...props} />
      ) : (
        <input {...props} />
      )
    ) : (
      <span>{v[key]}</span>
    );
  };
  const custom = safe(v.background);
  return (
    <article className="sheet">
      {custom ? (
        <div className="scan">
          <img src={custom} />
          {v.rows.map((r: Row, i: number) => (
            <span
              key={i}
              style={{
                top: r.y + "%",
                left: r.x + "%",
                fontSize: r.size + "cqw",
              }}
            >
              {r.key ? v[r.key] : r.text}
            </span>
          ))}
        </div>
      ) : (
        <>
          <div className="letterhead">
            {school.logo_path && <img src={school.logo_path} height="48" />}
            <div>
              <b>{school.name}</b>
              <p>
                {school.address} · CUI {school.cui || "—"} · ARR{" "}
                {school.arr_number || "—"}
              </p>
            </div>
          </div>
          <h1>
            {field("title", "Titlu")} {n === 0 || p ? number(d, id, p) : ""}
          </h1>
          <div className="details">
            {Object.entries({
              name: "Nume și prenume",
              registration: "Nr. înregistrare",
              category: "Categorie",
              course: "Tip curs",
              teacher: "Instructor",
              day: "Data",
              ...(![6, 7, 2, 8].includes(n)
                ? {
                    cnp: "CNP",
                    identity: "CI · emitent · valabilitate",
                    address: "Adresă",
                    phone: "Telefon",
                    email: "E-mail",
                  }
                : {}),
            }).map(([k, label]) => (
              <label key={k}>
                <small>{label}</small>
                {field(k, label)}
              </label>
            ))}
          </div>
          {n === 0 && (
            <p>
              Total contractat <b>{v.total} lei</b>
            </p>
          )}
          {p && (
            <p>
              Am primit {p.amount} lei prin {p.method} la{" "}
              {new Date(p.paid_at).toLocaleDateString("ro")}.
            </p>
          )}
          {[1, 12].includes(n) && (
            <>
              {Object.entries(docs).map(([key, label]) => {
                const x = d.documents.find(
                  (x) => x.student_id === id && x.kind === key,
                );
                return (
                  <p key={key}>
                    {label} —{" "}
                    {!id
                      ? "................"
                      : x?.expires_on && x.expires_on < date()
                        ? "expirat"
                        : x?.verified
                          ? "verificat"
                          : "lipsă"}{" "}
                    {x?.expires_on}
                  </p>
                );
              })}
              {d.exams
                .filter((e) => e.student_id === id)
                .map((e) => (
                  <p key={e.id}>
                    {e.kind} · {new Date(e.starts_at).toLocaleString("ro")} ·{" "}
                    {e.result || "programat"}
                  </p>
                ))}
            </>
          )}
          {id && (practice || n === 12) && (
            <p>
              <b>Practică efectuată {duration(done)}</b> din {duration(target)}{" "}
              · Rămase {duration(Math.max(0, target - done))}
            </p>
          )}
          {practice && (
            <>
              <h3>Jurnalul ședințelor</h3>
              {!lessons.length && <p>Nu sunt ședințe încheiate.</p>}
              {lessons.map((l, i) => (
                <div className="entry" key={l.id}>
                  <b>
                    {i + 1}.{" "}
                    {new Date(l.actual_start || l.starts_at).toLocaleString(
                      "ro",
                    )}{" "}
                    –{" "}
                    {new Date(l.actual_end || l.ends_at).toLocaleTimeString(
                      "ro",
                    )}{" "}
                    · {duration(mins(l))}{" "}
                    {l.status === "interrupted" ? "(întreruptă)" : ""}
                  </b>
                  <p>
                    {d.vehicles.find((x) => x.id === l.vehicle_id)?.plate} ·{" "}
                    {
                      d.members.find((x) => x.user_id === l.instructor_id)
                        ?.display_name
                    }{" "}
                    · Km {l.km_start ?? "—"} – {l.km_end ?? "—"}
                  </p>
                  <p>Manevre • {l.maneuvers?.join(", ") || "—"}</p>
                  <p>{l.notes}</p>
                  {(set || v["note" + l.id]) &&
                    field("note" + l.id, "Observații ședința " + (i + 1))}
                  <div className="signed">
                    {[
                      l.student_signature_path,
                      l.instructor_signature_path,
                    ].map(
                      (src, j) =>
                        safe(src) && (
                          <div key={j}>
                            {j ? "Instructor" : "Elev"}
                            <img src={src} />
                          </div>
                        ),
                    )}
                  </div>
                </div>
              ))}
            </>
          )}
          {n === 8 && (
            <>
              <h3>Lecții teoretice</h3>
              {v.rows.map((r: Row, i: number) => (
                <div className="theory" key={i}>
                  {["Data", "Tema", "Minute", "Profesor"].map((k) =>
                    set ? (
                      <input
                        key={k}
                        aria-label={k}
                        placeholder={k}
                        type={
                          k === "Minute"
                            ? "number"
                            : k === "Data"
                              ? "date"
                              : "text"
                        }
                        min="0"
                        value={r[k] || ""}
                        onChange={(e) =>
                          set({
                            rows: v.rows.map((x: Row, j: number) =>
                              i === j ? { ...x, [k]: e.target.value } : x,
                            ),
                          })
                        }
                      />
                    ) : (
                      <span key={k}>{r[k]}</span>
                    ),
                  )}
                  {set && (
                    <button
                      onClick={() =>
                        set({
                          rows: v.rows.filter((_: any, j: number) => i !== j),
                        })
                      }
                    >
                      Elimină
                    </button>
                  )}
                </div>
              ))}
              {set && (
                <button
                  onClick={() => set({ rows: [...v.rows, { Data: date() }] })}
                >
                  <Plus />
                  Adaugă lecție
                </button>
              )}
              <p>
                Total{" "}
                {duration(
                  v.rows.reduce(
                    (a: number, r: Row) =>
                      a + Math.max(0, Number(r.Minute) || 0),
                    0,
                  ),
                )}
              </p>
            </>
          )}
          <p>{field("body", "Text document", true)}</p>
          {(set || v.notes) && (
            <p>{field("notes", "Observații suplimentare", true)}</p>
          )}
        </>
      )}
      <footer className="signatures">
        {["Elev", "Instructor / Reprezentant"].map((label, i) => (
          <Signature
            key={label}
            label={label}
            value={v["sig" + i]}
            update={set ? (value) => set({ ["sig" + i]: value }) : undefined}
          />
        ))}
        {school.stamp_path && <img src={school.stamp_path} width="80" />}
      </footer>
    </article>
  );
}
export function Print({
  d,
  ids,
  types,
}: {
  d: Data;
  ids: string[];
  types: string[];
}) {
  return (
    <div className="print">
      {ids.flatMap((id) =>
        types.flatMap((t) => {
          const n = papers.indexOf(t);
          if (n === 0 || n === 12)
            return [
              <DuplexPrint key={id + t} d={d} id={id} type={n === 0 ? 0 : 1} />,
            ];
          return (
            n === 5
              ? d.payments.filter((x) => x.student_id === id)
              : [undefined]
          ).map((p) => (
            <Sheet
              key={id + t + p?.id}
              d={d}
              id={id}
              n={n}
              p={p}
              v={defaults(d, id, n, p)}
            />
          ));
        }),
      )}
    </div>
  );
}
export function Editor({
  initialPaper,
  forms,
  d,
  id,
  save,
  staff,
  admin,
  write,
  close,
  issue,
}: {
  d: Data;
  id: string;
  save: (...o: Op[]) => Promise<void>;
  staff: boolean;
  admin: boolean;
  write: boolean;
  close: () => void;
  issue: (n: number, p?: Row) => Promise<void>;
  forms: (n: number) => void;
  initialPaper?: number;
}) {
  const [n, choose] = useState(initialPaper ?? (staff ? 1 : 7)),
    payments = d.payments.filter((x) => x.student_id === id),
    [index, pick] = useState(0),
    p = n === 5 ? payments[index] : undefined;
  const [v, change] = useState<Row>(() => defaults(d, id, n, p)),
    [dirty, mark] = useState(false),
    [preview, view] = useState(!write),
    [busy, wait] = useState(false),
    [msg, say] = useState("");
  const edit = !preview && write && !busy;
  const update = (fields: Row) => {
    change((old) => ({
      ...old,
      ...(!("sig0" in fields || "sig1" in fields)
        ? { sig0: "", sig1: "" }
        : {}),
      ...fields,
    }));
    mark(true);
    say("");
  };
  const allow = () => !dirty || confirm("Renunți la modificările nesalvate?");
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function load(next: number, i = 0) {
    if (!allow()) return;
    choose(next);
    pick(i);
    change(defaults(d, id, next, next === 5 ? payments[i] : undefined));
    mark(false);
    say("");
  }
  async function run(print = false, template = false) {
    wait(true);
    say("");
    try {
      if (n === 13 && !v.background)
        throw Error("Încarcă mai întâi un formular gol.");
      if (!id && !template) {
        if (print) {
          await document.fonts.ready;
          window.print();
        }
        return;
      }
      if (template) {
        if (
          !confirm("Aplici modelul tuturor elevilor fără modificări salvate?")
        )
          return;
        const type = "layout-" + n,
          version =
            1 +
            Math.max(
              0,
              ...d.templates
                .filter((x) => x.kind === type)
                .map((x) => x.version),
            );
        const model =
          n === 13
            ? {
                background: v.background,
                rows: v.rows
                  .filter((r: Row) => r.key)
                  .map(({ key, x, y, size }: Row) => ({ key, x, y, size })),
              }
            : { title: v.title, body: v.body };
        await save({
          table: "templates",
          row: { id: uid(), kind: type, version, html: JSON.stringify(model) },
        });
        say("Model salvat pentru școală");
        return;
      }
      if (dirty) {
        const old = draft(d, id, n, p);
        await save({
          table: "drafts",
          edit: !!old,
          row: {
            id: old?.id || uid(),
            student_id: id,
            kind: kind(n, p),
            revision: old?.revision,
            payload: v,
          },
        });
        mark(false);
        say("Document salvat");
      }
      if (print) {
        if (
          ![5, 6, 7, 13].includes(n) &&
          (!/^[1-9]\d{12}$/.test(v.cnp) || !v.address || !v.identity) &&
          ![2, 8].includes(n)
        )
          throw Error("Verifică datele de identitate din document.");
        await issue(n, p);
      }
    } catch (e: any) {
      say(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="studio" role="dialog" aria-label="Documentele elevului">
      <div className="tools">
        <button disabled={busy} onClick={() => allow() && close()}>
          <X /> Închide
        </button>
        <b>
          {id
            ? full(d.students.find((s) => s.id === id))
            : "Completare manuală"}
        </b>
        {staff && (
          <button
            onClick={() => {
              if (allow()) {
                close();
                forms(({ 0: 0, 12: 1, 3: 2, 7: 3 } as Row)[n] ?? 1);
              }
            }}
          >
            Formulare A4 și caiet
          </button>
        )}
        {staff && (
          <select
            aria-label="Document"
            value={n}
            disabled={busy}
            onChange={(e) => {
              const next = +e.target.value;
              if (next >= 1000) {
                if (allow()) {
                  close();
                  forms(next);
                }
                return;
              }
              if (next === 0 || next === 12) {
                if (allow()) {
                  close();
                  forms(next === 0 ? 0 : 1);
                }
              } else load(next);
            }}
          >
            <optgroup label="Formulare complete • față-verso">
              <option value="0">Contract de școlarizare • 2 pagini</option>
              <option value="12">
                Fișa de școlarizare + certificat • 2 pagini
              </option>
            </optgroup>
            {scanned(d).length > 0 && (
              <optgroup label="Modelele școlii">
                {scanned(d).map((x, i) => (
                  <option key={x.id} value={1000 + i}>
                    {x.category} · {x.title}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="Alte documente">
              {papers.map((t, i) =>
                i === 0 || i === 12 ? null : (
                  <option
                    value={i}
                    key={t}
                    disabled={i === 5 && !payments.length}
                  >
                    {t}
                  </option>
                ),
              )}
            </optgroup>
          </select>
        )}
        {n === 5 && (
          <select
            aria-label="Plată"
            value={index}
            onChange={(e) => load(n, +e.target.value)}
          >
            {payments.map((r, i) => (
              <option key={r.id} value={i}>
                {r.amount} lei · {r.paid_at.slice(0, 10)}
              </option>
            ))}
          </select>
        )}
        {write && (
          <>
            <button onClick={() => view(!preview)}>
              {preview ? (
                <>
                  <PenLine />
                  Editează
                </>
              ) : (
                <>
                  <Eye />
                  Previzualizare
                </>
              )}
            </button>
            {id && (
              <button disabled={busy || !dirty} onClick={() => run()}>
                <Save />
                Salvează
              </button>
            )}
          </>
        )}
        <button className="primary" disabled={busy} onClick={() => run(true)}>
          <Printer />
          Tipărește / PDF
        </button>
      </div>
      <div className="desk">
        <div className="hint">
          {msg ||
            (!id
              ? "Exemplar manual · tipărește sau salvează ca PDF înainte de închidere."
              : "") ||
            (dirty
              ? "Modificări nesalvate"
              : "Model orientativ • Completează înainte de semnare. Modificările de text șterg semnăturile formularului.")}
        </div>
        {edit && (
          <div className="options">
            <button
              onClick={() => {
                if (
                  confirm(
                    "Reiei datele actuale din fișă și elimini modificările și semnăturile documentului?",
                  )
                ) {
                  change(defaults({ ...d, drafts: [] }, id, n, p));
                  mark(true);
                }
              }}
            >
              {id ? "Reia datele elevului" : "Resetează formularul"}
            </button>
            {admin && (
              <button onClick={() => run(false, true)}>
                Salvează modelul școlii
              </button>
            )}
          </div>
        )}
        {edit && n === 13 && (
          <section>
            <label>
              Formular gol • PDF, JPG sau PNG, maximum 12 MB
              <input
                type="file"
                accept="application/pdf,image/png,image/jpeg"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  wait(true);
                  try {
                    update({ background: await pageImage(f) });
                  } catch (err: any) {
                    say(err.message);
                  } finally {
                    wait(false);
                  }
                }}
              />
            </label>
            {v.background && (
              <>
                {v.rows.map((r: Row, i: number) => {
                  const patch = (a: Row) =>
                    update({
                      rows: v.rows.map((x: Row, j: number) =>
                        i === j ? { ...x, ...a } : x,
                      ),
                    });
                  return (
                    <div className="placement" key={i}>
                      <select
                        value={r.key}
                        onChange={(e) => patch({ key: e.target.value })}
                      >
                        {Object.entries({
                          "": "Text liber",
                          name: "Elev",
                          teacher: "Instructor",
                          day: "Data",
                          registration: "Număr",
                          category: "Categorie",
                          cnp: "CNP",
                          identity: "CI",
                          address: "Adresă",
                          phone: "Telefon",
                        }).map(([k, t]) => (
                          <option key={k} value={k}>
                            {t}
                          </option>
                        ))}
                      </select>
                      {!r.key && (
                        <input
                          placeholder="Text"
                          value={r.text || ""}
                          onChange={(e) => patch({ text: e.target.value })}
                        />
                      )}
                      {["x", "y", "size"].map((k) => (
                        <label key={k}>
                          {k === "size" ? "Mărime" : k.toUpperCase() + " %"}
                          <input
                            type="number"
                            step=".1"
                            value={r[k]}
                            onChange={(e) =>
                              patch({
                                [k]: Math.min(
                                  k === "size" ? 8 : 98,
                                  Math.max(0, +e.target.value),
                                ),
                              })
                            }
                          />
                        </label>
                      ))}
                      <button
                        onClick={() =>
                          update({
                            rows: v.rows.filter((_: any, j: number) => i !== j),
                          })
                        }
                      >
                        <X />
                      </button>
                    </div>
                  );
                })}
                <button
                  onClick={() =>
                    update({
                      rows: [
                        ...v.rows,
                        { key: "name", x: 10, y: 15, size: 2.2 },
                      ],
                    })
                  }
                >
                  <Plus />
                  Adaugă rubrică
                </button>
              </>
            )}
          </section>
        )}
        {!id &&
          createPortal(
            <div className="print">
              <Sheet d={d} id="" n={n} v={v} />
            </div>,
            document.body,
          )}
        <Sheet
          key={n + "-" + index}
          d={d}
          id={id}
          n={n}
          p={p}
          v={v}
          set={edit ? update : undefined}
        />
      </div>
    </div>
  );
}
