import { useEffect, useRef, useState } from "react";
import { Sparkles, Send, X } from "lucide-react";
import { type Data, type Row, date } from "./data";
import { Dictate } from "./Platform";
import { complete, full, missing } from "./students";

type Action = {
  label: string;
  kind: string;
  id?: string;
  day?: number;
  time?: string;
};
type Answer = { q: string; text: string; actions: Action[] };
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9:]+/g, " ")
    .trim();
const samples = [
  "Dosare incomplete",
  "Ce expiră?",
  "Ședințe mâine",
  "Flotă auto",
  "Grupe",
  "Elev nou",
];
export function Copilot({
  d,
  staff,
  write,
  voice,
  alerts,
  run,
}: {
  d: Data;
  staff: boolean;
  write: boolean;
  voice: boolean;
  alerts: any[][];
  run: (a: Action) => void;
}) {
  const [open, show] = useState(false),
    [query, type] = useState(""),
    [history, update] = useState<Answer[]>([]),
    [busy, wait] = useState(false),
    [ai, enable] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const api = (window as any).LanguageModel;
    api
      ?.availability?.()
      .then((v: string) => enable(v === "available"))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [history, open, busy]);
  const pupils = d.students.filter((s) => !s.archived);
  async function ask(input: string) {
    const q = input.trim();
    if (!q || busy) return;
    type("");
    wait(true);
    const answer = (text: string, ...actions: Action[]) => {
      update((h) => [...h.slice(-11), { q, text, actions }]);
      wait(false);
    };
    let t = norm(q);
    const words = t.split(" ");
    const number = t.match(/(?:nr|numar|elevul|elev) (\d+)\b/)?.[1];
    const matches = pupils.filter((s) =>
      number
        ? s.registration === number
        : norm(full(s))
            .split(" ")
            .filter((k) => k.length > 1)
            .every((k) => words.includes(k)),
    );
    const day = /maine/.test(t) ? 1 : 0;
    const time =
      t.match(/(?:ora |la |\b)([01]?\d|2[0-3]):([0-5]\d)\b/) ||
      t.match(/(?:ora |la )([01]?\d|2[0-3])\b/);
    const plan = /programe|rezerva|adauga.*sedin|sedinta noua/.test(t);
    const can = staff && write;
    if (/sterge|elimina|anuleaza|trimite|incaseaza/.test(t))
      return answer(
        "Nu execut această operațiune din chat. Deschide secțiunea relevantă pentru verificare.",
      );
    if (matches.length) {
      const selected = matches.filter(
        (s) =>
          !t.includes("categoria ") ||
          t.includes("categoria " + s.category.toLowerCase()),
      );
      const list = selected.length ? selected : matches;
      if (plan && !write) return answer("Contul are acces doar pentru citire.");
      if (
        plan &&
        /luni|marti|miercuri|joi|vineri|sambata|duminica|poimaine|\d{2} \d{2} \d{4}/.test(
          t,
        )
      )
        return answer(
          "Pentru alte date decât azi sau mâine, alege ziua în calendar.",
          { kind: "calendar", label: "Calendar" },
        );
      const actions: Action[] = list
        .slice(0, 6)
        .map((s) => ({
          label: full(s) + " · " + s.category + " · " + s.registration,
          id: s.id,
          kind: plan
            ? "book"
            : staff && /document|contract|print|tipar|caiet/.test(t)
              ? "docs"
              : can
                ? "edit"
                : "find",
          day,
          time: time
            ? time[1].padStart(2, "0") + ":" + (time[2] || "00")
            : undefined,
        }));
      if (list.length !== 1 || !selected.length)
        return answer("Alege înscrierea corectă.", ...actions);
      const s = list[0];
      if (plan)
        return answer(
          "Deschid programarea pentru " +
            (day ? "mâine" : "azi") +
            (actions[0].time ? " la " + actions[0].time : "") +
            ". Verifică și salvează în formular.",
          ...actions,
        );
      const done = d.lessons
        .filter((x) => x.student_id === s.id && x.status === "done")
        .reduce(
          (n, x) =>
            n +
            Math.max(
              0,
              Math.round(
                (Date.parse(x.actual_end || x.ends_at) -
                  Date.parse(x.actual_start || x.starts_at)) /
                  60000,
              ),
            ),
          0,
        );
      return answer(
        full(s) +
          " · " +
          s.category +
          "\nPractică efectuată " +
          Math.floor(done / 60) +
          " h " +
          (done % 60) +
          " min" +
          (s.target_minutes
            ? " · rămân " + Math.max(0, s.target_minutes - done) + " min"
            : "") +
          (staff
            ? "\n" +
              (missing(d, s)
                ? "De completat – " + missing(d, s)
                : "Dosar complet.")
            : ""),
        ...actions,
      );
    }
    if (
      /(?:pentru |elevul |fisa lui |lui )/.test(t) &&
      !t.includes("pentru maine")
    )
      return answer(
        "Scrie numele și prenumele complet sau „elev nr” urmat de numărul intern.",
      );
    if (plan && write)
      return answer(
        "Pregătesc o ședință. Verifică elevul și ora înainte de salvare.",
        {
          kind: "book",
          label: "Programare nouă",
          day,
          time: time
            ? time[1].padStart(2, "0") + ":" + (time[2] || "00")
            : undefined,
        },
      );
    if (
      ai &&
      !/dosar|expir|sedint|flot|masin|grup|elev|itp|rca|calendar|program|permis|buletin|scan/.test(
        t,
      )
    ) {
      let m;
      try {
        m = await (window as any).LanguageModel.create();
        const intent = (
          await m.prompt(
            "Classify this Romanian question. Return only one token: files, expiry, lessons, fleet, groups, students, other. " +
              q.slice(0, 300),
          )
        )
          .trim()
          .toLowerCase();
        t =
          (
            {
              files: "dosare",
              expiry: "expirari",
              lessons: "sedinte",
              fleet: "flota",
              groups: "grupe",
              students: "elevi",
            } as Row
          )[
            Object.hasOwn(
              {
                files: 1,
                expiry: 1,
                lessons: 1,
                fleet: 1,
                groups: 1,
                students: 1,
              },
              intent,
            )
              ? intent
              : ""
          ] || t;
      } catch {
      } finally {
        m?.destroy();
      }
    }
    if (/expir|itp|rca/.test(t)) {
      const list = alerts.filter(
        ([k]) => !/itp|rca/.test(t) || t.includes(norm(k)),
      );
      return answer(
        list.length +
          " expirări până la " +
          date(30) +
          ", inclusiv cele depășite.\n" +
          list
            .slice(0, 6)
            .map(([k, name, due]) => [k, name, due].join(" · "))
            .join("\n"),
        { label: "Toate notificările", kind: "alerts" },
      );
    }
    if (/calendar|sedint|program|maine|azi/.test(t)) {
      const list = d.lessons
        .filter(
          (l) =>
            !["cancelled", "late_cancel"].includes(l.status) &&
            new Date(l.starts_at).toLocaleDateString("sv-SE", {
              timeZone: "Europe/Bucharest",
            }) === date(day),
        )
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
      return answer(
        (day ? "Mâine" : "Azi") +
          " · " +
          list.length +
          " ședințe\n" +
          list
            .slice(0, 8)
            .map(
              (l) =>
                new Date(l.starts_at).toLocaleTimeString("ro", {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "Europe/Bucharest",
                }) +
                " · " +
                full(pupils.find((s) => s.id === l.student_id) ?? {}),
            )
            .join("\n"),
        { label: "Vezi calendarul", kind: "calendar", day },
      );
    }
    if (staff && /dosar|acte|lipsesc/.test(t)) {
      const list = pupils.filter((s) => !complete(d, s.id));
      return answer(
        list.length +
          " dosare incomplete din " +
          pupils.length +
          ".\n" +
          list
            .slice(0, 5)
            .map((s) => full(s) + " · " + s.category + " – " + missing(d, s))
            .join("\n"),
        { kind: "missing", label: "Vezi dosarele incomplete" },
      );
    }
    if (staff && /grup|catalog/.test(t))
      return answer("Alege grupa, apoi „Documente și tipărire”.", {
        kind: "groups",
        label: "Grupe și serii",
      });
    if (/flot|vehicul|masin/.test(t))
      return answer(d.vehicles.length + " vehicule în flotă.", {
        kind: "fleet",
        label: "Vezi flota",
      });
    if (can && /nou|inscri|scan|permis|buletin|adauga elev/.test(t))
      return answer(
        "Deschid o fișă nouă pentru verificare. Pentru o fișă existentă scrie numele complet.",
        { kind: "new", label: "Elev nou" },
      );
    if (/elev|cursant/.test(t))
      return answer(
        pupils.length +
          " înscrieri active. Pentru o fișă, scrie numele complet.",
        { kind: "students", label: "Vezi elevii" },
      );
    answer(
      "Pot verifica dosare, ședințe și expirări sau pregăti o programare. Scrie, de exemplu, „Programează [nume complet] mâine la 14:30”.",
    );
  }
  return (
    <div className="pilotChat">
      {open && (
        <section aria-label="Asistent AutoPilot">
          <header>
            <b>AutoPilot AI</b>
            <button onClick={() => update([])}>Golește</button>
            <button aria-label="Închide asistentul" onClick={() => show(false)}>
              <X />
            </button>
          </header>
          <small>
            {ai ? "AI pe dispozitiv" : "Asistent local · comenzi în română"} ·
            Tu confirmi salvarea
          </small>
          <div ref={log} className="chatHistory" aria-live="polite">
            {!history.length && (
              <p>
                Cu ce te ajut? Scrie numele complet al unui elev sau alege o
                acțiune.
              </p>
            )}
            {history.map((h, i) => (
              <div key={i}>
                <p className="chatUser">{h.q}</p>
                <p>{h.text}</p>
                {h.actions.map((a, j) => (
                  <button
                    key={j}
                    onClick={() => {
                      show(false);
                      run(a);
                    }}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            ))}
            {busy && <p>Verific…</p>}
          </div>
          <div className="chatChoices">
            {samples
              .filter((_, i) => (staff ? i !== 5 || write : i > 0 && i < 4))
              .map((s) => (
                <button key={s} disabled={busy} onClick={() => ask(s)}>
                  {s}
                </button>
              ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(query);
            }}
          >
            {voice && <Dictate onText={type} />}
            <input
              placeholder="Întreabă AutoPilot…"
              aria-label="Mesaj pentru AutoPilot"
              value={query}
              maxLength={300}
              onChange={(e) => type(e.target.value)}
            />
            <button
              disabled={busy || !query.trim()}
              aria-label="Trimite întrebarea"
            >
              <Send size={18} />
            </button>
          </form>
        </section>
      )}
      {!open && (
        <button
          className="primary"
          aria-label="Deschide AutoPilot AI"
          onClick={() => show(true)}
        >
          <Sparkles size={20} /> AI
        </button>
      )}
    </div>
  );
}
