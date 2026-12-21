import { ArrConnect } from "./ArrConnect";
import { useEffect, useRef, useState } from "react";
import { db } from "./session";
import { Data, Row, date } from "./data";
import { MessagesSquare, Mic, X } from "lucide-react";
const release =
  process.env.NEXT_PUBLIC_ARR_RELEASE === undefined ||
  process.env.NEXT_PUBLIC_ARR_RELEASE === "success";
const options: Record<string, string> = {
  ...(release ? { arr_connect: "ARR Connect · simulator" } : {}),
  assistant: "Asistent local",
  voice: "Dictare vocală",
  scanner: "Scanare modele",
  exports: "Export Word și PDF editabil",
};
export function useModules(s?: string) {
  const [state, set] = useState<Row>({});
  useEffect(() => {
    if (!s || !db) return;
    let alive = true;
    const load = () => {
      db!
        .from("modules")
        .select("*")
        .eq("school_id", s)
        .maybeSingle()
        .then(({ data, error }) => {
          if (alive && !error) set(data || { school_id: s });
        });
    };
    load();
    window.addEventListener("focus", load);
    return () => {
      alive = false;
      window.removeEventListener("focus", load);
    };
  }, [s]);
  return !db || !s
    ? {}
    : state.school_id === s
      ? state
      : { assistant: false, scanner: false, exports: false, voice: false };
}
function listen(set: (s: string) => void, notice: (s: string) => void) {
  const w = window as any,
    API = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!API) return notice("Dictarea nu este disponibilă în acest browser.");
  if (
    !confirm(
      "Browserul poate trimite vocea unui serviciu extern. Evită datele personale. Pornești dictarea?",
    )
  )
    return;
  const r = new API();
  r.lang = "ro-RO";
  r.onresult = (e: any) => {
    set(e.results[0][0].transcript);
    notice("");
  };
  r.onerror = () =>
    notice("Dictarea nu a reușit. Verifică microfonul și permisiunile.");
  r.onend = () => {
    if (!r.failed) notice("");
  };
  r.addEventListener("error", () => (r.failed = true));
  try {
    r.start();
    notice("Ascult…");
  } catch {
    notice("Microfon indisponibil.");
  }
  return r;
}
export function Dictate({ onText }: { onText: (s: string) => void }) {
  const [msg, say] = useState(""),
    rec = useRef<any>(null);
  useEffect(
    () => () => {
      rec.current?.abort();
    },
    [],
  );
  return (
    <>
      <button
        type="button"
        className="secondary"
        onClick={() => {
          rec.current?.abort();
          rec.current = listen(onText, say);
        }}
      >
        <Mic size={16} /> Dictează
      </button>
      {msg && <small role="status">{msg}</small>}
    </>
  );
}
function answers(d: Data, alerts: any[][], incomplete: string[], q: string) {
  const key = q
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (/expir|itp|rca/.test(key))
    return alerts
      .filter((a) => !/itp|rca/.test(key) || key.includes(a[0].toLowerCase()))
      .map((a) => a.join(" · "));
  if (/dosar|incomplet|acte/.test(key)) return incomplete;
  if (/sedint|program|azi|maine/.test(key))
    return d.lessons
      .filter(
        (l) =>
          !["cancelled", "late_cancel"].includes(l.status) &&
          date(key.includes("maine") ? 1 : 0) ===
            new Date(l.starts_at).toLocaleDateString("sv-SE"),
      )
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
      .map((l) => {
        const s = d.students.find((x) => x.id === l.student_id);
        return (
          new Date(l.starts_at).toLocaleTimeString("ro-RO", {
            hour: "2-digit",
            minute: "2-digit",
          }) +
          " · " +
          (s ? s.given_name + " " + s.surname : "Ședință")
        );
      });
  if (/elev|cursant/.test(key))
    return d.students
      .filter(
        (x) =>
          !x.archived &&
          (!key.includes("categ") ||
            key.split(/\W+/).includes(x.category.toLowerCase())),
      )
      .map((x) => x.surname + " " + x.given_name + " · " + x.category);
  return [
    "Întreabă despre elevi, dosare incomplete, expirări ori ședințele de azi sau mâine.",
  ];
}
const stamp = (v: string) => new Date(v).toLocaleString("ro-RO");
export function Hub({
  d,
  s,
  admin,
  flags,
  alerts,
  incomplete,
  sections,
  page,
  error,
  reload,
}: {
  d: Data;
  s: string;
  admin: boolean;
  flags: Row;
  alerts: any[][];
  incomplete: string[];
  sections: string[];
  page: number;
  error: string;
  reload: () => Promise<any>;
}) {
  const owner = page === 9;
  const dialog = useRef<HTMLDialogElement>(null);
  const [tab, go] = useState(""),
    [data, set] = useState<Row>({}),
    [q, ask] = useState(""),
    [msg, say] = useState(""),
    [busy, wait] = useState(false),
    [selected, choose] = useState("");
  const [ai, enableAI] = useState(false);
  useEffect(() => {
    const api = (window as any).LanguageModel;
    if (api?.availability)
      api
        .availability()
        .then((v: string) => enableAI(v === "available"))
        .catch(() => {});
  }, []);
  async function interpret() {
    const choices = [
      "Ședințe azi",
      "Ședințe mâine",
      "Dosare incomplete",
      "Expirări",
      "Elevi",
      "ITP",
      "RCA",
    ];
    let model;
    wait(true);
    try {
      model = await (window as any).LanguageModel.create();
      const answer = await model.prompt(
        "Classify the Romanian question into one intent. Return only the number: 0 lessons today, 1 lessons tomorrow, 2 incomplete files, 3 expirations, 4 students, 5 vehicle inspection, 6 vehicle insurance, 7 unrelated. Question: " +
          q.slice(0, 320),
      );
      if (!/^[0-6]$/.test(answer.trim())) throw Error();
      const choice = choices[Number(answer)];
      ask(choice);
      say(
        "AutoPilot AI a ales „" +
          choice +
          "”. Rezultatele sunt calculate din datele contului.",
      );
    } catch {
      say("Nu am putut interpreta cererea. Alege o comandă de mai jos.");
    } finally {
      model?.destroy();
      wait(false);
    }
  }
  const names = Object.fromEntries(d.schools.map((x) => [x.school_id, x.name]));
  const target = selected || d.schools[0]?.school_id;
  const schoolFlags =
    data.modules?.find((x: Row) => x.school_id === target) || {};
  const tabs = [
    ...(!owner && flags.assistant !== false ? ["Asistent"] : []),
    "Anunțuri",
    ...(admin || owner ? ["Suport"] : []),
    ...(admin ? ["Recuperare", ...(release ? ["ARR Connect"] : [])] : []),
    ...(owner ? ["Funcții", "Erori", "Scadențe"] : []),
  ];
  const current = tabs.includes(tab) ? tab : tabs[0];
  const request = async (r: any) => {
    const a = await r;
    if (a.error) throw a.error;
    return a.data;
  };
  async function load() {
    if (!db) return;
    const pairs = await Promise.all(
      [
        "news",
        ...(owner || admin ? ["support"] : []),
        ...(owner ? ["modules", "incidents"] : []),
      ].map(async (k) => {
        let query = db!.from(k).select("*");
        if (k === "support" && !owner) query = query.eq("school_id", s);
        if (k !== "modules")
          query = query
            .order(k === "incidents" ? "seen" : "posted", { ascending: false })
            .limit(150);
        return [k, await request(query)];
      }),
    );
    const versions = admin ? await request(db.rpc("versions", { s })) : [];
    set({
      ...Object.fromEntries(pairs),
      versions,
      latest: pairs
        .find((x) => x[0] === "news")?.[1]
        ?.find((x: Row) => x.active),
    });
  }
  async function run(fn?: () => Promise<any>) {
    wait(true);
    say("");
    try {
      if (fn) await fn();
      await load();
      if (fn) say("Salvat.");
    } catch (e: any) {
      say(e.message || "Conexiune indisponibilă.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (!db) return;
    let active = true;
    const news = () =>
      db!
        .from("news")
        .select("*")
        .eq("active", true)
        .order("posted", { ascending: false })
        .limit(1)
        .then(({ data }) => {
          if (active && data) set((prev) => ({ ...prev, latest: data[0] }));
        });
    news();
    window.addEventListener("focus", news);
    return () => {
      active = false;
      window.removeEventListener("focus", news);
    };
  }, []);
  useEffect(() => {
    if (!db || !s || owner) return;
    const seen = new Set<string>();
    const report = (f: string) => {
      if (seen.has(f) || !navigator.onLine) return;
      seen.add(f);
      void db!.rpc("incident", { s, p: page, f }).then(
        () => {},
        () => {},
      );
    };
    const handle = (e: ErrorEvent) =>
      report(
        ["TypeError", "RangeError", "NetworkError"].includes(e.error?.name)
          ? e.error.name
          : "Error",
      );
    const reject = () => report("Promise");
    if (error) report("Sync");
    window.addEventListener("error", handle);
    window.addEventListener("unhandledrejection", reject);
    return () => {
      window.removeEventListener("error", handle);
      window.removeEventListener("unhandledrejection", reject);
    };
  }, [s, page, error]);
  const latest = data.latest?.id;
  const [read, mark] = useState("");
  useEffect(() => {
    mark(localStorage.getItem("news:" + s) || "");
  }, [s]);
  const results = answers(d, alerts, incomplete, q);
  return (
    <>
      <button
        className="hubOpen"
        title="Asistent, anunțuri și suport"
        onClick={() => {
          go(latest && latest !== read ? "Anunțuri" : tabs[0]);
          dialog.current?.showModal();
          void run();
        }}
      >
        <MessagesSquare size={18} />
        {latest && latest !== read ? "Anunț nou" : "Centru"}
      </button>
      <dialog
        ref={dialog}
        className="hub"
        onClose={() => {
          if (current === "Anunțuri" && data.news?.[0]?.id) {
            localStorage.setItem("news:" + s, data.news[0].id);
            mark(data.news[0].id);
          }
        }}
      >
        <header>
          <h2>Centru AutoPilot</h2>
          <button
            aria-label="Închide centrul"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </header>
        <nav>
          {tabs.map((t) => (
            <button
              key={t}
              aria-pressed={t === current}
              onClick={() => {
                go(t);
                say("");
              }}
            >
              {t}
            </button>
          ))}
        </nav>
        {msg && <p role="status">{msg}</p>}
        {admin && release && (
          <ArrConnect school={s} visible={current === "ARR Connect"} />
        )}
        <fieldset disabled={busy}>
          {current === "Asistent" && (
            <>
              <h3>AutoPilot AI</h3>
              <small>
                {ai
                  ? "Interpretare AI pe dispozitiv. Doar întrebarea ajunge la modelul local."
                  : "Mod local cu comenzi predefinite. Modelul AI al browserului nu este disponibil."}
              </small>
              <div className="ops">
                {[
                  "Ședințe azi",
                  "Ședințe mâine",
                  "Dosare incomplete",
                  "Expirări",
                ].map((t) => (
                  <button key={t} onClick={() => ask(t)}>
                    {t}
                  </button>
                ))}
              </div>
              <input
                aria-label="Întrebare"
                value={q}
                placeholder="Ce elevi am la categoria B?"
                onChange={(e) => ask(e.target.value)}
              />
              {flags.voice !== false && <Dictate onText={ask} />}
              {ai && q.trim() && (
                <button onClick={interpret}>Interpretează cu AI</button>
              )}
              {q && (
                <p>
                  {results.length ? results.join("\n") : "Niciun rezultat."}
                </p>
              )}
            </>
          )}
          {!db && current !== "Asistent" && (
            <p>Disponibil după autentificare.</p>
          )}
          {db &&
            ((current === "Anunțuri" && owner) ||
              (current === "Suport" && admin)) && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = e.currentTarget,
                    body = String(new FormData(f).get("body")).trim();
                  if (
                    !body ||
                    (owner && !confirm("Publici pentru toate școlile?"))
                  )
                    return;
                  void run(async () => {
                    await request(
                      db!
                        .from(owner ? "news" : "support")
                        .insert(owner ? { body } : { school_id: s, body }),
                    );
                    f.reset();
                  });
                }}
              >
                <textarea
                  name="body"
                  required
                  maxLength={1500}
                  placeholder={
                    owner
                      ? "Mesaj pentru toate școlile"
                      : "Descrie problema fără CNP sau alte date personale."
                  }
                />
                <button className="primary">
                  {owner ? "Publică anunț" : "Trimite sesizarea"}
                </button>
              </form>
            )}
          {current === "Anunțuri" &&
            data.news?.map((x: Row) => (
              <article key={x.id}>
                <small>
                  {stamp(x.posted)} {!x.active && "· Retras"}
                </small>
                <p>{x.body}</p>
                {owner && x.active && (
                  <button
                    onClick={() =>
                      run(() =>
                        request(
                          db!
                            .from("news")
                            .update({ active: false })
                            .eq("id", x.id)
                            .select()
                            .single(),
                        ),
                      )
                    }
                  >
                    Retrage
                  </button>
                )}
              </article>
            ))}
          {current === "Suport" &&
            data.support?.map((x: Row) => (
              <article key={x.id}>
                <b>
                  {names[x.school_id]} · {x.closed ? "Rezolvat" : "Deschis"}
                </b>{" "}
                · {stamp(x.posted)}
                <p>{x.body}</p>
                {owner ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const v = new FormData(e.currentTarget);
                      void run(() =>
                        request(
                          db!
                            .from("support")
                            .update({
                              reply: v.get("reply"),
                              closed: v.has("closed"),
                            })
                            .eq("id", x.id)
                            .select()
                            .single(),
                        ),
                      );
                    }}
                  >
                    <textarea
                      maxLength={2000}
                      name="reply"
                      placeholder="Răspuns"
                      defaultValue={x.reply}
                    />
                    <label>
                      <input
                        type="checkbox"
                        name="closed"
                        defaultChecked={x.closed}
                      />{" "}
                      Rezolvat
                    </label>
                    <button>Salvează răspunsul</button>
                  </form>
                ) : (
                  <p>{x.reply || "În așteptare"}</p>
                )}
              </article>
            ))}
          {current === "Funcții" && (
            <>
              <select
                aria-label="Școala configurată"
                value={target || ""}
                onChange={(e) => choose(e.target.value)}
              >
                {d.schools.map((x) => (
                  <option key={x.school_id} value={x.school_id}>
                    {x.name}
                  </option>
                ))}
              </select>
              {target &&
                Object.entries(options).map(([k, v]) => (
                  <article key={k}>
                    <label>
                      <input
                        type="checkbox"
                        checked={
                          k === "arr_connect"
                            ? schoolFlags[k] === true
                            : schoolFlags[k] !== false
                        }
                        onChange={(e) => {
                          const value = e.target.checked;
                          void run(() =>
                            request(
                              db!
                                .from("modules")
                                .upsert(
                                  { school_id: target, [k]: value },
                                  { defaultToNull: false },
                                )
                                .select()
                                .single(),
                            ),
                          );
                        }}
                      />{" "}
                      {v}
                    </label>
                  </article>
                ))}
            </>
          )}
          {current === "Erori" && (
            <>
              <p>
                Incidente raportate de aplicație, grupate pe zi și secțiune.
                Fără conținutul formularelor.
              </p>
              {data.incidents?.map((x: Row, i: number) => (
                <article key={i}>
                  {names[x.school_id]} · {sections[x.area]} · {x.fault} ×{" "}
                  {x.hits}
                  <br />
                  {stamp(x.seen)}
                </article>
              ))}
            </>
          )}
          {current === "Scadențe" && (
            <>
              <p>
                Următoarele reînnoiri, după termenul licenței. Estimări fără
                emitere fiscală.
              </p>
              {d.licenses
                .filter((l) => !l.archived_status && l.status !== "suspended")
                .sort((a, b) => a.expires_at.localeCompare(b.expires_at))
                .map((l) => (
                  <article key={l.school_id}>
                    <b>
                      {names[l.school_id]} · {l.plan_name}
                    </b>
                    <p>
                      {stamp(l.expires_at)} · {l.cycle_months} luni ·{" "}
                      {l.monthly_ron == null
                        ? "Tarif lipsă"
                        : (l.monthly_ron * l.cycle_months).toFixed(2) + " lei"}
                    </p>
                  </article>
                ))}
            </>
          )}
          {current === "Recuperare" && (
            <>
              <p>
                Ultimele 200 de versiuni din 30 de zile. Restabilirea privește o
                singură înregistrare.
              </p>
              {data.versions?.map((x: Row) => (
                <article key={x.version_id}>
                  <b>
                    {
                      (
                        {
                          students: "Elev",
                          vehicles: "Vehicul",
                          documents: "Document",
                          identities: "Identitate",
                          cohorts: "Grupă",
                        } as Row
                      )[x.entity_name]
                    }{" "}
                    · {x.label}
                  </b>
                  <p>
                    {x.action_name === "DELETE" ? "Ștergere" : "Modificare"} ·{" "}
                    {stamp(x.changed)} · {x.who}
                  </p>
                  <button
                    disabled={
                      x.current_revision == null && x.action_name !== "DELETE"
                    }
                    onClick={() => {
                      if (
                        confirm(
                          "Restaurezi datele pentru " +
                            x.label +
                            " de dinainte de " +
                            stamp(x.changed) +
                            "?",
                        )
                      )
                        void run(async () => {
                          await request(
                            db!.rpc("recover", {
                              s,
                              ver: x.version_id,
                              expected: x.current_revision,
                            }),
                          );
                          await reload();
                        });
                    }}
                  >
                    Restaurează
                  </button>
                </article>
              ))}
            </>
          )}
          {!busy &&
            (
              {
                Anunțuri: data.news,
                Suport: data.support,
                Erori: data.incidents,
                Recuperare: data.versions,
              } as Row
            )[current]?.length === 0 && <p>Nicio înregistrare.</p>}
        </fieldset>
      </dialog>
    </>
  );
}
export function Logo({ save }: { save: (v: string) => Promise<any> }) {
  const [msg, say] = useState("");
  return (
    <label>
      Încarcă sigla școlii
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          e.target.value = "";
          try {
            if (
              f.size > 5000000 ||
              !["image/png", "image/jpeg", "image/webp"].includes(f.type)
            )
              throw Error("Alege o imagine PNG, JPG sau WebP sub 5 MB.");
            const i = await createImageBitmap(f),
              c = document.createElement("canvas"),
              k = Math.min(1, 240 / Math.max(i.width, i.height));
            c.width = Math.max(1, i.width * k);
            c.height = Math.max(1, i.height * k);
            c.getContext("2d")!.drawImage(i, 0, 0, c.width, c.height);
            i.close();
            await save(c.toDataURL("image/webp", 0.86));
            say("Siglă actualizată.");
          } catch (e: any) {
            say(e.message);
          }
        }}
      />
      <small>{msg}</small>
    </label>
  );
}
