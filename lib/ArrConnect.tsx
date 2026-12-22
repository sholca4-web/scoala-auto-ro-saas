/// <reference types="chrome" />
import { useEffect, useRef, useState } from "react";
import { db } from "./session";
import type { Row } from "./data";
import { extensionId } from "./arr-id";
import { profiles, modes, uuid } from "../arr-extension/src/protocol";
const names: Record<string, string> = {
  read: "Citește fișa",
  fill: "Completează formularul",
  conflict: "Test • date diferite",
  changed: "Test • formular schimbat",
  captcha: "Test • CAPTCHA",
  uncertain: "Test • confirmare lipsă",
};
const states: Record<string, string> = {
  queued: "În așteptare",
  done: "Verificat",
  uncertain:
    "Rezultat incert. Verifică fila simulatorului. Retrimiterea este blocată.",
  conflict: "Conflict. Valoarea existentă a fost păstrată.",
  changed: "Formular schimbat. Verifică adaptorul.",
  captcha: "Oprit la CAPTCHA",
  closed: "Închis manual",
  cancelled: "Anulat",
};
async function extension(message: Row) {
  if (!globalThis.chrome?.runtime?.sendMessage)
    throw Error("Extensia nu a fost detectată. Urmează pașii de instalare.");
  let timer: ReturnType<typeof setTimeout>;
  try {
    return await Promise.race([
      chrome.runtime.sendMessage(extensionId, message),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error("Timeout")), 15000);
      }),
    ]);
  } catch {
    throw Error(
      "Extensia nu răspunde. Verifică instalarea și reîncarcă pagina.",
    );
  } finally {
    clearTimeout(timer!);
  }
}
export function ArrConnect({
  school,
  visible,
}: {
  school: string;
  visible: boolean;
}) {
  const [status, set] = useState<Row>({}),
    [error, say] = useState(""),
    [busy, wait] = useState(false),
    [profile, pick] = useState<"a" | "b">("a"),
    [kind, choose] = useState("read");
  const lock = useRef(false),
    alive = useRef(true);
  const person = profiles[profile];
  async function run(cmd = "status", id?: string) {
    if (lock.current || !db || !school) return;
    lock.current = true;
    wait(true);
    say("");
    try {
      const hello = await extension({ type: "hello" });
      if (!uuid(hello?.installation) || hello.version !== "0.2.0")
        throw Error("Instalează versiunea 0.2.0.");
      const rpc = async (action: string, params: Row = {}) => {
        if (!alive.current) throw Error("Sesiune închisă.");
        const { data, error } = await db!.rpc("arr_sim", {
          s: school,
          installation_id: hello.installation,
          cmd: action,
          ...params,
        });
        if (error)
          throw Error(
            "Verifică accesul de administrator, conexiunea și aprobarea dispozitivului.",
          );
        return data;
      };
      let info = await rpc(
        cmd,
        cmd === "add"
          ? {
              request_id: crypto.randomUUID(),
              mode_name: kind,
              fixture: profile,
            }
          : id
            ? { request_id: id }
            : {},
      );
      if (info.duplicate) {
        say("Operațiunea este deja în coadă.");
        info = await rpc("status");
      }
      set(info);
      if (
        info.paired &&
        info.jobs.some((x: Row) => x.state === "queued") &&
        !info.jobs.some((x: Row) => x.state === "uncertain")
      ) {
        const { job } = await rpc("claim");
        if (!job || !alive.current) return;
        try {
          const result = await extension({ type: "simulate", job });
          if (
            ["done", "changed", "captcha", "conflict"].includes(result?.state)
          )
            await rpc("finish", {
              request_id: job.id,
              mode_name: result.state,
            });
        } finally {
          set(await rpc("status"));
        }
      }
    } catch (e: any) {
      say(e.message);
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (visible || globalThis.chrome?.runtime?.sendMessage) void run();
    const resume = () => {
      if (navigator.onLine && (visible || status.paired)) void run();
    };
    const interval = setInterval(
      resume,
      status.jobs?.some((x: Row) => x.state === "queued") ? 4000 : 30000,
    );
    window.addEventListener("online", resume);
    return () => {
      clearInterval(interval);
      window.removeEventListener("online", resume);
    };
  }, [
    visible,
    status.paired,
    status.jobs?.some((x: Row) => x.state === "queued"),
  ]);
  if (!visible) return null;
  return (
    <div className="arrConnect">
      <h3>AutoPilot ARR Connect</h3>
      <p>
        <b>Simulator · 0.2.0</b> · Doar date fictive. Portalul oficial nu este
        accesat.
      </p>
      <a className="primary" download href="/AutoPilot-ARR-Connect.zip">
        Instalează extensia ↓ ZIP
      </a>
      <details open={!status.paired}>
        <summary>Instalare în Chrome</summary>
        <ol>
          <li>Descarcă și extrage arhiva într-un folder permanent.</li>
          <li>
            Deschide <code>chrome://extensions</code> și activează modul
            dezvoltator, dacă este permis pe dispozitiv.
          </li>
          <li>
            Alege „Încarcă extensia despachetată” și selectează folderul cu
            manifest.json.
          </li>
          <li>Reîncarcă AxisDrive și revino aici pentru asociere.</li>
        </ol>
      </details>
      {!db ? (
        <p>Asocierea necesită un cont de administrator de școală.</p>
      ) : (
        <>
          <div className="ops">
            <button disabled={busy} onClick={() => run()}>
              Verifică conexiunea
            </button>
            {status.enabled && (
              <button
                disabled={busy}
                onClick={() => {
                  if (
                    !status.paired ||
                    confirm(
                      "Deconectezi extensia și anulezi operațiunile în așteptare?",
                    )
                  )
                    void run(status.paired ? "unpair" : "pair");
                }}
              >
                {status.paired ? "Deconectează" : "Asociază acest browser"}
              </button>
            )}
          </div>
          {status.enabled === false && (
            <p>
              Modul inactiv. Super Admin îl poate activa din Centru → Funcții.
            </p>
          )}
          {status.paired && (
            <>
              <p>Dispozitiv asociat · coadă sincronizată cu școala</p>
              <label>
                Profil de test
                <select
                  value={profile}
                  onChange={(e) => pick(e.target.value as "a" | "b")}
                >
                  {Object.entries(profiles).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.given} {v.surname} · {v.category}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Operațiune
                <select value={kind} onChange={(e) => choose(e.target.value)}>
                  {modes.map((m) => (
                    <option key={m} value={m}>
                      {names[m]}
                    </option>
                  ))}
                </select>
              </label>
              <p>
                {person.registry} · {person.given} {person.surname} · categoria{" "}
                {person.category}
              </p>
              <button
                className="primary"
                disabled={
                  busy || status.jobs.some((x: Row) => x.state === "uncertain")
                }
                onClick={() => run("add")}
              >
                Pornește simularea
              </button>
              {status.jobs.map((x: Row) => {
                const sample = profiles[x.profile as "a" | "b"];
                return (
                  <article key={x.id}>
                    <strong>
                      {names[x.kind]} · {sample.registry}
                    </strong>
                    <p>{states[x.state]}</p>
                    {x.state === "done" && (
                      <p>
                        {sample.given} {sample.surname} · {sample.category}
                      </p>
                    )}
                    <small>
                      {new Date(x.created).toLocaleString("ro-RO")} ·{" "}
                      {x.id.slice(0, 8)}
                    </small>
                    {x.state === "queued" && (
                      <button
                        disabled={busy}
                        onClick={() => run("cancel", x.id)}
                      >
                        Anulează
                      </button>
                    )}
                    {x.state === "uncertain" && (
                      <button
                        disabled={busy}
                        onClick={() => {
                          if (
                            confirm(
                              "Ai verificat manual rezultatul? Operațiunea va fi închisă fără retrimitere.",
                            )
                          )
                            void run("close", x.id);
                        }}
                      >
                        Am verificat · închide
                      </button>
                    )}
                  </article>
                );
              })}
            </>
          )}
          {busy && <p role="status">Verific operațiunea…</p>}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </div>
  );
}
