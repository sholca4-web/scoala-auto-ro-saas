import { available, checkClass } from "./categories";
import { useState } from "react";
import { Data, Row, date, uid, Op } from "./data";
import { options, full, complete } from "./students";
import { Form } from "./forms";
export const days = ["Luni", "Marți", "Miercuri", "Joi", "Vineri", "Sâmbătă"];
export const subjects = [
  "Legislație rutieră",
  "Legislație specifică",
  "Conducere preventivă și ecologică",
  "Prim ajutor",
  "Controlul și întreținerea autovehiculului",
];
export const groupPapers = [
  "Tabel nominal · simplu",
  "Catalog de prezență",
  "Orar de pregătire teoretică",
  "Tabel ARR • pentru verificare",
  "Situația dosarelor",
  "Catalog · discipline și evaluare finală",
  "Tabel nominal · contracte și permise",
  "Componență grupă",
];
export function Groups({
  d,
  teachers,
  open,
  save,
  enroll,
  print,
  write,
}: {
  d: Data;
  teachers: Row;
  open: (f: Form) => void;
  save: (...x: Op[]) => Promise<void>;
  enroll: (g: Row, s?: Row) => void;
  print: (ids: string[], g: Row) => void;
  write: boolean;
}) {
  const [q, set] = useState("");
  const list = (d.cohorts || [])
    .slice()
    .sort((a, b) => b.starts.localeCompare(a.starts));
  function edit(g?: Row) {
    const slots = Object.fromEntries(
      days.flatMap((day, i) =>
        subjects.map((s, j) => ["t" + i + j, [s + " • " + day, "text", true]]),
      ),
    );
    open({
      title: g ? "Modifică grupa" : "Creează grupă",
      initial: {
        year: +date().slice(0, 4),
        capacity: 30,
        category: available(d).includes("B") ? "B" : available(d)[0],
        ...g,
        ...g?.timetable,
      },
      sections: {
        year: "Seria de școlarizare",
        name: "Grupa",
        ...Object.fromEntries(
          days.map((day, i) => [
            "t" + i + "0",
            day + " • orar opțional (08:00-10:00)",
          ]),
        ),
      },
      fields: {
        year: ["An", "number"],
        series: ["Serie"],
        series_start: ["Început serie", "date", true],
        series_end: ["Sfârșit serie", "date", true],
        name: ["Grupă"],
        capacity: ["Locuri (1–30)", "number"],
        category: ["Categorie", options(available(d, g?.category))],
        starts: ["Început grupă", "date"],
        ends: ["Sfârșit grupă", "date"],
        teacher: ["Profesor legislație", "text", true],
        instructor_id: ["Instructor", teachers, true],
        ...slots,
      },
      submit: (v) => {
        if (g?.category !== v.category || g?.instructor_id !== v.instructor_id)
          checkClass(d, v);
        if (
          !Number.isInteger(v.year) ||
          v.year < 1900 ||
          v.year > 2200 ||
          !Number.isInteger(v.capacity) ||
          v.capacity < 1 ||
          v.capacity > 30 ||
          v.starts > v.ends ||
          (v.series_start && v.series_end && v.series_start > v.series_end)
        )
          throw Error("Verifică anul, perioadele și capacitatea.");
        const current = g
          ? d.students.filter((s) => !s.archived && s.cohort_id === g.id)
          : [];
        if (
          current.length > v.capacity ||
          current.some((s) => s.category !== v.category)
        )
          throw Error("Verifică elevii deja înscriși.");
        if (
          list.some(
            (x) =>
              x.id !== g?.id &&
              x.year === v.year &&
              x.series === v.series &&
              x.name === v.name,
          )
        )
          throw Error("Grupa există deja.");
        const timetable: Row = {};
        for (const key of Object.keys(slots)) {
          const h = v[key]?.replace(/\s/g, "");
          if (
            h &&
            (!/^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/.test(h) ||
              h.slice(0, 5) >= h.slice(6))
          )
            throw Error("Orar invalid. Folosește 08:00-10:00.");
          if (h) timetable[key] = h;
          delete v[key];
        }
        return save({
          table: "cohorts",
          edit: !!g,
          row: { ...v, timetable, id: g?.id || uid(), revision: g?.revision },
        });
      },
    });
  }
  return (
    <>
      <section>
        <div className="ops">
          <input
            aria-label="Caută grupă"
            placeholder="An, serie, grupă…"
            value={q}
            onChange={(e) => set(e.target.value)}
          />
          {write && (
            <button className="primary" onClick={() => edit()}>
              + Creează grupă
            </button>
          )}
        </div>
        {!list.length && <p>Creează prima grupă, apoi adaugă elevii.</p>}
      </section>
      {list
        .filter((g) =>
          [g.year, g.series, g.name, g.category]
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase()),
        )
        .map((g) => {
          const rows = d.students.filter(
            (s) => !s.archived && s.cohort_id === g.id,
          );
          return (
            <section key={g.id}>
              <h2>
                Grupa {g.name} · Seria {g.series}/{g.year}
              </h2>
              <p>
                Categoria {g.category} · {g.starts} – {g.ends} · {g.teacher}{" "}
                {teachers[g.instructor_id]}
              </p>
              <strong>
                {rows.length} / {g.capacity} elevi · {g.capacity - rows.length}{" "}
                locuri libere
              </strong>
              <progress
                style={{ display: "block", margin: "12px 0" }}
                max={g.capacity}
                value={rows.length}
              />
              <div className="ops">
                {write && (
                  <>
                    <button onClick={() => edit(g)}>Modifică grupa</button>
                    <button
                      disabled={rows.length >= g.capacity}
                      onClick={() => enroll(g)}
                    >
                      Elev nou
                    </button>
                    <select
                      aria-label="Înscrie elev existent"
                      value=""
                      disabled={rows.length >= g.capacity}
                      onChange={(e) => {
                        const s = d.students.find(
                          (s) => s.id === e.target.value,
                        );
                        if (s) enroll(g, s);
                      }}
                    >
                      <option value="">Înscrie elev existent…</option>
                      {d.students
                        .filter(
                          (s) =>
                            !s.archived &&
                            !s.cohort_id &&
                            s.category === g.category,
                        )
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {full(s)} · {s.registration}
                          </option>
                        ))}
                    </select>
                  </>
                )}
                <button
                  onClick={() =>
                    print(
                      rows.map((s) => s.id),
                      g,
                    )
                  }
                >
                  Documente și tipărire
                </button>
              </div>
              {rows.map((s) => (
                <div className="line" key={s.id}>
                  <b className="grow">{full(s)}</b>
                  {complete(d, s.id) ? "Dosar complet" : "Dosar incomplet"}
                  {write && (
                    <button onClick={() => enroll(g, s)}>Fișă elev</button>
                  )}
                </div>
              ))}
            </section>
          );
        })}
    </>
  );
}
