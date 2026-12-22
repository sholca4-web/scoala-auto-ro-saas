import { useRef, useState, type ReactNode } from "react";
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
  add,
}: {
  d: Data;
  show: (config: Row) => void;
  edit: (id: string, n: number) => void;
  scanner: ReactNode;
  add?: (done: (id: string) => void) => void;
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
  const dialog = useRef<HTMLDialogElement>(null);
  type Model = (typeof forms)[number];
  const [chosen, setChosen] = useState<Model>();
  const [term, filter] = useState("");
  const receipt = chosen?.editor && chosen.type === 5;
  const matches = students.filter((s) =>
    norm(
      [full(s), s.surname, s.given_name, s.registration, s.category].join(" "),
    ).includes(norm(term)),
  );
  function launch(f: Model, id: string) {
    dialog.current?.close();
    pick(id);
    if (f.editor) return edit(id, f.type);
    show({ type: f.type, blank: !id, manual: !id, ids: [id] });
  }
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
        Alege documentul, apoi elevul sau completarea manuală. Pentru
        documentele de grupă, alege grupa de mai sus.
      </p>
      <dialog className="pickPupil" ref={dialog} aria-labelledby="pickTitle">
        <div className="ops">
          <h2 className="grow" id="pickTitle">
            {chosen?.title}
          </h2>
          <button onClick={() => dialog.current?.close()}>Închide</button>
        </div>
        <label>
          Caută elev
          <input
            type="search"
            value={term}
            onChange={(e) => filter(e.target.value)}
            placeholder="Nume sau număr intern"
          />
        </label>
        <div className="ops">
          {add && chosen && !receipt && (
            <button
              className="primary"
              onClick={() => {
                dialog.current?.close();
                add((id) => launch(chosen, id));
              }}
            >
              + Elev nou
            </button>
          )}
          {chosen && !receipt && (
            <button onClick={() => launch(chosen, "")}>Completez manual</button>
          )}
        </div>
        {receipt && <p>Chitanța necesită o plată înregistrată.</p>}
        <div className="pickRows">
          {!matches.length && <p>Nu am găsit elevul.</p>}
          {chosen &&
            matches
              .slice()
              .sort(
                (a, b) => Number(b.id === student) - Number(a.id === student),
              )
              .map((s) => (
                <button
                  key={s.id}
                  disabled={
                    receipt && !d.payments.some((p) => p.student_id === s.id)
                  }
                  onClick={() => launch(chosen, s.id)}
                >
                  <b>{full(s)}</b>
                  <small>
                    {s.id === student ? "Selectat · " : ""}
                    {s.category} · nr. {s.registration}
                  </small>
                </button>
              ))}
        </div>
      </dialog>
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
                return (
                  <button
                    key={f.title + f.type}
                    onClick={() => {
                      if (section === 2)
                        return show({
                          type: f.type,
                          blank: !group,
                          manual: !group,
                          group: group || {},
                          ids: rows.map((s) => s.id),
                        });
                      setChosen(f);
                      filter("");
                      dialog.current?.showModal();
                      dialog.current?.querySelector("input")?.focus();
                    }}
                  >
                    <Icon />
                    <span>
                      {f.title}
                      <small>{f.sub}</small>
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
