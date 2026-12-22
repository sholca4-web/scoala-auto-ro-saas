import { useEffect, useState } from "react";
import { db } from "./session";
import type { Row } from "./data";

function recent(a: Row) {
  return a.devices.filter(
    (d: Row) =>
      d.state === "approved" && Date.parse(d.seen) > Date.now() - 15 * 60000,
  ).length;
}
export function useDevices() {
  const [accounts, set] = useState<Row[]>([]),
    [error, notice] = useState("");
  async function refresh() {
    if (!db) return;
    const { data, error } = await db.rpc("device_panel");
    if (error) set([]);
    if (error)
      notice(
        error.code === "42501"
          ? "Activează autentificarea în doi pași din Securitate pentru a administra dispozitivele."
          : error.message,
      );
    else {
      set(data || []);
      notice("");
    }
  }
  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 45000);
    return () => clearInterval(id);
  }, []);
  const pending = accounts.reduce(
    (n, a) => n + a.devices.filter((x: Row) => x.state === "pending").length,
    0,
  );
  return {
    accounts,
    error,
    refresh,
    pending,
    review: accounts.filter((a) => !a.blocked && recent(a) > 1).length,
  };
}
export function Devices({ panel }: { panel: ReturnType<typeof useDevices> }) {
  const [q, search] = useState(""),
    [selected, select] = useState(""),
    [error, msg] = useState(""),
    [busy, wait] = useState(false),
    [code, show] = useState<{uid: string; value: string} | null>(null);
  const { accounts, refresh, pending } = panel;
  const [scope, change] = useState(0);
  const scopes = [
    { name: "Toate conturile", test: (_: Row) => true },
    {
      name: "Cereri noi",
      test: (a: Row) => a.devices.some((d: Row) => d.state === "pending"),
    },
    {
      name: "Activitate multiplă",
      test: (a: Row) => !a.blocked && recent(a) > 1,
    },
    { name: "Aprobare automată", test: (a: Row) => !a.manual && !a.blocked },
    { name: "Conturi blocate", test: (a: Row) => a.blocked },
  ];
  const list = accounts
    .filter(scopes[scope].test)
    .filter((a) =>
      (a.email + " " + a.schools).toLowerCase().includes(q.toLowerCase()),
    );
  const a =
    list.find((a) => a.uid === selected) ||
    list.find((a) => a.devices.some((d: Row) => d.state === "pending")) ||
    list[0];
  const count =
    a?.devices.filter((d: Row) => d.state === "approved").length || 0;
  useEffect(() => {
    show(null);
    msg("");
  }, [a?.uid]);
  useEffect(() => {
    if (code) {
      const id = setTimeout(() => show(null), 600000);
      return () => clearTimeout(id);
    }
  }, [code]);
  async function act(act: string, item?: string, amount?: number) {
    if (busy) return;
    wait(true);
    msg("");
    show(null);
    try {
      const { data, error } = await db!.rpc("device_action", {
        target: a.uid,
        act,
        item: item ?? null,
        amount: amount ?? null,
      });
      if (error) throw error;
      if (act === "invite") show({ uid: a.uid, value: data });
      await refresh();
    } catch (e: any) {
      msg(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="devices">
      <header>
        <h2>Dispozitive · {pending} în așteptare</h2>
        <button onClick={refresh}>Actualizează</button>
      </header>
      <p>
        Un dispozitiv reprezintă un profil de browser. Limita se aplică
        întregului cont, în toate școlile.
      </p>
      {!panel.error && (
        <>
          <div className="ops">
            {scopes.map((f, i) => (
              <button
                key={i}
                aria-pressed={scope === i}
                disabled={busy}
                className={scope === i ? "primary" : "secondary"}
                onClick={() => {
                  change(i);
                  select("");
                  search("");
                }}
              >
                {f.name} · {accounts.filter(f.test).length}
              </button>
            ))}
          </div>
          <p>
            Activitatea multiplă indică cel puțin două profiluri autorizate
            verificate în ultimele 15 minute. Poate fi același utilizator.
            Verifică dispozitivele înainte să restricționezi accesul.
          </p>
        </>
      )}
      <input
        disabled={busy}
        aria-label="Caută cont"
        placeholder="Caută după școală, nume sau e-mail"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      {panel.error && <p role="alert">{panel.error}</p>}
      {!a ? (
        <p>Nu sunt conturi de afișat.</p>
      ) : (
        <>
          <select
            aria-label="Cont"
            disabled={busy}
            value={a.uid}
            onChange={(e) => select(e.target.value)}
          >
            {list.map((x) => (
              <option key={x.uid} value={x.uid}>
                {x.devices.some((d: Row) => d.state === "pending")
                  ? "● Cerere · "
                  : ""}
                {x.email} · {x.schools}
              </option>
            ))}
          </select>
          <h3>
            {a.email} · {count} din {a.cap} autorizate{" "}
            {a.blocked ? "· Blocat" : ""}
          </h3>
          <p>
            {a.manual
              ? "Aprobare manuală"
              : "Aprobare automată până la limită"}{" "}
            · {recent(a)} dispozitive active în ultimele 15 minute
          </p>
          <div className="ops">
            <button
              className="primary"
              disabled={busy || a.blocked}
              onClick={() => act("invite")}
            >
              + Adaugă dispozitiv
            </button>
            <button
              disabled={busy}
              onClick={() => {
                const n = prompt(
                  "Limită pentru acest cont (1–100)",
                  String(a.cap),
                );
                if (n && Number.isInteger(+n) && +n >= 1 && +n <= 100)
                  act("limit", undefined, +n);
              }}
            >
              Modifică limita
            </button>
            <button
              disabled={busy}
              onClick={() => {
                if (
                  a.manual &&
                  !confirm("Permiți înregistrarea automată până la limită?")
                )
                  return;
                act(a.manual ? "auto" : "manual");
              }}
            >
              {a.manual ? "Permite automat" : "Cere mereu aprobare"}
            </button>
            <button
              disabled={busy}
              onClick={() =>
                confirm(
                  (a.blocked ? "Deblochezi " : "Blochezi ") +
                    a.email +
                    " în toate școlile?",
                ) && act(a.blocked ? "unblock" : "block")
              }
            >
              {a.blocked ? "Deblochează contul" : "Blochează contul"}
            </button>
          </div>
          <p>
            {a.manual
              ? "Orice browser nou necesită aprobarea ta."
              : "Browserele noi sunt aprobate automat până la limită."}{" "}
            Aprobarea peste limită o mărește cu un loc.
          </p>
          {code && code.uid === a.uid && (
            <div role="status">
              <h2>{code.value}</h2>Cod unic pentru {a.email}, valabil 10 minute.
              Introdu-l după autentificare pe dispozitivul în așteptare.
              Generarea unui alt cod îl anulează.
            </div>
          )}
          {error && <p role="alert">{error}</p>}
          {a.devices.map((d: Row) => (
            <div className="ops" key={d.id}>
              <div className="grow">
                <b>
                  {d.label} · {d.id.slice(0, 8)}
                </b>
                <p>
                  {d.state === "approved"
                    ? "Autorizat"
                    : d.state === "pending"
                      ? "În așteptare"
                      : "Revocat"}{" "}
                  · Ultima verificare {new Date(d.seen).toLocaleString("ro-RO")}
                </p>
              </div>
              {d.state !== "approved" && (
                <button
                  className="primary"
                  disabled={busy || a.blocked}
                  onClick={() =>
                    confirm(
                      "Autorizezi " +
                        d.id.slice(0, 8) +
                        (count >= a.cap
                          ? " și mărești limita la " + (count + 1)
                          : "") +
                        "?",
                    ) && act("approve", d.id)
                  }
                >
                  Aprobă
                </button>
              )}
              {d.state !== "revoked" && (
                <button
                  disabled={busy}
                  onClick={() =>
                    confirm(
                      "Revoci accesul acestui browser și treci contul pe aprobare manuală?",
                    ) && act("revoke", d.id)
                  }
                >
                  Revocă
                </button>
              )}
            </div>
          ))}
        </>
      )}
    </section>
  );
}
