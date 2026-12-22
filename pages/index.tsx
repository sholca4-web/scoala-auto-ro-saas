import { Recovery } from "../lib/Recovery";
import { Wordmark } from "../lib/Wordmark";
import { Signature } from "../lib/Signature";
import { Library } from "../lib/Library";
import { Files } from "lucide-react";
import { Board, palette, useDaylight } from "../lib/Appearance";
import { Copilot } from "../lib/Copilot";
import { Inspector } from "../lib/DossierTools";
import { vehicleImage } from "../lib/VehiclePhoto";
import { Hub, Logo, useModules } from "../lib/Platform";
import { ScanLibrary } from "../lib/scans";
import { Updates } from "../lib/Updates";
import { available, vehicles, selection } from "../lib/categories";
import { Groups } from "../lib/groups";
import { Folio, titles } from "../lib/folio";
import { Owner, Grid, Verify, Security } from "../lib/Owner";
import { Finder, clean } from "../lib/finder";
import { Print, Editor } from "../lib/documents";
import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  CarFront,
  Wallet,
  Settings,
  FileText,
  Clock3,
  Plus,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Menu,
  Moon,
  Sun,
  Bell,
  CloudCheck,
  LogOut,
  GraduationCap,
  Search,
  ShieldCheck,
  TriangleAlert,
  Check,
  Printer,
  Download,
  RefreshCw,
  Building2,
  Play,
  History,
  UserRound,
  ChevronsUpDown,
} from "lucide-react";
import { useSession, db } from "../lib/session";
import { Row, Op, uid, date, docs, names, stages } from "../lib/data";
import { Form, Dialog, accountForm } from "../lib/forms";
import {
  full,
  studentForm,
  options,
  papers,
  missing,
  complete,
} from "../lib/students";
import { labels, booking, drive, cancelled } from "../lib/drive";
const sections = [
  "Panou general",
  "Elevi",
  "Calendar",
  "Dosare",
  "Flotă auto",
  "Financiar",
  "Echipă",
  "Setări",
  "Jurnal",
  "Școli",
  "Grupe și serii",
  "Documente",
];
const icons = [
  LayoutDashboard,
  Users,
  CalendarDays,
  FileText,
  CarFront,
  Wallet,
  Users,
  Settings,
  History,
  Building2,
  Users,
  Files,
];
const access: Row = {
  admin: [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11],
  office: [0, 1, 2, 3, 4, 5, 10, 11],
  instructor: [0, 1, 2, 4],
  student: [0, 1, 2, 3, 5],
  owner: [9],
};
const clock = (s: string) =>
  new Date(s).toLocaleTimeString("ro", { hour: "2-digit", minute: "2-digit" });
const dayOf = (s: string) => new Date(s).toLocaleDateString("sv-SE");
const roman = (day: string, opts: any) =>
  new Date(day + "T12:00").toLocaleDateString("ro", opts);
const money = (n: number) => n.toLocaleString("ro-RO") + " lei";
const initials = (n: string) =>
  n
    .split(" ")
    .map((a) => a[0])
    .slice(0, 2)
    .join("");
export default function Home() {
  const {
    data: d,
    user,
    login,
    gate,
    challenge,
    choices,
    busy,
    switchSchool,
    sync,
    save,
    error,
    notice,
    online,
    pending,
    conflicts,
    resolveConflict,
    locked,
    logout,
  } = useSession();
  const flags = useModules(user?.school || undefined);
  const daylight = useDaylight();
  const [folio, showFolio] = useState<Row>(),
    [archive, showArchive] = useState(false);
  const [page, setPage] = useState(0),
    [form, open] = useState<Form>(),
    [mode, theme] = useState("auto"),
    [drawer, toggle] = useState(false),
    [offset, move] = useState(0),
    [q, search] = useState(""),
    [selected, select] = useState<string[]>([]),
    [editing, editDoc] = useState<string>(),
    [paperIndex, setPaperIndex] = useState<number>(),
    [print, setPrint] = useState<any>(),
    [filter, stage] = useState(""),
    [finder, find] = useState(false),
    [instructor, filterTeacher] = useState(""),
    [folder, filterFolder] = useState(""),
    [state, filterState] = useState("");
  useEffect(() => {
    theme(localStorage.getItem("auto-theme") || "auto");
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") toggle(false);
      if (
        user &&
        editing === undefined &&
        !form &&
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        find((f) => !f);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [user, editing, form]);
  useEffect(() => {
    document.documentElement.dataset.mode = mode;
  }, [mode]);
  const logo = (
    <div className="brand">
      <img width="38" src="/icon.svg" />
      <Wordmark />
    </div>
  );
  const [signup, register] = useState(false),
    [compact, collapse] = useState(false);
  const [reset, setReset] = useState<string | null>(null);
  useEffect(() => {
    if (!db) return;
    const code = new URLSearchParams(location.search).get("code");
    if (code) setReset(code);
  }, []);
  if (reset !== null)
    return (
      <main className="spiral liveRoad">
        <Signature />
        <div className="login">
          {logo}
          <Recovery
            code={reset}
            exit={() => (reset ? location.replace("/") : setReset(null))}
          />
        </div>
      </main>
    );
  if (challenge)
    return (
      <main className="spiral liveRoad">
        <Signature />
        <div className="login">
          <div className="brand">
            <svg
              width="48"
              height="25"
              viewBox="0 0 410 180"
              aria-hidden="true"
            >
              <use href="#left" fill="#ed813e" />
              <use href="#right" fill="#faf8f3" />
            </svg>
            <Wordmark />
          </div>
          <Verify id={challenge} done={() => login()} cancel={logout} />
        </div>
      </main>
    );
  if (gate)
    return (
      <main className="spiral liveRoad">
        <Signature />
        <div className="login">
          <div className="brand">
            <svg
              width="48"
              height="25"
              viewBox="0 0 410 180"
              aria-hidden="true"
            >
              <use href="#left" fill="#ed813e" />
              <use href="#right" fill="#faf8f3" />
            </svg>
            <Wordmark />
          </div>
          {gate.startsWith("optional:") ? (
            <>
              <Security setup />
              <button
                onClick={() => {
                  sessionStorage.setItem("later-mfa:" + gate.slice(9), "1");
                  login().catch((e) => notice(e.message));
                }}
              >
                Mai târziu
              </button>
            </>
          ) : gate === "mfa" ? (
            <Security setup />
          ) : gate.startsWith("pending:") ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const code = String(
                  new FormData(e.currentTarget).get("code") || "",
                );
                login(undefined, undefined, undefined, code).catch((e) =>
                  notice(e.message),
                );
              }}
            >
              <h2>Dispozitiv în așteptare</h2>
              <p>
                Comunică administratorului identificatorul{" "}
                <b>{gate.slice(8)}</b>. După aprobare, apasă Verifică sau
                introdu codul unic primit.
              </p>
              <label>
                Cod de adăugare (opțional)
                <input name="code" autoComplete="off" />
              </label>
              <button className="primary" disabled={busy}>
                Verifică accesul
              </button>
            </form>
          ) : (
            <h3>
              {gate === "blocked"
                ? "Cont blocat. Contactează administratorul."
                : gate === "revoked"
                  ? "Accesul acestui dispozitiv a fost revocat."
                  : gate === "unknown"
                    ? "Nu ai o școală activă."
                    : gate === "limit"
                      ? "Limita de cereri a fost atinsă. Contactează administratorul."
                      : "Reconectează-te pentru a continua."}
            </h3>
          )}
          <p role="alert">{error}</p>
          <button onClick={logout}>Deconectare</button>
        </div>
      </main>
    );
  if (!user)
    return (
      <main className="spiral liveRoad">
        <Signature />
        <div className="login">
          <div className="brand">
            <svg
              width="48"
              height="25"
              viewBox="0 0 410 180"
              aria-hidden="true"
            >
              <use href="#left" fill="#ed813e" />
              <use href="#right" fill="#faf8f3" />
            </svg>
            <Wordmark />
          </div>
          {db && !choices.length && (
            <h2>{signup ? "Creează cont" : "Intră în cont"}</h2>
          )}
          {db && choices.length > 0 ? (
            <>
              <h2>Alege școala</h2>
              {choices.map((m) => (
                <button
                  disabled={busy}
                  className="secondary"
                  key={m.school_id}
                  onClick={() =>
                    login(undefined, undefined, m.school_id).catch((e) =>
                      notice(e.message),
                    )
                  }
                >
                  {m.name} ·{" "}
                  {m.school_id === "owner" ? "SaaS" : m.school_id.slice(-8)}
                </button>
              ))}
              {error && <p role="status">{error}</p>}
              <button onClick={logout}>Deconectare</button>
            </>
          ) : (
            db && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  if (signup) {
                    db!.auth
                      .signUp({
                        email: String(f.get("email")),
                        password: String(f.get("password")),
                        options: { emailRedirectTo: location.origin },
                      })
                      .then(({ error }) => {
                        notice(
                          error?.message ||
                            "Verifică e-mailul pentru confirmare, apoi conectează-te.",
                        );
                        if (!error) register(false);
                      });
                    return;
                  }
                  login(
                    String(f.get("email")),
                    String(f.get("password")),
                  ).catch((e) => notice(e.message));
                }}
              >
                <label>
                  E-mail
                  <input
                    autoComplete="email"
                    name="email"
                    placeholder="Adresa de e-mail"
                    type="email"
                    required
                  />
                </label>
                <label>
                  Parolă
                  <input
                    name="password"
                    autoComplete={signup ? "new-password" : "current-password"}
                    placeholder="Parola ta"
                    type="password"
                    required
                  />
                </label>

                <button disabled={busy} className="primary">
                  {signup ? "Creează cont" : "Autentificare"}
                </button>
                {!signup && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setReset("")}
                  >
                    Am uitat parola
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    register(!signup);
                    notice("");
                  }}
                >
                  {signup
                    ? "Înapoi la autentificare"
                    : "Am invitație · Creează cont"}
                </button>
                {error && <p role="status">{error}</p>}
              </form>
            )
          )}
          <footer>
            {db && (
              <>
                <a href="/prezentare">Prezentare și demonstrație</a>
                <a href="/ghid">Ghid</a>
              </>
            )}
            <Updates blocked={busy} />
          </footer>
        </div>
      </main>
    );
  const role = user.role,
    admin = role === "admin",
    staff = admin || role === "office",
    write = !locked && role !== "student",
    p = role === "owner" ? 9 : page;
  const go = (n: number) => {
    setPage(n);
    filterTeacher("");
    filterState("");
    filterFolder("");
    find(false);
    select([]);
    window.scrollTo(0, 0);
    search("");
    stage("");
    toggle(false);
  };
  const school = d.schools[0] || {},
    day = date(offset),
    students = Object.fromEntries(
      d.students.map((s) => [
        s.id,
        full(s) +
          (d.students.some((x) => x.id !== s.id && full(x) === full(s))
            ? " · " + s.category + " · " + s.registration
            : ""),
      ]),
    ),
    cars = Object.fromEntries(d.vehicles.map((x) => [x.id, x.plate])),
    teachers = Object.fromEntries(
      d.instructors
        .filter((i) => i.slot)
        .map((i) => [
          i.id,
          d.members.find((x) => x.user_id === i.id)?.display_name ||
            "Instructor",
        ]),
    );
  const agenda = d.lessons
    .filter(
      (l) =>
        dayOf(l.starts_at) === day &&
        (p === 0 ||
          ((!instructor || l.instructor_id === instructor) &&
            (!state || l.status === state))),
    )
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const nextLesson = d.lessons
    .filter(
      (l) =>
        (l.status === "active" ||
          (l.status === "planned" && Date.parse(l.ends_at) > Date.now())) &&
        (role !== "instructor" || l.instructor_id === user.id),
    )
    .sort(
      (a, b) =>
        Number(b.status === "active") - Number(a.status === "active") ||
        Date.parse(a.starts_at) - Date.parse(b.starts_at),
    )[0];
  const focusClass =
    d.students.find((s) => s.id === nextLesson?.student_id)?.category ||
    d.vehicles.find((v) => v.id === nextLesson?.vehicle_id)?.category ||
    (role === "instructor"
      ? d.instructors
          .find((i) => i.id === user.id)
          ?.categories?.find((k: string) => available(d).includes(k))
      : null) ||
    d.students.find((s) => !s.archived && available(d).includes(s.category))
      ?.category ||
    (available(d).includes("B") ? "B" : available(d)[0]);
  const active = d.students.filter((s) => !s.archived);
  const ready = active.filter((s) => complete(d, s.id)).length,
    total = active.length;
  const alerts = [
    ...d.licenses
      .filter((l) => l.status !== "suspended")
      .map((l) => [
        "Licență",
        d.schools.find((s) => s.school_id === l.school_id)?.name,
        l.expires_at?.slice(0, 10),
      ]),
    ...d.vehicles.flatMap((v) =>
      ["itp", "rca", "casco", "vignette", "tachograph"].map((k) => [
        k.toUpperCase(),
        v.plate,
        v[k],
      ]),
    ),
    ...d.instructors.map((i) => [
      "Atestat",
      teachers[i.id],
      i.certificate_until,
    ]),
    ...d.documents.map((x) => [
      docs[x.kind],
      students[x.student_id],
      x.expires_on,
    ]),
  ]
    .filter((x) => x[2] && x[2] <= date(30))
    .sort((a, b) => a[2].localeCompare(b[2]));
  const income = d.payments.reduce((a, x) => a + Number(x.amount), 0);
  const add = (
    table: string,
    title: string,
    fields: Row,
    initial: Row = {},
    extra?: (v: Row) => Op[],
  ) =>
    open({
      title,
      fields,
      initial,
      submit: (v) => {
        const row = {
          ...v,
          id: initial.id || uid(),
          revision: initial.revision,
        };
        return save(
          { table, row, edit: !!initial.id },
          ...(extra?.(row) || []),
        );
      },
    });
  async function allocate(ids: string[]) {
    const todo = ids.filter(
      (id) =>
        !d.printed.some(
          (x) =>
            x.student_id === id &&
            d.series.some((y) => y.id === x.series_id && y.kind === "contract"),
        ),
    );
    if (todo.length) {
      if (locked || !staff)
        throw Error("Nu poți emite contracte în acest mod.");
      if (!online || pending) throw Error("Sincronizează înainte de emitere.");
      let series = d.series.find((x) => x.kind === "contract"),
        tpl = d.templates.find((x) => x.kind === "contract");
      if (!admin && (!series || !tpl))
        throw Error("Administratorul trebuie să configureze prima serie.");
      const ops: Op[] = [];
      if (!series) {
        series = { id: uid(), prefix: "CT", kind: "contract" };
        ops.push({ table: "series", row: series });
      }
      if (!tpl) {
        tpl = {
          id: uid(),
          version: 1,
          kind: "contract",
          html: "<article>Contract</article>",
        };
        ops.push({ table: "templates", row: tpl });
      }
      for (const student_id of todo)
        ops.push({
          table: "printed",
          row: {
            student_id,
            series_id: series.id,
            template_id: tpl.id,
            id: uid(),
            ...(!db ? { number: d.printed.length + ops.length + 1 } : {}),
          },
        });
      await save(...ops);
    }
  }
  function issue(ids: string[], direct?: number, payment?: Row) {
    const request: Form = {
      title: "Tipărire A4",
      button: "Tipărește / Salvează PDF",
      fields: Object.fromEntries(papers.map((k) => [k, [k, "checkbox", true]])),
      initial: { [papers[1]]: true },
      extra: (
        <button
          type="button"
          onClick={(e) => {
            for (const x of Array.from(
              e.currentTarget.form!.querySelectorAll<HTMLInputElement>(
                "input[type=checkbox]",
              ),
            ))
              x.checked = ![papers[5], papers[13]].includes(x.name);
          }}
        >
          Selectează dosarul complet (fără chitanțe)
        </button>
      ),
      submit: async (v) => {
        if (!ids.length) throw Error("Selectează elevi");
        const types = papers.filter((t) => v[t]);
        if (!types.length) throw Error("Alege un document");
        if (
          types.some(
            (t) => ![papers[5], papers[6], papers[7], papers[13]].includes(t),
          )
        ) {
          const errors = d.students
            .filter((s) => ids.includes(s.id) && missing(d, s))
            .map((s) => full(s) + " — " + missing(d, s));
          if (errors.length) throw Error(errors.join(" • "));
        }
        if (
          types.includes(papers[5]) &&
          !d.payments.some((x) => ids.includes(x.student_id))
        )
          throw Error("Nu există plăți");
        if (types.includes(papers[0])) {
          await allocate(ids);
        }
        setPrint({ ids, types, payment: payment?.id });
        setTimeout(() => window.print(), 150);
      },
    };
    if (direct !== undefined) return request.submit({ [papers[direct]]: true });
    open(request);
  }
  function action(label: string, fn: () => void, Icon = Plus) {
    return (
      <button className="primary" onClick={fn}>
        <Icon />
        {label}
      </button>
    );
  }
  const schedule = () => open(booking(d, day, save));

  function pupil(
    s?: Row,
    g?: Row,
    source?: Row,
    resume?: (id: string) => void,
  ) {
    const idx = active.findIndex((x) => x.id === s?.id);
    const f = studentForm(
      d,
      save,
      teachers,
      s && g && !s.cohort_id
        ? {
            ...s,
            cohort_id: g.id,
            instructor_id: g.instructor_id || s.instructor_id,
          }
        : s,
      (id) => showFolio({ ids: [id] }),
      g,
      source,
      flags.scanner !== false,
    );
    const contract = (id: string) =>
      d.printed.find(
        (x) =>
          x.student_id === id &&
          d.series.some((y) => y.id === x.series_id && y.kind === "contract"),
      );
    const current = s && contract(s.id);
    const move = (fn: () => void) => {
      if (
        !document.querySelector(".enroll form[data-dirty]") ||
        confirm("Renunți la modificările nesalvate?")
      )
        fn();
    };
    const prev = f.onField;
    f.onField = (form, key, value) => {
      if (key) {
        form.dataset.dirty = "1";
        prev?.(form, key, value);
      }
    };
    f.toolbar = (
      <div className="pupilbar ops">
        <button type="button" onClick={() => move(() => pupil())}>
          Adaugă elev
        </button>
        {s && (
          <button
            type="button"
            onClick={() =>
              move(() => {
                if (!d.identities.find((x) => x.student_id === s.id)?.cnp)
                  return alert(
                    "Completează și salvează CNP-ul înainte de a adăuga categoria.",
                  );
                pupil(undefined, undefined, s);
              })
            }
          >
            Adaugă categorie
          </button>
        )}
        {admin && s && (
          <button type="button" onClick={() => move(() => toggleArchived(s))}>
            Șterge elev
          </button>
        )}
        <input
          type="search"
          placeholder="Căutare elev…"
          list="pupils"
          onChange={(e) => {
            const target = active.find(
              (x) => full(x) + " · " + x.registration === e.target.value,
            );
            if (target) move(() => pupil(target));
          }}
        />
        <datalist id="pupils">
          {active.map((x) => (
            <option key={x.id} value={full(x) + " · " + x.registration} />
          ))}
        </datalist>
        {["Primul", "Anterior", "Următor", "Ultimul"].map((t, i) => {
          const j = [0, idx - 1, idx + 1, active.length - 1][i];
          return (
            <button
              key={i}
              type="button"
              disabled={!active[j] || idx === j}
              onClick={() => move(() => pupil(active[j]))}
            >
              {t}
            </button>
          );
        })}
        <b>{idx < 0 ? "Elev nou" : idx + 1 + " din " + active.length}</b>
        <button type="button" onClick={() => move(() => open(undefined))}>
          Ieșire
        </button>
        <select
          aria-label="Formulare fără date"
          value=""
          onChange={(e) =>
            showFolio({
              ids: [s?.id || ""],
              type: +e.target.value,
              blank: true,
            })
          }
        >
          <option disabled value="">
            Formulare fără date
          </option>
          {titles.map((t, i) => (
            <option value={i} key={i}>
              {t}
            </option>
          ))}
        </select>
        <select
          aria-label="Date pentru formulare"
          value=""
          onChange={(e) =>
            document
              .querySelector<HTMLElement>(
                '.enroll [name="' + e.target.value + '"]',
              )
              ?.focus()
          }
        >
          <option disabled value="">
            Date pentru formulare
          </option>
          {Object.entries(f.sections || {}).map(([k, t]) => (
            <option key={k} value={k}>
              {String(t)}
            </option>
          ))}
        </select>
        <select
          aria-label="Formulare complete"
          value=""
          onChange={(e) => {
            const n = +e.target.value;
            f.afterSave = () =>
              showFolio({ ids: [f.initial!.studentKey], type: n });
            e.currentTarget.form?.requestSubmit(
              document.getElementById("savePrint") as HTMLButtonElement,
            );
          }}
        >
          <option disabled value="">
            Formulare complete • salvează
          </option>
          {titles.map((t, i) => (
            <option value={i} key={i}>
              {t}
            </option>
          ))}
        </select>
        <span>Contract {current?.number || "• număr automat la emitere"}</span>
        <select
          aria-label="Contracte anul curent"
          value=""
          onChange={(e) => {
            const x = active.find((x) => x.id === e.target.value);
            if (x) move(() => pupil(x));
          }}
        >
          <option value="" disabled>
            Contracte din anul curent
          </option>
          {active
            .filter(
              (x) =>
                contract(x.id) &&
                (
                  d.identities.find((y) => y.student_id === x.id)?.details
                    ?.contractDate ||
                  contract(x.id)?.created_at ||
                  ""
                ).startsWith(date().slice(0, 4)),
            )
            .map((x) => (
              <option value={x.id} key={x.id}>
                {contract(x.id)?.number} · {full(x)}
              </option>
            ))}
        </select>
      </div>
    );
    if (resume) {
      f.toolbar = null;
      f.button = "Salvează și deschide documentul";
      f.afterSave = undefined;
      const submit = f.submit;
      f.submit = async (v) => {
        await submit(v);
        resume(f.initial!.studentKey);
      };
    }
    open(f);
  }
  async function toggleArchived(s: Row) {
    if (
      !admin ||
      !write ||
      !confirm(
        (s.archived
          ? "Restaurezi elevul "
          : "Muți în arhivă, păstrând documentele și istoricul pentru ") +
          full(s) +
          "?",
      )
    )
      return;
    try {
      await save({
        table: "students",
        edit: true,
        row: {
          id: s.id,
          revision: s.revision,
          archived: !s.archived,
          ...(s.archived ? { cohort_id: null } : {}),
        },
      });
      open(undefined);
    } catch (e: any) {
      notice(e.message);
    }
  }
  const addStudent = () => pupil();

  const nav = (n: number) => {
    const Icon = icons[n];
    return (
      <button key={n} className={p === n ? "chosen" : ""} onClick={() => go(n)}>
        <Icon />
        {sections[n]}
      </button>
    );
  };
  const weekdays = Array.from(
    { length: 7 },
    (_, i) => offset - ((new Date(day + "T12:00").getDay() + 6) % 7) + i,
  );
  const loads = weekdays.map(
    (n) =>
      d.lessons.filter(
        (l) =>
          dayOf(l.starts_at) === date(n) &&
          !cancelled(l) &&
          (!instructor || l.instructor_id === instructor),
      ).length,
  );
  const agendaBox = (
    <section className="agenda">
      <header>
        <div>
          <h2>
            {p === 0 ? "Programul zilei" : "Ședințe practice"}{" "}
            <span className="quantity">{agenda.length}</span>
          </h2>
          <small>
            {roman(day, { day: "numeric", month: "long", year: "numeric" })}
          </small>
        </div>
        {p === 0 ? (
          <button className="link" onClick={() => go(2)}>
            Vezi calendarul <ArrowUpRight />
          </button>
        ) : (
          <button onClick={() => move(0)}>Astăzi</button>
        )}
      </header>
      {p === 2 && (
        <div className="filters">
          <input
            aria-label="Data ședințelor"
            type="date"
            value={day}
            onChange={(e) => {
              if (e.target.value)
                move(
                  Math.round(
                    (Date.parse(e.target.value) - Date.parse(date())) /
                      86400000,
                  ),
                );
            }}
          />
          {staff && (
            <select
              aria-label="Filtrează instructor"
              value={instructor}
              onChange={(e) => filterTeacher(e.target.value)}
            >
              <option value="">Toți instructorii</option>
              {Object.entries(teachers).map(([id, name]) => (
                <option key={id} value={id}>
                  {String(name)}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Stare ședință"
            value={state}
            onChange={(e) => filterState(e.target.value)}
          >
            <option value="">Toate stările</option>
            {Object.entries(labels).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="week">
        <button aria-label="Înapoi" onClick={() => move(offset - 7)}>
          <ChevronLeft />
        </button>
        {Array.from(
          { length: 7 },
          (_, i) => offset - ((new Date(day + "T12:00").getDay() + 6) % 7) + i,
        ).map((n) => (
          <button
            key={n}
            title={date(n) + " · " + loads[weekdays.indexOf(n)] + " ședințe"}
            aria-pressed={n === offset}
            className={n === offset ? "today" : ""}
            onClick={() => move(n)}
          >
            <small>{roman(date(n), { weekday: "short" }).slice(0, 3)}</small>
            <b>{date(n).slice(-2)}</b>
            <i
              className="load"
              style={{
                width:
                  (loads[weekdays.indexOf(n)] * 62) / Math.max(1, ...loads) +
                  "%",
              }}
            />
          </button>
        ))}
        <button aria-label="Înainte" onClick={() => move(offset + 7)}>
          <ChevronRight />
        </button>
      </div>
      {!agenda.length && (
        <div className="calm">
          <CalendarDays />
          <p>
            {state || instructor
              ? "Nicio ședință pentru filtrele selectate."
              : "Nu sunt ședințe în această zi."}
          </p>
          {(state || instructor) && (
            <button
              className="link"
              onClick={() => {
                filterTeacher("");
                filterState("");
              }}
            >
              Resetează filtrele
            </button>
          )}
        </div>
      )}
      {agenda.map((l, i) => (
        <button
          className="lesson"
          key={l.id}
          onClick={() =>
            write && ["planned", "active"].includes(l.status)
              ? open(drive(d, l, save))
              : open({
                  title: students[l.student_id] || "Detalii ședință",
                  fields: {},
                  button: "Închide",
                  submit: () => {},
                  extra: (
                    <>
                      <b>
                        {labels[l.status]} · {clock(l.starts_at)} –{" "}
                        {clock(l.ends_at)}
                      </b>
                      <p>
                        {teachers[l.instructor_id]} · {cars[l.vehicle_id]}
                      </p>
                      <p>{l.maneuvers?.join(" · ")}</p>
                      <p>{l.notes || l.reason || "Fără observații"}</p>
                    </>
                  ),
                })
          }
        >
          <div>
            <strong>{clock(l.starts_at)}</strong>
            <small>{clock(l.ends_at)}</small>
          </div>
          <i className={"avatar a" + (i % 4)}>
            {initials(students[l.student_id] || "—")}
          </i>
          <div className="grow">
            <strong>{students[l.student_id]}</strong>
            <small>
              {teachers[l.instructor_id] || "Conducere"} ·{" "}
              {cars[l.vehicle_id] || "Practică"}
            </small>
          </div>
          <span className={"badge " + l.status}>{labels[l.status]}</span>
          <ChevronRight />
        </button>
      ))}
    </section>
  );
  const warning = (
    <section>
      <header>
        <h2>Expirări apropiate</h2>
        <span className="badge warn">{alerts.length}</span>
      </header>
      {alerts.map(([type, name, due], i) => {
        const days = Math.round(
          (Date.parse(due) - Date.parse(date())) / 86400000,
        );
        return (
          <div className="line" key={i}>
            <i className={"avatar " + (days <= 3 ? "a3" : "a2")}>
              <TriangleAlert />
            </i>
            <div className="grow">
              <strong>{type}</strong>
              <small>{name}</small>
            </div>
            <span className={"badge " + (days <= 3 ? "late_cancel" : "warn")}>
              {days < 0 ? "Expirat" : days + " zile"}
            </span>
          </div>
        );
      })}
      {!alerts.length && <p>Nicio expirare în următoarele 30 de zile.</p>}
    </section>
  );
  const cards: any[] = [
    [Users, "Elevi înscriși", total, 1],
    [
      CalendarDays,
      "Ședințe azi",
      d.lessons.filter((x) => dayOf(x.starts_at) === date() && !cancelled(x))
        .length,
      2,
    ],
    [CarFront, "Vehicule active", d.vehicles.filter((x) => x.slot).length, 4],
    [Wallet, "Încasări totale", money(income), 5],
  ];
  function table(head: string[], rows: any[][]) {
    return <Grid head={head} rows={rows} key={head.join("|")} />;
  }
  const minutes = new Map<string, number>();
  for (const l of d.lessons)
    if (l.status === "done") {
      const elapsed =
        Date.parse(l.actual_end || l.ends_at) -
        Date.parse(l.actual_start || l.starts_at);
      if (elapsed > 0)
        minutes.set(
          l.student_id,
          (minutes.get(l.student_id) || 0) + Math.round(elapsed / 60000),
        );
    }
  function progress(s: Row) {
    const value = minutes.get(s.id) || 0;
    return (
      <div className="progress">
        <b>{(value / 60).toLocaleString("ro", { maximumFractionDigits: 1 })}</b>{" "}
        / {s.target_minutes ? s.target_minutes / 60 : "—"} h
        {s.target_minutes > 0 && (
          <progress
            value={value}
            max={s.target_minutes}
            aria-label={"Ore efectuate de " + full(s)}
          />
        )}
      </div>
    );
  }
  const visible = active.filter(
    (s) =>
      clean(full(s) + " " + s.registration + " " + (s.phone || "")).includes(
        clean(q),
      ) &&
      (!folder || complete(d, s.id) === (folder === "ready")) &&
      (!filter || s.status === filter),
  );
  const alertsPage = () =>
    open({
      title: "Notificări",
      fields: {},
      extra: warning,
      button: "Închide",
      submit: () => {},
    });
  return (
    <>
      <div
        className={compact ? "app compact" : "app"}
        data-phase={daylight}
        style={role !== "owner" ? palette(school.brand_color) : undefined}
      >
        {drawer && <div className="backdrop" onClick={() => toggle(false)} />}
        <aside className={drawer ? "show" : ""}>
          {logo}
          <div className="school">
            {role !== "owner" && school.logo_path ? (
              <img src={school.logo_path} alt="" width="34" height="34" />
            ) : (
              <Building2 />
            )}
            <div>
              <strong>
                {role === "owner" ? "Platformă SaaS" : school.name}
              </strong>
              <small>{db ? "Cont conectat" : "Mod demonstrativ"}</small>
            </div>
          </div>
          {choices.length > 1 && (
            <button disabled={!online} onClick={switchSchool}>
              <Building2 />
              Schimbă școala
            </button>
          )}
          <small>MENIU PRINCIPAL</small>
          {access[role]
            .filter((n: number) => n < 6 || n === 9 || n === 10 || n === 11)
            .map(nav)}
          {admin && (
            <>
              <small>ADMINISTRARE</small>
              {[6, 8, 7].map(nav)}
            </>
          )}
          <div className="fill" />
          <button onClick={() => sync().catch((e) => notice(e.message))}>
            <CloudCheck />
            {pending
              ? pending + " în așteptare"
              : online
                ? "Conectat"
                : "Offline"}
          </button>
          <div className="profile">
            <i className="avatar">{initials(user.name)}</i>
            <div className="grow">
              <strong>{user.name}</strong>
              <small>
                {
                  (
                    {
                      admin: "Administrator",
                      office: "Secretariat",
                      student: "Elev",
                      instructor: "Instructor",
                      owner: "Super Admin",
                    } as Row
                  )[role]
                }
              </small>
            </div>
            {db && (
              <button onClick={logout}>
                <LogOut />
              </button>
            )}
          </div>
        </aside>
        <main>
          <div className="top">
            <button
              className="compactToggle"
              aria-label="Restrânge sau extinde bara laterală"
              aria-expanded={!compact}
              onClick={() => collapse(!compact)}
            >
              <Menu />
            </button>
            <button
              aria-label="Deschide meniul"
              className="mobile"
              onClick={() => toggle(true)}
            >
              <Menu />
            </button>
            <Hub
              key={user.id + ":" + user.school}
              d={d}
              s={user.school || ""}
              admin={admin}
              flags={flags}
              alerts={alerts}
              incomplete={
                staff
                  ? active
                      .filter((x) => !complete(d, x.id))
                      .map((x) => students[x.id])
                  : []
              }
              sections={sections}
              page={p}
              error={error || ""}
              reload={() => sync()}
            />
            <strong className="breadcrumb">{sections[p]}</strong>
            <button
              className="quick"
              onClick={() => find(true)}
              aria-label="Căutare rapidă"
            >
              <Search />
              <span>Caută în aplicație</span>
              <kbd>Ctrl K</kbd>
            </button>
            <div className="fill" />
            {(!online || pending > 0) && (
              <span className="badge warn">
                {online ? pending + " în așteptare" : "Offline"}
              </span>
            )}
            <Updates
              blocked={
                !!(
                  form ||
                  editing !== undefined ||
                  folio ||
                  print ||
                  archive ||
                  busy
                )
              }
              pending={pending}
              refresh={() => sync()}
            />
            <a
              style={{ color: "inherit", fontWeight: 650 }}
              target="_blank"
              rel="noopener"
              href="/ghid"
              aria-label="Ghid de utilizare"
            >
              Ghid
            </a>
            <button
              title="Temă"
              onClick={() => {
                const next =
                  getComputedStyle(document.documentElement).colorScheme ===
                  "dark"
                    ? "light"
                    : "dark";
                theme(next);
                localStorage.setItem("auto-theme", next);
              }}
            >
              {mode === "dark" ? <Sun /> : <Moon />}
            </button>
            <button
              aria-label="Notificări"
              className="bell"
              onClick={alertsPage}
            >
              <Bell />
              {!!alerts.length && <i />}
            </button>
            <i className="avatar">{initials(user.name)}</i>
          </div>
          <div key={p} className={p === 0 ? "content" : "content workspace"}>
            {role !== "owner" &&
              d.licenses[0]?.expires_at?.slice(0, 10) <= date(30) && (
                <p role="alert">
                  Licența{" "}
                  {Date.parse(d.licenses[0].expires_at) <= Date.now()
                    ? "a expirat"
                    : "expiră"}{" "}
                  la{" "}
                  {new Date(d.licenses[0].expires_at).toLocaleDateString(
                    "ro-RO",
                  )}
                  . Contactează administratorul pentru reînnoire.
                </p>
              )}
            {conflicts.map((c) => (
              <details key={c.at} className="syncReview">
                <summary>
                  Modificări locale nesincronizate · {c.batches.length} loturi ·
                  Verifică
                </summary>
                <p>
                  Un conflict a oprit sincronizarea. Vezi datele de pe server.
                  Verifică modificările de mai jos și reintrodu manual ce
                  lipsește.
                </p>
                {c.batches.flat().map((op: Op, i: number) => {
                  const current = d[op.table]?.find((r: Row) =>
                    op.row.id
                      ? r.id === op.row.id
                      : op.row.user_id
                        ? r.user_id === op.row.user_id
                        : r.school_id === user.school,
                  );
                  return (
                    <details key={i}>
                      <summary>
                        {op.edit ? "Modificare" : "Adăugare"} · {op.table} ·{" "}
                        {current?.plate ||
                          current?.name ||
                          op.row.id?.slice(-6)}
                      </summary>
                      {(!current && op.edit) || role !== "admin" ? (
                        <p>Verifică accesul cu administratorul școlii.</p>
                      ) : (
                        Object.entries(op.row)
                          .filter(
                            ([k, v]) =>
                              ![
                                "school_id",
                                "id",
                                "revision",
                                "photo",
                              ].includes(k) &&
                              JSON.stringify(v) !==
                                JSON.stringify(current?.[k]),
                          )
                          .map(([k, v]) => (
                            <p key={k}>
                              <b>{k}</b> · Local {JSON.stringify(v)} · Server{" "}
                              {JSON.stringify(current?.[k]) || "—"}
                            </p>
                          ))
                      )}
                    </details>
                  );
                })}
                <button
                  disabled={!online}
                  onClick={() => {
                    if (
                      confirm(
                        "Ai verificat toate loturile? Ștergi doar copia locală a acestor modificări nesincronizate.",
                      )
                    )
                      resolveConflict(c.at).catch((e) => notice(e.message));
                  }}
                >
                  Am verificat · elimină copia locală
                </button>
              </details>
            ))}
            {(locked || error || pending > 0) && (
              <p role="alert">
                {locked ? "Licență în mod citire. " : ""}
                {error}{" "}
                {pending > 0 && (
                  <button
                    onClick={() =>
                      sync()
                        .then(() => notice(""))
                        .catch((e) => notice(e.message))
                    }
                  >
                    Reîncearcă sincronizarea ({pending})
                  </button>
                )}
              </p>
            )}
            <header className={p === 0 ? "heading scenic" : "heading"}>
              <div>
                <h1>
                  {p === 0
                    ? "Bună, " + user.name.split(" ")[0] + "!"
                    : sections[p]}
                </h1>
                <p>
                  {roman(p === 2 ? day : date(), {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </p>
              </div>
              <div className="actions">
                {write && staff && p === 0 && (
                  <button className="secondary" onClick={addStudent}>
                    <Users />
                    Elev nou
                  </button>
                )}
                {write &&
                  [0, 2].includes(p) &&
                  action("Ședință nouă", schedule)}
                {write && staff && p === 1 && action("Elev nou", addStudent)}
                {p === 9 &&
                  action("Școală nouă", () =>
                    open(accountForm(undefined, () => sync())),
                  )}
              </div>
            </header>
            {p === 0 && (
              <Board
                key={user.key}
                storage={"layout-v1:" + user.school + ":" + user.id}
              >
                <div className="cards">
                  {cards
                    .filter((c) => access[role].includes(c[3]))
                    .map(([Icon, label, value, n], i) => (
                      <button
                        key={n}
                        onClick={() => {
                          if (n === 2) move(0);
                          go(n);
                        }}
                      >
                        <i className={"avatar a" + i}>
                          <Icon />
                        </i>
                        <div>
                          <small>{label}</small>
                          <b>{value}</b>
                        </div>
                        <ArrowUpRight />
                      </button>
                    ))}
                </div>
                <div className="apexHero">
                  <img
                    alt=""
                    src={vehicleImage(
                      d.vehicles.find((v) => v.id === nextLesson?.vehicle_id),
                      d.vehicles,
                      "/apex/" + (vehicles[focusClass] ?? 0) + ".webp",
                    )}
                  />
                  <div>
                    <span>
                      {nextLesson
                        ? nextLesson.status === "active"
                          ? "Ședință în curs"
                          : "Următoarea ședință"
                        : "Calendarul tău"}
                    </span>
                    <strong>
                      {nextLesson
                        ? clock(nextLesson.starts_at)
                        : "Program liber"}
                    </strong>
                    {nextLesson && (
                      <b>
                        {students[nextLesson.student_id]} ·{" "}
                        {dayOf(nextLesson.starts_at) === date()
                          ? "Astăzi"
                          : roman(dayOf(nextLesson.starts_at), {
                              day: "numeric",
                              month: "long",
                            })}
                      </b>
                    )}
                    <p>
                      {nextLesson
                        ? "Categoria " +
                          focusClass +
                          "  ·  " +
                          (cars[nextLesson.vehicle_id] || "Practică")
                        : "Nu ai ședințe programate."}
                    </p>
                    <button
                      className="primary"
                      onClick={() => {
                        if (nextLesson && write)
                          open(drive(d, nextLesson, save));
                        else {
                          move(0);
                          go(2);
                        }
                      }}
                    >
                      {nextLesson && write
                        ? "Deschide ședința"
                        : "Vezi calendarul"}
                      <ChevronRight />
                    </button>
                  </div>
                </div>
                <div className="columns">
                  {agendaBox}
                  <div>
                    {staff && (
                      <section>
                        <header>
                          <h2>Starea dosarelor</h2>
                          <button
                            className="link"
                            aria-label="Deschide dosarele"
                            onClick={() => go(3)}
                          >
                            <ArrowUpRight />
                          </button>
                        </header>
                        <div className="ringbox">
                          <div
                            className="ring"
                            style={{
                              background:
                                "conic-gradient(#f66324 " +
                                (100 * ready) / (total || 1) +
                                "%, #ffcc92 0)",
                            }}
                          >
                            <div>
                              <b>{total}</b>
                              <small>Dosare</small>
                            </div>
                          </div>
                          <div className="grow">
                            {["Complete", "Incomplete"].map((k, i) => (
                              <button
                                className="legend"
                                key={k}
                                onClick={() => {
                                  go(3);
                                  filterFolder(i ? "missing" : "ready");
                                }}
                              >
                                <i />
                                {k}
                                <b>{i ? total - ready : ready}</b>
                              </button>
                            ))}
                          </div>
                        </div>
                      </section>
                    )}
                    {warning}
                  </div>
                </div>
              </Board>
            )}
            {p === 11 && staff && (
              <Library
                add={
                  write
                    ? (done) => pupil(undefined, undefined, undefined, done)
                    : undefined
                }
                key={user.key}
                d={d}
                show={showFolio}
                edit={(id, n) => {
                  setPrint(undefined);
                  setPaperIndex(n);
                  editDoc(id);
                }}
                scanner={
                  admin &&
                  write &&
                  flags.scanner !== false && (
                    <ScanLibrary
                      voice={flags.voice !== false}
                      d={d}
                      save={save}
                    />
                  )
                }
              />
            )}
            {p === 10 && staff && (
              <Groups
                d={d}
                teachers={teachers}
                open={open}
                save={save}
                write={write}
                enroll={(g, s) => pupil(s, g)}
                print={(ids, group) => showFolio({ ids, group })}
              />
            )}
            {staff && [1, 3].includes(p) && (
              <Inspector
                d={d}
                edit={write ? pupil : undefined}
                minutes={minutes}
              />
            )}
            {p === 1 && admin && (
              <>
                <button onClick={() => showArchive(!archive)}>
                  Arhivă elevi ({d.students.length - active.length})
                </button>
                {archive && (
                  <section>
                    {d.students
                      .filter((s) => s.archived)
                      .map((s) => (
                        <div key={s.id}>
                          {full(s)}{" "}
                          <button
                            disabled={!write}
                            onClick={() => toggleArchived(s)}
                          >
                            Restaurează fără grupă
                          </button>
                        </div>
                      ))}
                  </section>
                )}
              </>
            )}
            {p === 2 && agendaBox}
            {[1, 3].includes(p) && (
              <section className="roster">
                <header>
                  <input
                    placeholder="Nume, telefon sau număr…"
                    value={q}
                    onChange={(e) => search(e.target.value)}
                  />
                  {p === 3 && (
                    <select
                      aria-label="Stare dosar"
                      value={folder}
                      onChange={(e) => filterFolder(e.target.value)}
                    >
                      <option value="">Toate dosarele</option>
                      <option value="ready">Complete</option>
                      <option value="missing">Incomplete</option>
                    </select>
                  )}
                  <select
                    value={filter}
                    onChange={(e) => stage(e.target.value)}
                  >
                    <option value="">Toate etapele</option>
                    {stages.map((k, i) => (
                      <option value={k} key={k}>
                        {names[i]}
                      </option>
                    ))}
                  </select>
                  {staff &&
                    selected.length > 0 &&
                    action(
                      "Tipărește (" + selected.length + ")",
                      () => issue(selected),
                      Printer,
                    )}
                </header>
                {staff && (
                  <div className="ops documentTools">
                    <button onClick={() => go(11)}>
                      <Files />
                      Toate documentele
                    </button>
                    {admin && write && flags.scanner !== false && (
                      <ScanLibrary
                        voice={flags.voice !== false}
                        d={d}
                        save={save}
                      />
                    )}
                    <button
                      onClick={() => showFolio({ ids: [""], blank: true })}
                    >
                      Formulare fără date
                    </button>
                    {selected.length > 0 && (
                      <button
                        disabled={!selected.length}
                        onClick={() => showFolio({ ids: selected, type: 4 })}
                      >
                        Dosare complete • {selected.length}
                      </button>
                    )}
                  </div>
                )}
                <div className="resultcount">
                  {visible.length === 1 ? "1 elev" : visible.length + " elevi"}
                  {staff && visible.length > 0 && (
                    <button
                      className="link"
                      onClick={() =>
                        select(
                          visible.every((s) => selected.includes(s.id))
                            ? []
                            : visible.map((s) => s.id),
                        )
                      }
                    >
                      {visible.every((s) => selected.includes(s.id))
                        ? "Deselectează"
                        : "Selectează lista"}
                    </button>
                  )}
                </div>
                {table(
                  ["Elev", "Categorie", "Etapă", "Ore", "Dosar", "Acțiuni"],
                  visible.map((s) => [
                    <div className="person">
                      <label>
                        {staff && (
                          <input
                            type="checkbox"
                            checked={selected.includes(s.id)}
                            onChange={(e) =>
                              select(
                                e.target.checked
                                  ? [...selected, s.id]
                                  : selected.filter((x) => x !== s.id),
                              )
                            }
                          />
                        )}
                        <i className="monogram" aria-hidden="true">
                          {initials(full(s))}
                        </i>
                        <span>
                          <b>{full(s)}</b>
                          {staff && s.phone && <small>{s.phone}</small>}
                        </span>
                      </label>{" "}
                      {(staff || role === "instructor") && (
                        <button className="link" onClick={() => editDoc(s.id)}>
                          <FileText />
                          {staff ? "Documente" : "Caiet"}
                        </button>
                      )}
                    </div>,
                    <b className="class-tag">{s.category}</b>,
                    <span className="stepName">
                      {names[stages.indexOf(s.status)]}
                    </span>,
                    progress(s),
                    role === "instructor"
                      ? "—"
                      : (() => {
                          const absent = Object.keys(docs).filter(
                            (k) =>
                              !d.documents.some(
                                (x) =>
                                  x.student_id === s.id &&
                                  x.kind === k &&
                                  x.verified &&
                                  (!x.expires_on || x.expires_on >= date()),
                              ),
                          );
                          return (
                            <div>
                              <span
                                className={
                                  "badge " + (absent.length ? "warn" : "done")
                                }
                              >
                                {absent.length ? "Incomplet" : "Complet"} ·{" "}
                                {Object.keys(docs).length - absent.length}/
                                {Object.keys(docs).length}
                              </span>
                              {p === 3 && absent.length > 0 && (
                                <details className="missingDocs">
                                  <summary>De completat</summary>
                                  {absent.map((k) => (
                                    <small key={k}>{docs[k]}</small>
                                  ))}
                                </details>
                              )}
                            </div>
                          );
                        })(),
                    <div className="actions pupilActions">
                      {staff && write && (
                        <button onClick={() => pupil(s)}>Editează</button>
                      )}
                      {staff && (
                        <button
                          title="Contract, fișă de școlarizare, cerere și caiet"
                          onClick={() => showFolio({ ids: [s.id], type: 4 })}
                        >
                          Dosar complet
                        </button>
                      )}
                      {staff && (
                        <button
                          aria-label={"Tipărește pentru " + full(s)}
                          onClick={() => showFolio({ ids: [s.id] })}
                        >
                          <Printer />
                        </button>
                      )}
                      {staff && write && (
                        <button
                          onClick={() =>
                            open({
                              title: "Examen",
                              fields: {
                                kind: ["Probă", options(["sala", "traseu"])],
                                starts_at: ["Data", "datetime-local"],
                              },
                              submit: (v) =>
                                save({
                                  table: "exams",
                                  row: { ...v, id: uid(), student_id: s.id },
                                }),
                            })
                          }
                        >
                          Examen
                        </button>
                      )}
                    </div>,
                  ]),
                )}
                {p === 3 &&
                  table(
                    ["Elev", "Act", "Validat", "Expiră"],
                    d.documents
                      .filter((x) => visible.some((s) => s.id === x.student_id))
                      .map((x) => [
                        students[x.student_id],
                        docs[x.kind],
                        x.verified ? "Da" : "Nu",
                        x.expires_on,
                      ]),
                  )}
                <h3>Examene</h3>
                {table(
                  ["Elev", "Data", "Probă"],
                  d.exams
                    .filter((x) => visible.some((s) => s.id === x.student_id))
                    .map((x) => [
                      students[x.student_id],
                      new Date(x.starts_at).toLocaleString("ro"),
                      x.kind,
                    ]),
                )}
              </section>
            )}
            {p === 4 && (
              <>
                <section className="fleet">
                  <header>
                    <h2>Vehicule</h2>
                    <input
                      placeholder="Număr sau serie șasiu"
                      value={q}
                      onChange={(e) => search(e.target.value)}
                    />
                    {admin && write && action("Vehicul", () => vehicle())}
                  </header>
                  {table(
                    [
                      "Număr",
                      "Cat.",
                      "Km",
                      "ITP",
                      "RCA",
                      "Rovinietă",
                      "Consum l/100 km",
                      "",
                    ],
                    d.vehicles
                      .filter((v) =>
                        clean(
                          [v.plate, v.vin, v.make, v.model].join(" "),
                        ).includes(clean(q)),
                      )
                      .map((v) => {
                        const fills = d.fuel
                          .filter((x) => x.vehicle_id === v.id)
                          .sort((a, b) => a.km - b.km);
                        const km = fills.length
                          ? fills[fills.length - 1].km - fills[0].km
                          : 0;
                        return [
                          <div className="vehicle">
                            <img
                              src={vehicleImage(
                                v,
                                d.vehicles,
                                "/apex/" +
                                  (vehicles[v.category] ?? 0) +
                                  ".webp",
                              )}
                              alt=""
                            />
                            <b className="plate">{v.plate}</b>
                            {(v.make || v.model) && (
                              <small>
                                {v.make} {v.model}
                              </small>
                            )}
                            <small>
                              {d.assignments
                                .filter((x) => x.vehicle_id === v.id)
                                .map((x) => teachers[x.instructor_id])
                                .filter(Boolean)
                                .join(", ") || "Fără instructor"}
                            </small>
                          </div>,
                          <b className="class-tag">{v.category}</b>,
                          Number(v.km).toLocaleString("ro-RO") + " km",
                          ...[v.itp, v.rca, v.vignette].map((t) =>
                            t ? (
                              <span
                                className={
                                  "badge " +
                                  (t < date()
                                    ? "late_cancel"
                                    : t <= date(30)
                                      ? "warn"
                                      : "done")
                                }
                              >
                                {t < date()
                                  ? "Expirat · "
                                  : t <= date(30)
                                    ? "Expiră · "
                                    : ""}
                                {t.slice(0, 10).split("-").reverse().join(".")}
                              </span>
                            ) : (
                              "—"
                            ),
                          ),
                          km
                            ? (
                                (100 *
                                  fills
                                    .slice(1)
                                    .reduce(
                                      (a, b) => a + Number(b.liters),
                                      0,
                                    )) /
                                km
                              ).toFixed(2)
                            : "—",
                          admin && write && (
                            <button onClick={() => vehicle(v)}>Editează</button>
                          ),
                        ];
                      }),
                  )}
                </section>
                <section>
                  <header>
                    <h2>Alimentări PECO</h2>
                    {write &&
                      action("Alimentare", () =>
                        add("fuel", "Plin de carburant", {
                          vehicle_id: ["Vehicul", cars],
                          instructor_id: ["Instructor", teachers],
                          station: ["Stație"],
                          km: ["Km", "number"],
                          liters: ["Litri", "number"],
                          amount: ["Lei", "number"],
                          filled_at: ["Data", "datetime-local"],
                        }),
                      )}
                  </header>
                  {table(
                    ["Vehicul", "Stație", "Km", "Litri", "Cost"],
                    d.fuel.map((x) => [
                      cars[x.vehicle_id],
                      x.station,
                      x.km,
                      x.liters,
                      money(x.amount),
                    ]),
                  )}
                </section>
                <section>
                  <header>
                    <h2>Foi de parcurs</h2>
                    {write &&
                      action("Traseu", () =>
                        add("trips", "Foaie de parcurs", {
                          vehicle_id: ["Vehicul", cars],
                          instructor_id: ["Instructor", teachers],
                          departed_at: ["Plecare", "datetime-local"],
                          route: ["Traseu"],
                          km_start: ["Km plecare", "number"],
                          km_end: ["Km sosire", "number"],
                        }),
                      )}
                  </header>
                  {table(
                    ["Vehicul", "Data", "Traseu", "Distanță"],
                    d.trips.map((x) => [
                      cars[x.vehicle_id],
                      dayOf(x.departed_at),
                      x.route,
                      x.km_end - x.km_start,
                    ]),
                  )}
                </section>
                {warning}
              </>
            )}
            {p === 5 && (
              <>
                {staff && (
                  <section>
                    <header>
                      <h2>Pachete de școlarizare</h2>
                      {admin &&
                        write &&
                        action("Pachet", () =>
                          add("packages", "Pachet", {
                            name: ["Denumire"],
                            category: ["Categorie", options(available(d))],
                            minutes: ["Minute", "number"],
                            amount: ["Lei", "number"],
                          }),
                        )}
                    </header>
                    {table(
                      ["Pachet", "Categorie", "Minute", "Preț", ""],
                      d.packages.map((x) => [
                        x.name,
                        x.category,
                        x.minutes,
                        money(x.amount),
                        write && (
                          <button
                            className="link"
                            onClick={() =>
                              open({
                                title: x.name,
                                fields: {
                                  student_id: [
                                    "Elev",
                                    Object.fromEntries(
                                      d.students
                                        .filter(
                                          (s) => s.category === x.category,
                                        )
                                        .map((s) => [s.id, full(s)]),
                                    ),
                                  ],
                                  due_on: ["Scadență", "date"],
                                },
                                submit: (v) =>
                                  save({
                                    table: "charges",
                                    row: {
                                      ...v,
                                      package_id: x.id,
                                      id: uid(),
                                      kind: x.name,
                                      amount: x.amount,
                                    },
                                  }),
                              })
                            }
                          >
                            Alocă
                          </button>
                        ),
                      ]),
                    )}
                  </section>
                )}
                <section>
                  <header>
                    <h2>Solduri</h2>
                    {staff &&
                      write &&
                      action("Adaugă rată", () =>
                        add("charges", "Obligație de plată", {
                          student_id: ["Elev", students],
                          kind: [
                            "Tip",
                            options([
                              "Școlarizare",
                              "Rată",
                              "Ore suplimentare",
                            ]),
                          ],
                          amount: ["Lei", "number"],
                          due_on: ["Scadență", "date"],
                        }),
                      )}
                  </header>
                  {table(
                    [
                      "Elev",
                      "Tip",
                      "Scadență",
                      "Total",
                      "Achitat",
                      "Stare",
                      "",
                    ],
                    d.charges.map((c) => {
                      const paid = d.payments
                        .filter((x) => x.charge_id === c.id)
                        .reduce((a, b) => a + Number(b.amount), 0);
                      return [
                        students[c.student_id],
                        c.kind,
                        c.due_on,
                        money(c.amount),
                        money(paid),
                        paid >= c.amount
                          ? "Integral"
                          : paid
                            ? "Parțial"
                            : "Neachitat",
                        staff && write && paid < c.amount && (
                          <button
                            className="link"
                            onClick={() => payment(c, paid)}
                          >
                            Încasează
                          </button>
                        ),
                      ];
                    }),
                  )}
                </section>
                <section>
                  <header>
                    <h2>Încasări • {money(income)}</h2>
                    {staff && action("CSV", csv, Download)}
                  </header>
                  {table(
                    ["Data", "Elev", "Metodă", "Sumă", ""],
                    d.payments.map((x) => [
                      dayOf(x.paid_at),
                      students[x.student_id],
                      x.method,
                      money(x.amount),
                      staff && (
                        <button
                          onClick={() => {
                            setPrint({
                              ids: [x.student_id],
                              types: [papers[5]],
                              payment: x.id,
                            });
                            setTimeout(() => window.print(), 150);
                          }}
                        >
                          <Printer />
                        </button>
                      ),
                    ]),
                  )}
                </section>
              </>
            )}
            {p === 6 && (
              <section>
                <header>
                  <h2>Membri</h2>
                  {write &&
                    action("Membru", () =>
                      open({
                        title: "Membru Supabase Auth",
                        fields: {
                          user_id: ["UUID utilizator"],
                          display_name: ["Nume"],
                          role_name: [
                            "Rol",
                            options([
                              "admin",
                              "office",
                              "instructor",
                              "student",
                            ]),
                          ],
                          slot: ["Slot instructor", "number", true],
                          certificate_until: ["Atestat", "date", true],
                          ...selection(available(d), [], () => {}).fields,
                        },
                        sections: {
                          [available(d)[0]]: "Categorii pentru instructor",
                        },
                        submit: ({ slot, certificate_until, ...v }) => {
                          const codes = available(d).filter((k) => v[k]);
                          for (const k of available(d)) delete v[k];
                          if (v.role_name === "instructor" && !codes.length)
                            throw Error(
                              "Selectează categoriile instructorului.",
                            );
                          return save(
                            { table: "members", row: { ...v, enabled: true } },
                            ...(v.role_name === "instructor"
                              ? [
                                  {
                                    table: "instructors",
                                    row: {
                                      id: v.user_id,
                                      slot,
                                      certificate_until,
                                      categories: codes,
                                    },
                                  },
                                ]
                              : []),
                          );
                        },
                      }),
                    )}
                </header>
                {table(
                  ["Nume", "Rol", "Stare", ""],
                  d.members.map((m) => [
                    m.display_name,
                    <div>
                      {m.role_name}
                      {write &&
                        d.instructors.some((i) => i.id === m.user_id) && (
                          <button
                            className="link"
                            onClick={() =>
                              open(
                                selection(
                                  available(d),
                                  d.instructors.find((i) => i.id === m.user_id)
                                    ?.categories || [],
                                  (categories) =>
                                    save({
                                      table: "instructors",
                                      edit: true,
                                      row: {
                                        id: m.user_id,
                                        revision: d.instructors.find(
                                          (i) => i.id === m.user_id,
                                        )?.revision,
                                        categories,
                                      },
                                    }),
                                ),
                              )
                            }
                          >
                            Categorii
                          </button>
                        )}
                    </div>,
                    m.enabled ? "Activ" : "Inactiv",
                    m.user_id !== user.id && write && (
                      <button
                        onClick={() =>
                          save({
                            table: "members",
                            edit: true,
                            row: { user_id: m.user_id, enabled: !m.enabled },
                          }).catch((e) => notice(e.message))
                        }
                      >
                        {m.enabled ? "Dezactivează" : "Activează"}
                      </button>
                    ),
                  ]),
                )}
                {write &&
                  action("Alocă vehicul", () =>
                    add("assignments", "Alocare", {
                      vehicle_id: ["Vehicul", cars],
                      instructor_id: ["Instructor", teachers],
                    }),
                  )}
                {table(
                  ["Instructor", "Vehicul"],
                  d.assignments.map((x) => [
                    teachers[x.instructor_id],
                    cars[x.vehicle_id],
                  ]),
                )}
              </section>
            )}
            {p === 7 && (
              <section>
                <h2>{school.name}</h2>
                {admin && write && (
                  <form
                    className="schoolColor"
                    onSubmit={(e) => {
                      e.preventDefault();
                      save({
                        table: "schools",
                        edit: true,
                        row: {
                          school_id: user.school,
                          brand_color: String(
                            new FormData(e.currentTarget).get("color"),
                          ),
                        },
                      });
                    }}
                  >
                    <label>
                      Culoarea școlii{" "}
                      <input
                        key={school.brand_color}
                        name="color"
                        type="color"
                        defaultValue={school.brand_color || "#ff7828"}
                      />
                    </label>
                    <button className="secondary">Aplică culoarea</button>
                  </form>
                )}
                {admin && write && (
                  <Logo
                    save={(logo_path) =>
                      save({
                        table: "schools",
                        edit: true,
                        row: { school_id: user.school, logo_path },
                      })
                    }
                  />
                )}
                <p>Categorii · {available(d).join(" · ")}</p>
                {admin &&
                  write &&
                  action("Categorii autorizate", () =>
                    open(
                      selection(
                        Object.keys(vehicles),
                        available(d),
                        (categories) =>
                          save({
                            table: "schools",
                            edit: true,
                            row: {
                              school_id: user.school,
                              paperwork: { ...school.paperwork, categories },
                            },
                          }),
                      ),
                    ),
                  )}
                <p>
                  {school.address} • CUI {school.cui} • ARR {school.arr_number}
                </p>
                <p>Pauză între ședințe {school.buffer_minutes} min</p>
                {write &&
                  action(
                    "Modifică datele",
                    () =>
                      open({
                        title: "Datele școlii",
                        initial: school,
                        fields: {
                          name: ["Denumire"],
                          cui: ["CUI"],
                          address: ["Adresă"],
                          arr_number: ["Autorizație ARR"],
                          buffer_minutes: ["Pauză în minute", "number"],
                          brand_color: ["Culoare școală", "color"],
                          logo_path: [
                            "Siglă (URL sau imagine încărcată)",
                            "url",
                            true,
                          ],
                          stamp_path: ["URL ștampilă", "url", true],
                          contract_text: ["Clauze contract", "text", true],
                        },
                        submit: (v) =>
                          save({
                            table: "schools",
                            edit: true,
                            row: { ...v, school_id: user.school },
                          }),
                      }),
                    Settings,
                  )}
                {write && (
                  <button
                    onClick={() =>
                      open({
                        title: "Date pentru formulare",
                        initial: school.paperwork || {},
                        fields: {
                          director: ["Director", "text", true],
                          secretary: ["Secretar", "text", true],
                          manager: ["Manager activitate", "text", true],
                          position: ["Funcție reprezentant", "text", true],
                          trade: ["Registrul comerțului", "text", true],
                          authority: ["Emitent autorizație", "text", true],
                          arrDate: ["Data autorizației", "date", true],
                          valid: ["Valabilă până la", "date", true],
                          phone: ["Telefon", "tel", true],
                          email: ["E-mail", "email", true],
                        },
                        submit: (v) =>
                          save({
                            table: "schools",
                            edit: true,
                            row: {
                              school_id: user.school,
                              paperwork: { ...school.paperwork, ...v },
                            },
                          }),
                      })
                    }
                  >
                    Date pentru formulare
                  </button>
                )}
                <h3>Licență</h3>
                <p>
                  {d.licenses[0]?.status} •{" "}
                  {d.licenses[0]?.expires_at.slice(0, 10)}
                </p>
                {db &&
                  action(
                    "Verifică cheia",
                    () =>
                      open({
                        title: "Licență",
                        fields: { k: ["Cheie", "password"] },
                        submit: async ({ k }) => {
                          const { data, error } = await db!.rpc(
                            "validate_key",
                            { s: user.school, k },
                          );
                          if (error || !data)
                            throw Error("Cheie invalidă sau expirată");
                          alert("Cheie validă");
                        },
                      }),
                    ShieldCheck,
                  )}
              </section>
            )}
            {p === 8 && (
              <section>
                {table(
                  ["Data", "Entitate", "Operație", "Autor"],
                  d.audit
                    .slice()
                    .reverse()
                    .map((x) => [
                      new Date(x.happened_at).toLocaleString("ro"),
                      x.entity,
                      x.operation,
                      x.actor,
                    ]),
                )}
              </section>
            )}
            {p === 9 && <Owner d={d} sync={() => sync()} open={open} />}
          </div>
        </main>
        {finder && (
          <Finder
            d={d}
            pages={access[role]}
            sections={sections}
            close={() => find(false)}
            choose={(n, query) => {
              go(n);
              search(query);
            }}
          />
        )}
        {!drawer &&
          !finder &&
          !form &&
          editing === undefined &&
          role !== "owner" && (
            <nav className="dock">
              {[0, 1, 2, staff ? 3 : role === "student" ? 5 : 4].map(nav)}
              <button onClick={() => toggle(true)}>
                <Menu />
                Meniu
              </button>
            </nav>
          )}
        {editing !== undefined && (
          <Editor
            initialPaper={paperIndex}
            forms={(type) =>
              showFolio({
                ids: [editing],
                type,
                blank: !editing,
                manual: !editing,
              })
            }
            d={d}
            id={editing}
            save={save}
            staff={staff}
            admin={admin}
            write={write}
            close={() => {
              setPaperIndex(undefined);
              editDoc(undefined);
            }}
            issue={async (n, p) => {
              await issue([editing], n, p);
            }}
          />
        )}
        {(staff || role === "instructor") && flags.assistant !== false && (
          <Copilot
            key={user.key}
            d={d}
            staff={staff}
            write={write}
            voice={flags.voice !== false}
            alerts={alerts}
            run={({ kind, id, day: delta = 0, time }) => {
              const s = active.find((x) => x.id === id);
              if (id && !s) return notice("Elevul nu mai este disponibil.");
              if (kind === "alerts") return alertsPage();
              if (kind === "calendar") {
                go(2);
                move(delta);
                return;
              }
              if (kind === "book" && write) {
                const f = booking(d, date(delta), save);
                f.initial = {
                  ...f.initial,
                  ...(s ? { student_id: s.id } : {}),
                  ...(time ? { start: date(delta) + "T" + time } : {}),
                };
                open(f);
                return;
              }
              if (kind === "fleet") return go(4);
              if (kind === "students") return go(1);
              if (kind === "find" && s) {
                go(1);
                search(full(s));
                return;
              }
              if (!staff) return;
              if (kind === "missing") {
                go(3);
                filterFolder("missing");
                return;
              }
              if (kind === "groups") return go(10);
              if (kind === "docs" && s) return editDoc(s.id);
              if (write && kind === "edit" && s) return pupil(s);
              if (write && kind === "new") pupil();
            }}
          />
        )}
        {form && (
          <Dialog
            key={form.initial?.studentKey || form.title}
            voice={flags.voice !== false}
            form={form}
            close={() => open(undefined)}
          />
        )}
      </div>
      {folio && staff && (
        <Folio
          d={d}
          config={folio && { ...folio, canExport: flags.exports !== false }}
          close={() => showFolio(undefined)}
          edit={
            write && !form
              ? (s) => {
                  showFolio(undefined);
                  pupil(s);
                }
              : undefined
          }
          issue={allocate}
        />
      )}
      {print && (
        <Print
          d={
            print.payment
              ? {
                  ...d,
                  payments: d.payments.filter((x) => x.id === print.payment),
                }
              : d
          }
          {...print}
        />
      )}
    </>
  );
  function vehicle(v?: Row) {
    add(
      "vehicles",
      "Vehicul",
      {
        plate: ["Număr"],
        category: ["Categorie", options(available(d, v?.category))],
        slot: ["Slot", "number", true],
        vin: ["Serie șasiu (VIN)", "text", true],
        make: ["Marcă · verifică sugestia VIN", "text", true],
        model: ["Model · verifică sugestia sau completează", "text", true],
        photo: ["Fotografie model", "vehiclePhoto", true],
        coupling: ["Cuplaj", "text", true],
        trailer: ["Remorcă", "text", true],
        km: ["Km", "number"],
        itp: ["ITP", "date"],
        rca: ["RCA", "date"],
        casco: ["CASCO", "date", true],
        vignette: ["Rovinietă", "date", true],
        tachograph: ["Tahograf", "date", true],
      },
      v,
    );
  }
  function payment(c: Row, paid: number) {
    open({
      title: "Încasare",
      fields: {
        amount: ["Lei", "number"],
        method: ["Metodă", options(["Numerar", "Card", "Transfer"])],
      },
      initial: { amount: c.amount - paid },
      submit: (v) => {
        if (db && (!online || pending))
          throw Error("Sincronizează înainte de încasare.");
        if (v.amount <= 0 || v.amount > c.amount - paid)
          throw Error("Sumă invalidă");
        const id = uid(),
          student_id = c.student_id,
          ops: Op[] = [
            {
              table: "payments",
              row: {
                ...v,
                id,
                student_id,
                charge_id: c.id,
                paid_at: new Date().toISOString(),
              },
            },
          ];
        let series = d.series.find((x) => x.kind === "chitanta"),
          template = d.templates.find((x) => x.kind === "chitanta");
        if ((!series || !template) && !admin)
          throw Error("Administratorul trebuie să configureze prima chitanță");
        if (!series) {
          series = { id: uid(), kind: "chitanta", prefix: "CH" };
          ops.push({ table: "series", row: series });
        }
        if (!template) {
          template = {
            id: uid(),
            kind: "chitanta",
            version: 1,
            html: "<article>Chitanță</article>",
          };
          ops.push({ table: "templates", row: template });
        }
        ops.push({
          table: "printed",
          row: {
            id: uid(),
            student_id,
            payment_id: id,
            template_id: template.id,
            series_id: series.id,
            ...(!db ? { number: d.printed.length + 1 } : {}),
          },
        });
        return save(...ops);
      },
    });
  }
  function csv() {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          "\ufeffData;Elev;Sumă;Metodă\n" +
            d.payments
              .map((x) =>
                [x.paid_at, students[x.student_id], x.amount, x.method]
                  .map(
                    (v) =>
                      '"' +
                      String(v)
                        .replace(/^[\s=+@-]/, "'")
                        .replaceAll('"', '""') +
                      '"',
                  )
                  .join(";"),
              )
              .join("\n"),
        ],
        { type: "text/csv" },
      ),
    );
    a.download = "incasari.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }
}
