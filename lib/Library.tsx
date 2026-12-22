import { useState, type ReactNode } from "react";
import { FileText, Users, ScanLine, ArrowUpRight, Search } from "lucide-react";
import { Data, Row } from "./data";
import { titles } from "./folio";
import { scanned } from "./scans";
import { groupPapers } from "./groups";
import { full, papers } from "./students";

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
export function Library({
  d,
  show,
  edit,
  scanner,
}: {
  d: Data;
  show: (config: Row) => void;
  edit: (id: string, n: number) => void;
  scanner: ReactNode;
}) {
  const [query, search] = useState(""),
    [tab, select] = useState(0),
    [student, pick] = useState(""),
    [cohort, choose] = useState("");
  const students = d.students
    .filter((s) => !s.archived)
    .sort((a, b) => full(a).localeCompare(full(b), "ro"));
  const pupil = students.find((s) => s.id === student);
  const groups = d.cohorts || [],
    group = groups.find((g) => g.id === cohort);
  const rows = group ? students.filter((s) => s.cohort_id === group.id) : [];
  const forms = [
    ...titles.map((title, type) => ({
      title,
      type,
      section: 1,
      editor: false,
      sub: "Formular A4",
    })),
    ...papers
      .map((title, type) => ({
        title,
        type,
        section: 1,
        editor: true,
        sub: "Formular editabil",
      }))
      .filter((x) => ![0, 7, 12].includes(x.type)),
    ...groupPapers.map((title, i) => ({
      title,
      type: i + 5,
      section: 2,
      editor: false,
      sub: "Grupă și serie",
    })),
    ...scanned(d).map((m, i) => ({
      title: String(m.title),
      type: i + 1000,
      section: 3,
      editor: false,
      sub: String(m.category),
    })),
  ];
  const visible = forms.filter(
    (f) =>
      (!tab || f.section === tab) &&
      norm(f.title + " " + f.sub).includes(norm(query)),
  );
  return (
    <div className="docShelf">
      <div className="libraryHead">
        <label>
          <Search size={18} />
          <input
            aria-label="Caută document"
            placeholder="Caută după titlu…"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {scanner}
      </div>
      <div className="docTabs">
        {["Toate", "Elevi", "Grupe", "Modelele mele"].map((name, i) => (
          <button key={i} aria-pressed={i === tab} onClick={() => select(i)}>
            {name}{" "}
            <small>{forms.filter((f) => !i || f.section === i).length}</small>
          </button>
        ))}
      </div>
      <div className="docContext">
        {tab !== 2 && (
          <label>
            Date elev
            <select
              value={pupil?.id || ""}
              onChange={(e) => pick(e.target.value)}
            >
              <option value="">Fără elev · completez manual</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {full(s)} · {s.category} · nr. {s.registration}
                </option>
              ))}
            </select>
          </label>
        )}
        {tab < 1 || tab === 2 ? (
          <label>
            Date grupă
            <select
              value={group?.id || ""}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">Fără grupă · completez manual</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} · seria {g.series}/{g.year} · {g.category}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <p>
        Deschide un model pentru editare sau tipărire. Pentru completare
        automată, alege mai întâi elevul sau grupa. Exemplarele manuale nu se
        salvează în fișa unui elev.
      </p>
      {!visible.length && (
        <p role="status">
          {query
            ? "Nu am găsit documentul."
            : "Nu există modele scanate pentru această școală."}
        </p>
      )}
      {[1, 2, 3].map((section) => {
        const list = visible.filter((f) => f.section === section);
        if (!list.length) return null;
        const Icon = [FileText, FileText, Users, ScanLine][section];
        return (
          <div key={section}>
            <h2>
              {
                ["", "Documente elev", "Documente grupă", "Modelele mele"][
                  section
                ]
              }
            </h2>
            <div className="docGrid">
              {list.map((f) => {
                const receipt = f.editor && f.type === 5;
                const blocked =
                  receipt &&
                  (!pupil ||
                    !d.payments.some((p) => p.student_id === pupil.id));
                const blank = section === 2 ? !group : !pupil;
                return (
                  <button
                    key={f.title + f.type}
                    disabled={blocked}
                    onClick={() => {
                      if (f.editor) return edit(pupil?.id || "", f.type);
                      show({
                        type: f.type,
                        blank,
                        manual: blank,
                        ids:
                          section === 2
                            ? rows.map((s) => s.id)
                            : [pupil?.id || ""],
                        group: section === 2 ? group || {} : undefined,
                      });
                    }}
                  >
                    <Icon />
                    <span>
                      {f.title}
                      <small>
                        {blocked
                          ? "Alege un elev cu o plată înregistrată"
                          : f.sub}
                      </small>
                    </span>
                    <ArrowUpRight size={16} />
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
