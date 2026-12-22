import { ScanLibrary } from "./scans";
import { List, LayoutGrid } from "lucide-react";
import { Usage, subscription, renew } from "./commerce";
import { vehicles } from "./categories";
import { Devices, useDevices } from "./Devices";
import { useEffect, useState } from "react";
import { Data, Row, date } from "./data";
import { db } from "./session";
import { Form, accountForm } from "./forms";
import {
  Building2,
  ShieldCheck,
  Clock3,
  PauseCircle,
  Activity,
  Trash2,
  Wallet,
  SlidersHorizontal,
} from "lucide-react";
const plain = (v: any): string =>
  Array.isArray(v)
    ? v.map(plain).join(" ")
    : typeof v === "object"
      ? plain(v?.props?.children ?? "")
      : String(v ?? "");
export function Grid({ head, rows }: { head: string[]; rows: any[][] }) {
  const [cards, layout] = useState(head[0] === "Număr" && head.includes("ITP"));
  const [sort, order] = useState(-1),
    [dir, flip] = useState(1),
    [hidden, hide] = useState<number[]>([]),
    [query, filter] = useState("");
  const shown = query
    ? rows.filter((r) => plain(r).toLowerCase().includes(query.toLowerCase()))
    : rows;
  const list =
    sort < 0
      ? shown
      : [...shown].sort(
          (a, b) =>
            dir *
            plain(a[sort]).localeCompare(plain(b[sort]), "ro", {
              numeric: true,
            }),
        );
  return (
    <>
      <div className="gridBar">
        {!!rows.length && (
          <details className="gridtools">
            <summary>
              <SlidersHorizontal size={15} /> Filtre și coloane{" "}
              {query && "• " + list.length}
            </summary>
            <input
              placeholder="Filtrează tabelul"
              value={query}
              onChange={(e) => filter(e.target.value)}
            />
            {head.map(
              (h, i) =>
                h && (
                  <label key={i}>
                    <input
                      type="checkbox"
                      checked={!hidden.includes(i)}
                      disabled={
                        !hidden.includes(i) &&
                        hidden.length >= head.filter(Boolean).length - 1
                      }
                      onChange={() =>
                        hide(
                          hidden.includes(i)
                            ? hidden.filter((x) => x !== i)
                            : [...hidden, i],
                        )
                      }
                    />
                    {h}
                  </label>
                ),
            )}
          </details>
        )}
        {!!rows.length && (
          <div className="views">
            <button aria-pressed={!cards} onClick={() => layout(false)}>
              <List />
              Listă
            </button>
            <button aria-pressed={cards} onClick={() => layout(true)}>
              <LayoutGrid />
              Carduri
            </button>
          </div>
        )}
      </div>
      <div className={cards ? "scroll asCards" : "scroll"}>
        <table>
          <thead>
            <tr>
              {head.map(
                (h, i) =>
                  !hidden.includes(i) && (
                    <th
                      key={i}
                      aria-sort={
                        sort === i
                          ? dir === 1
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                    >
                      {h && (
                        <button
                          className="sorter"
                          onClick={() => {
                            flip(sort === i ? -dir : 1);
                            order(i);
                          }}
                        >
                          {h}
                          {sort === i ? (dir === 1 ? " ↑" : " ↓") : ""}
                        </button>
                      )}
                    </th>
                  ),
              )}
            </tr>
          </thead>
          <tbody>
            {list.map((r, i) => (
              <tr key={i}>
                {r.map(
                  (v, j) =>
                    !hidden.includes(j) && (
                      <td data-label={head[j]} key={j}>
                        {v}
                      </td>
                    ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && (
          <p>{query ? "Niciun rezultat." : "Nu există înregistrări."}</p>
        )}
      </div>
    </>
  );
}
async function result(req: any) {
  const { error, data } = await req;
  if (error) throw error;
  return data;
}
export function Verify({
  id,
  done,
  cancel,
}: {
  id: string;
  done: () => any;
  cancel: () => any;
}) {
  const [error, msg] = useState(""),
    [busy, set] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        set(true);
        try {
          const code = String(new FormData(e.currentTarget).get("code"));
          await result(db!.auth.mfa.challengeAndVerify({ factorId: id, code }));
          await done();
        } catch (e: any) {
          msg(e.message);
        } finally {
          set(false);
        }
      }}
    >
      <label>
        Cod din aplicația de autentificare
        <input
          required
          pattern="[0-9]{6}"
          inputMode="numeric"
          name="code"
          autoComplete="one-time-code"
        />
      </label>
      <button className="primary" disabled={busy}>
        Verifică
      </button>
      <button type="button" onClick={cancel}>
        Anulează
      </button>
      <p role="alert">{error}</p>
    </form>
  );
}
const stamp = (v: string) => new Date(v).toLocaleString("ro-RO");
export function Security({ setup = false }: { setup?: boolean } = {}) {
  const auth = db!.auth,
    [sessions, set] = useState<Row[]>([]),
    [factor, change] = useState<Row>(),
    [error, msg] = useState("");
  const run = async (fn: () => Promise<any>) => {
    msg("");
    try {
      await fn();
    } catch (e: any) {
      msg(e.message);
    }
  };
  async function refresh() {
    set(await result(db!.rpc("owner_sessions")));
    change((await result(auth.mfa.listFactors())).totp[0]);
  }
  useEffect(() => {
    run(refresh);
  }, []);
  return (
    <section>
      <h3>Autentificare în doi pași</h3>
      <p role="alert">{error}</p>
      {!factor ? (
        <>
          <p>
            Poți activa protecția și mai târziu din Securitate. Este necesară
            pentru administrarea dispozitivelor. Păstrează o copie sigură a
            cheii în aplicația de autentificare înainte de confirmare.
          </p>
          <button
            className="primary"
            onClick={() =>
              run(async () =>
                change(
                  await result(
                    auth.mfa.enroll({
                      factorType: "totp",
                      friendlyName: "AxisDrive " + Date.now(),
                    }),
                  ),
                ),
              )
            }
          >
            Configurează pe telefon
          </button>
        </>
      ) : factor.totp ? (
        <>
          <img
            style={{ background: "white", width: 220 }}
            src={factor.totp.qr_code}
            alt="Cod QR de configurare"
          />
          <Verify
            id={factor.id}
            done={setup ? () => location.reload() : refresh}
            cancel={() =>
              run(async () => {
                await result(auth.mfa.unenroll({ factorId: factor.id }));
                await refresh();
              })
            }
          />
        </>
      ) : (
        <p>Verificare în doi pași activă.</p>
      )}
      {!setup && (
        <>
          <h3>Sesiunile mele</h3>
          <button
            onClick={() =>
              confirm("Închizi celelalte sesiuni?") &&
              run(async () => {
                await result(auth.signOut({ scope: "others" }));
                await refresh();
              })
            }
          >
            Închide celelalte sesiuni
          </button>
          <Grid
            head={["Dispozitiv", "Început", "Ultima actualizare"]}
            rows={sessions.map((s) => [
              s.user_agent || "Necunoscut",
              stamp(s.created_at),
              stamp(s.updated_at || s.created_at),
            ])}
          />
        </>
      )}{" "}
    </section>
  );
}
const ron = (n: number) =>
  n.toLocaleString("ro-RO", { style: "currency", currency: "RON" });
const tabs = [
  "Școli",
  "Încasări",
  "Invitații",
  "Activitate",
  "Recuperare",
  "Securitate",
  "Consum",
];
const states = [
  "Toate",
  "Active",
  "Suspendate",
  "Expirate",
  "Grație",
  "Doar citire",
  "Expiră în 14 zile",
];
function status(l: Row) {
  return l.status === "suspended"
    ? 2
    : l.status === "read_only"
      ? 5
      : Date.parse(l.expires_at) > Date.now()
        ? 1
        : l.status === "grace_period" && Date.parse(l.grace_until) > Date.now()
          ? 4
          : 3;
}
export function Owner({
  d,
  sync,
  open,
}: {
  d: Data;
  sync: () => Promise<any>;
  open: (f: Form) => void;
}) {
  const panel = useDevices();
  const [tab, go] = useState(0),
    [filter, choose] = useState(0),
    [year, change] = useState(+date().slice(0, 4)),
    [month, pick] = useState(+date().slice(5, 7)),
    [error, msg] = useState(""),
    [versions, set] = useState<Row[]>([]);
  const names = Object.fromEntries(d.schools.map((s) => [s.school_id, s.name]));
  const live = d.licenses.filter((l) => !l.archived_status);
  const due = (l: Row) =>
    status(l) === 1 && Date.parse(l.expires_at) <= Date.now() + 14 * 86400000;
  const receipts = d.receipts || [],
    invites = d.admin_invites || [];
  const sums = Array.from(
    { length: 12 },
    (_, i) =>
      receipts
        .filter((r) =>
          r.paid_on.startsWith(year + "-" + String(i + 1).padStart(2, "0")),
        )
        .reduce((a, r) => a + Math.round(r.amount * 100), 0) / 100,
  );
  const load = () =>
    result(db!.rpc("license_versions"))
      .then(set)
      .catch((e) => msg(e.message));
  useEffect(() => {
    if (tab === 4) load();
  }, [tab, d]);
  async function act(question: string, fn: () => any) {
    if (!confirm(question)) return;
    msg("");
    try {
      await result(fn());
      await sync();
    } catch (e: any) {
      msg(e.message);
    }
  }
  function edit(l: Row, v: Row, label: string) {
    return act(label + " • " + names[l.school_id] + "?", () =>
      db!
        .from("licenses")
        .update(v)
        .eq("school_id", l.school_id)
        .eq("expires_at", l.expires_at)
        .eq("status", l.status)
        .select("school_id")
        .single(),
    );
  }
  function configure(id: string) {
    const school = d.schools.find((x) => x.school_id === id)!;
    const keys = Object.keys(vehicles);
    const current = school.paperwork?.categories ?? keys;
    open({
      title: "Configurează școala",
      initial: {
        ...school,
        ...Object.fromEntries(keys.map((k) => [k, current.includes(k)])),
      },
      sections: { name: "Datele școlii", AM: "Categorii autorizate" },
      fields: {
        name: ["Denumire"],
        cui: ["CUI", "text", true],
        address: ["Adresă", "text", true],
        arr_number: ["Autorizație ARR", "text", true],
        buffer_minutes: ["Pauză în minute", "number"],
        brand_color: ["Culoare școală", "color"],
        ...Object.fromEntries(keys.map((k) => [k, [k, "checkbox", true]])),
      },
      submit: async (v) => {
        const categories = keys.filter((k) => v[k]);
        if (!categories.length)
          throw Error("Selectează cel puțin o categorie.");
        for (const k of keys) delete v[k];
        if (keys.some((k) => current.includes(k) !== categories.includes(k)))
          v.paperwork = { ...school.paperwork, categories };
        await result(
          db!
            .from("schools")
            .update(v)
            .eq("school_id", id)
            .select("school_id")
            .single(),
        );
        await sync();
      },
    });
  }
  const invite = (s: string) =>
    open({
      title: "Asociază e-mail · " + names[s],
      fields: { mail: ["E-mail", "email"] },
      extra: (
        <p>
          Invitația este valabilă 7 zile. Trimite administratorului linkul
          aplicației. Acesta trebuie să se conecteze cu adresa confirmată sau să
          creeze contul și să confirme e-mailul.
        </p>
      ),
      submit: async (v) => {
        await result(db!.rpc("invite_admin", { s, mail: v.mail }));
        await sync();
      },
    });
  const icons = [Building2, ShieldCheck, PauseCircle, Clock3];
  return (
    <div className="owner">
      <div className="counts">
        {icons.map((Icon, i) => (
          <button
            key={i}
            aria-pressed={tab === 0 && filter === i}
            onClick={() => {
              go(0);
              choose(i);
            }}
          >
            <Icon />
            <span>{i ? states[i] : "Total școli"}</span>
            <b>{live.filter((l) => !i || status(l) === i).length}</b>
          </button>
        ))}
      </div>
      <div className="revenue">
        <div>
          <small>ÎNCASĂRI • {year}</small>
          <h2>{ron(sums.reduce((a, b) => a + b, 0))}</h2>
          <span>
            {new Date(year, month - 1, 1).toLocaleString("ro", {
              month: "long",
            })}{" "}
            · {ron(sums[month - 1])}
          </span>
          <div>
            <button aria-label="An anterior" onClick={() => change(year - 1)}>
              ←
            </button>{" "}
            {year}{" "}
            <button
              aria-label="An următor"
              disabled={year >= +date().slice(0, 4)}
              onClick={() => change(year + 1)}
            >
              →
            </button>
          </div>
        </div>
        <div className="months">
          {sums.map((n, i) => (
            <button
              key={i}
              title={ron(n)}
              aria-pressed={month === i + 1}
              onClick={() => pick(i + 1)}
            >
              <i
                style={{
                  height: Math.max(2, (n / Math.max(0.01, ...sums)) * 88),
                }}
              />
              {
                [
                  "Ian",
                  "Feb",
                  "Mar",
                  "Apr",
                  "Mai",
                  "Iun",
                  "Iul",
                  "Aug",
                  "Sep",
                  "Oct",
                  "Noi",
                  "Dec",
                ][i]
              }
            </button>
          ))}
        </div>
      </div>
      <div className="ownerTabs">
        {[
          Building2,
          Wallet,
          ShieldCheck,
          Activity,
          Trash2,
          ShieldCheck,
          SlidersHorizontal,
        ].map((Icon, i) => (
          <button key={i} aria-pressed={tab === i} onClick={() => go(i)}>
            <Icon size={16} />
            {tabs[i]}{" "}
            {i === 5 && panel.pending > 0
              ? " · " + panel.pending + " cereri"
              : ""}{" "}
            {i === 5 && panel.review > 0
              ? " · " + panel.review + " de verificat"
              : ""}
            {(i === 2 && invites.length) || ""}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      {tab === 0 && (
        <section>
          <div className="ops">
            <h3>Licențe</h3>
            <button
              aria-pressed={filter === 6}
              onClick={() => choose(filter === 6 ? 0 : 6)}
            >
              Expiră în 14 zile · {live.filter(due).length}
            </button>
            <ScanLibrary d={d} owner refresh={sync} />
            <select
              aria-label="Stare licență"
              value={filter}
              onChange={(e) => choose(+e.target.value)}
            >
              {states.map((s, i) => (
                <option value={i} key={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <Grid
            head={[
              "Școală",
              "Stare",
              "Expirare",
              "Limite instructori / auto",
              "Acțiuni",
            ]}
            rows={live
              .filter((l) =>
                filter === 6 ? due(l) : !filter || status(l) === filter,
              )
              .map((l) => [
                <div>
                  {names[l.school_id]}
                  <small>
                    {d.managed?.some((x) => x.school_id === l.school_id)
                      ? "Administrator asociat"
                      : invites.some(
                            (r) =>
                              r.school_id === l.school_id &&
                              Date.parse(r.valid_until) > Date.now(),
                          )
                        ? "În așteptarea confirmării"
                        : "Fără administrator"}
                  </small>
                </div>,
                <span
                  className={"badge " + (status(l) === 1 ? "done" : "warn")}
                >
                  {states[status(l)]}
                </span>,
                l.expires_at.slice(0, 10),
                <div>
                  {l.max_instructors + " / " + l.max_vehicles}
                  <small>
                    {l.plan_name}
                    {l.monthly_ron != null
                      ? " · " +
                        ron(l.monthly_ron * l.cycle_months) +
                        (l.cycle_months === 12 ? "/an" : "/lună")
                      : ""}
                  </small>
                </div>,
                <div className="ops">
                  <button onClick={() => open(subscription(l, sync))}>
                    Abonament
                  </button>
                  <button onClick={() => open(accountForm(l, sync))}>
                    Modifică
                  </button>
                  <button
                    onClick={() =>
                      edit(
                        l,
                        {
                          expires_at: renew(l),
                          grace_until: null,
                          status: "active",
                        },
                        l.cycle_months === 12
                          ? "Activezi și prelungești cu un an"
                          : "Activezi și prelungești cu o lună",
                      )
                    }
                  >
                    {l.cycle_months === 12 ? "+1 an" : "+1 lună"}
                  </button>
                  <button
                    onClick={() =>
                      edit(
                        l,
                        {
                          status:
                            l.status === "suspended" ? "active" : "suspended",
                        },
                        l.status === "suspended" ? "Reactivezi" : "Suspenzi",
                      )
                    }
                  >
                    {l.status === "suspended" ? "Reactivează" : "Suspendă"}
                  </button>
                  <button onClick={() => configure(l.school_id)}>
                    Configurează
                  </button>
                  <button onClick={() => invite(l.school_id)}>
                    Asociază e-mail
                  </button>
                  <button
                    onClick={() =>
                      edit(
                        l,
                        { archived_status: l.status, status: "suspended" },
                        "Muți în coș și suspendi accesul",
                      )
                    }
                  >
                    În coș
                  </button>
                </div>,
              ])}
          />
        </section>
      )}
      {tab === 1 && (
        <section>
          <button
            className="primary"
            disabled={!live.length}
            onClick={() =>
              open({
                title: "Înregistrează încasare",
                fields: {
                  school_id: [
                    "Școala",
                    Object.fromEntries(
                      live.map((l) => [l.school_id, names[l.school_id]]),
                    ),
                  ],
                  amount: ["Sumă în lei", "number"],
                  paid_on: ["Data", "date"],
                },
                initial: { paid_on: date() },
                submit: async (v) => {
                  if (v.paid_on > date() || v.amount <= 0)
                    throw Error("Verifică suma și data");
                  await result(db!.from("receipts").insert(v));
                  change(+v.paid_on.slice(0, 4));
                  pick(+v.paid_on.slice(5, 7));
                  await sync();
                },
              })
            }
          >
            + Încasare
          </button>
          <h3>Încasări • {year}</h3>
          <Grid
            head={["Data", "Școală", "Sumă"]}
            rows={receipts
              .filter((r) => r.paid_on.startsWith(String(year)))
              .map((r) => [r.paid_on, names[r.school_id], ron(+r.amount)])}
          />
        </section>
      )}
      {tab === 2 && (
        <section>
          <h3>Invitații neacceptate</h3>
          <p>
            Trimite adresa {location.origin} administratorului. Acesta își
            creează contul și confirmă adresa de e-mail.
          </p>
          <Grid
            head={["Școală", "E-mail", "Expiră", ""]}
            rows={invites.map((r) => [
              names[r.school_id],
              r.email,
              stamp(r.valid_until),
              <button
                onClick={() =>
                  act("Revoci invitația?", () =>
                    db!.from("admin_invites").delete().eq("id", r.id),
                  )
                }
              >
                Revocă
              </button>,
            ])}
          />
        </section>
      )}
      {tab === 3 && (
        <section>
          <Grid
            head={["Moment", "Școală", "Obiect", "Operație", "Stare"]}
            rows={[...d.audit]
              .reverse()
              .filter((r) =>
                ["schools", "licenses", "receipts", "admin_invites"].includes(
                  r.entity,
                ),
              )
              .map((r) => [
                stamp(r.happened_at),
                names[r.school_id],
                (
                  {
                    schools: "Școală",
                    licenses: "Licență",
                    receipts: "Încasare",
                    admin_invites: "Invitație",
                  } as Row
                )[r.entity],
                (
                  {
                    UPDATE: "Modificare",
                    INSERT: "Adăugare",
                    DELETE: "Eliminare",
                  } as Row
                )[r.operation],
                r.after_values?.status || "—",
              ])}
          />
        </section>
      )}
      {tab === 4 && (
        <section>
          <h3>Coș • Școli suspendate</h3>
          <Grid
            head={["Școală", ""]}
            rows={d.licenses
              .filter((l) => l.archived_status)
              .map((l) => [
                names[l.school_id],
                <button
                  onClick={() =>
                    edit(
                      l,
                      { status: l.archived_status, archived_status: null },
                      "Restaurezi școala",
                    )
                  }
                >
                  Restaurează
                </button>,
              ])}
          />
          <h3>Versiuni de licență • ultimele 30 de zile</h3>
          <Grid
            head={["Moment", "Școală", "Stare", "Expirare", ""]}
            rows={versions.map((v) => [
              stamp(v.saved),
              names[v.s],
              v.state,
              v.expiry.slice(0, 10),
              <button
                onClick={() =>
                  act(
                    "Restabilești starea, limitele și termenul licenței pentru " +
                      names[v.s] +
                      "?",
                    () =>
                      db!.rpc("restore_license", { version_id: v.version_id }),
                  )
                }
              >
                Restaurează
              </button>,
            ])}
          />
        </section>
      )}
      {tab === 6 && <Usage d={d} />}
      {tab === 5 && (
        <>
          <section>
            <h2>Centru de securitate</h2>
            <div className="ops">
              {[2, 3, 4, 5, 6].map((i) => (
                <button
                  key={i}
                  onClick={() => {
                    choose(i);
                    go(0);
                  }}
                >
                  {states[i]} ·{" "}
                  {
                    live.filter((l) => (i === 6 ? due(l) : status(l) === i))
                      .length
                  }
                </button>
              ))}
            </div>
          </section>
          <Devices panel={panel} />
          <Security />
        </>
      )}
    </div>
  );
}
