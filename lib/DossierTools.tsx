import { useEffect, useRef, useState } from "react";
import { date, docs, Data, Row } from "./data";
import { parseCI, readRegions } from "./ocr";
import { validCnp } from "./identity";
import { detect, parsePermit } from "./dossier";
const types: Row = { ...docs, permit: "Permis de conducere" };
export function FolderScan() {
  const root = useRef<HTMLDetailsElement>(null);
  const [items, set] = useState<Row[]>([]),
    [busy, wait] = useState(false),
    [message, say] = useState("");
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  async function scan(files: File[]) {
    if (!files.length || busy) return;
    if (files.length > 10) {
      say("Selectează maximum 10 fotografii.");
      return;
    }
    wait(true);
    say("Se pregătește citirea locală…");
    let worker: import("tesseract.js").Worker | undefined;
    try {
      const { createWorker } = await import("tesseract.js");
      const base = location.origin + "/ocr";
      worker = await createWorker("ron", 1, {
        workerPath: base + "/worker.min.js",
        corePath: base + "/tesseract-core-lstm.wasm.js",
        langPath: base,
      });
      for (const [i, file] of files.entries()) {
        if (!live.current) return;
        say("Se citește " + (i + 1) + " din " + files.length);
        const id = crypto.randomUUID();
        try {
          if (file.size > 20000000) throw Error();
          const img = await createImageBitmap(file);
          const canvas = document.createElement("canvas");
          const scale = Math.min(1, 2200 / Math.max(img.width, img.height));
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas
            .getContext("2d")!
            .drawImage(img, 0, 0, canvas.width, canvas.height);
          img.close();
          const {
            data: { text, confidence },
          } = await worker.recognize(canvas);
          const detected = detect(text),
            ci = parseCI(text);
          if (
            detected.kind === "ci" &&
            (!ci.cnp || !ci.address || !ci.issuer)
          ) {
            try {
              await readRegions(worker, canvas, ci);
            } finally {
              await worker.setParameters({
                tessedit_pageseg_mode: (await import("tesseract.js")).PSM.AUTO,
              });
            }
          }
          const row = {
            ...detected,
            confidence,
            permit: parsePermit(text),
            number: parsePermit(text).permitNo || detected.number,
            id,
            name: file.name,
            ci,
            cnp: ci.cnp || text.match(/\b[1-9]\d{12}\b/)?.[0],
            expires:
              detected.expires ||
              (detected.kind === "ci" ? ci.expires_on : "") ||
              "",
            preview: canvas.toDataURL("image/jpeg", 0.65),
          };
          set((old) => [...old, row]);
        } catch {
          set((old) => [...old, { id, name: file.name, failed: true }]);
        }
      }
      say(
        "Verifică titularul și datele fiecărei fotografii înainte de confirmare.",
      );
    } catch {
      say("Citirea locală nu a pornit. Verifică disponibilitatea scanerului.");
    } finally {
      await worker?.terminate();
      wait(false);
    }
  }
  function update(id: string, patch?: Row) {
    set((old) =>
      patch
        ? old.map((x) => (x.id === id ? { ...x, ...patch } : x))
        : old.filter((x) => x.id !== id),
    );
  }
  function apply(x: Row) {
    const form = root.current!.closest("form")!;
    const input = (key: string) =>
      form.elements.namedItem(key) as HTMLInputElement;
    const mismatch =
      x.cnp && input("cnp").value && x.cnp !== input("cnp").value;
    if (mismatch) {
      say("CNP diferit. Documentul nu a fost preluat.");
      return;
    }
    if (x.kind === "medical") {
      if (x.medicalWarning || !x.checked || !x.expires || x.expires < date()) {
        say("Verifică fișa medicală și valabilitatea înainte de preluare.");
        return;
      }
      if (x.cnp && !validCnp(x.cnp)) {
        say(
          "CNP nevalid pe fișa medicală. Reia scanarea sau completează manual.",
        );
        return;
      }
    }
    if (x.kind === "permit") {
      const norm = (a: string) =>
        a
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toUpperCase()
          .replace(/[ -]/g, "");
      if (
        !x.number ||
        ["surname", "given_name", "birth"].some(
          (k) =>
            x.permit[k] &&
            input(k)?.value &&
            norm(x.permit[k]) !== norm(input(k).value),
        )
      ) {
        say(
          "Verifică numărul permisului și titularul. Datele nu au fost preluate.",
        );
        return;
      }
      if (
        x.permit.permitExpires &&
        x.permit.permitDate > x.permit.permitExpires
      ) {
        say("Verifică datele permisului.");
        return;
      }
    }
    const values: Row =
      x.kind === "ci"
        ? { ...x.ci, expires_on: x.expires }
        : x.kind === "permit"
          ? { ...x.permit, permitNo: x.number, license: "Dețin permis" }
          : x.kind === "medical"
            ? { medicalNumber: x.medicalNumber }
            : {};
    if (x.kind !== "permit" && x.expires) values[x.kind + "Date"] = x.expires;
    const conflicts = Object.keys(values).filter(
      (k) => values[k] && input(k)?.value && input(k).value !== values[k],
    );
    if (x.kind === "medical" && conflicts.length) {
      say(
        "Fișa medicală diferă de valorile existente. Verifică și modifică manual.",
      );
      return;
    }
    if (
      conflicts.length &&
      !confirm(
        "Unele valori diferă. Păstrezi datele existente și preiei doar rubricile goale?",
      )
    )
      return;
    for (const [k, v] of Object.entries(values))
      if (v && input(k) && !input(k).value) input(k).value = v;
    if (x.kind !== "permit") input(x.kind).checked = true;
    form.dataset.dirty = "1";
    update(x.id);
    say(
      "Preluat în fișă. " +
        (conflicts.length ? "Verifică diferențele. " : "") +
        "Apasă Salvează după verificare.",
    );
  }
  return (
    <details ref={root} className="folderTool">
      <summary>Scanează dosarul · mai multe acte</summary>
      <p>
        Adaugă fotografiile unui singur elev. Citirea se face local. Pentru
        păstrarea copiei buletinului folosește scanarea CI de mai sus.
      </p>
      {["Alege fotografii", "Fotografiază un act"].map((label, i) => (
        <label key={label}>
          {label}
          <input
            type="file"
            accept="image/*"
            multiple={!i}
            capture={i ? "environment" : undefined}
            disabled={busy}
            onChange={(e) => {
              void scan(Array.from(e.target.files || []));
              e.target.value = "";
            }}
          />
        </label>
      ))}
      <p role="status">{message}</p>
      {items.map((x) => (
        <section key={x.id}>
          <b>{x.name}</b>
          {x.failed ? (
            <p>Imagine ilizibilă sau peste 20 MB.</p>
          ) : (
            <>
              <img src={x.preview} alt="Verifică titularul actului" />
              <label>
                Tip act
                <select
                  value={x.kind}
                  onChange={(e) =>
                    update(x.id, {
                      kind: e.target.value,
                      expires: "",
                      checked: false,
                    })
                  }
                >
                  <option value="">Alege tipul</option>
                  {Object.keys(types).map((k) => (
                    <option key={k} value={k}>
                      {types[k]}
                    </option>
                  ))}
                </select>
              </label>
              {x.confidence < 75 && (
                <p role="alert">
                  Text greu de citit. Compară fiecare rubrică cu fotografia sau
                  refă poza.
                </p>
              )}
              {x.kind === "medical" && (
                <>
                  <label>
                    Nr. fișă medicală
                    <input
                      value={x.medicalNumber}
                      onChange={(e) =>
                        update(x.id, {
                          medicalNumber: e.target.value,
                          checked: false,
                        })
                      }
                    />
                  </label>
                  <p>
                    {x.cnp
                      ? "Compară CNP-ul de pe act cu cel din fișă."
                      : "CNP necitit. Verifică manual titularul."}
                  </p>
                  {x.medicalWarning ? (
                    <p role="alert">
                      Posibile restricții sau aviz nefavorabil. Verifică
                      documentul manual. Preluarea este oprită.
                    </p>
                  ) : (
                    <label>
                      <input
                        style={{ width: "auto" }}
                        type="checkbox"
                        checked={!!x.checked}
                        onChange={(e) =>
                          update(x.id, { checked: e.target.checked })
                        }
                      />{" "}
                      Am verificat titularul, avizul pentru categorie și data
                      expirării pe original.
                    </label>
                  )}
                </>
              )}
              {x.kind === "permit" &&
                Object.entries({
                  surname: "Nume",
                  given_name: "Prenume",
                  birth: "Data nașterii",
                  prior: "Categorii deținute",
                  permitBy: "Emis de",
                  permitDate: "Data emiterii",
                  permitExpires: "Expirare permis",
                }).map(([k, label]) => (
                  <label key={k}>
                    {label}
                    <input
                      type={
                        ["birth", "permitDate", "permitExpires"].includes(k)
                          ? "date"
                          : "text"
                      }
                      value={x.permit[k] || ""}
                      onChange={(e) =>
                        update(x.id, {
                          permit: { ...x.permit, [k]: e.target.value },
                        })
                      }
                    />
                  </label>
                ))}
              {x.kind === "ci" && (
                <p>
                  {x.ci.surname} {x.ci.given_name} · {x.ci.ci_series}{" "}
                  {x.ci.ci_number} · {x.ci.issuer}
                </p>
              )}
              {x.kind === "permit" ? (
                <label>
                  Număr permis
                  <input
                    value={x.number}
                    onChange={(e) => update(x.id, { number: e.target.value })}
                  />
                </label>
              ) : (
                <label>
                  Expiră la
                  <input
                    type="date"
                    value={x.expires}
                    onChange={(e) =>
                      update(x.id, { expires: e.target.value, checked: false })
                    }
                  />
                </label>
              )}
              {x.kind === "medical" && (!x.expires || x.expires < date()) && (
                <p role="alert">
                  {x.expires
                    ? "Fișa medicală este expirată."
                    : "Completează data expirării de pe act."}
                </p>
              )}
              <button
                type="button"
                disabled={
                  !x.kind ||
                  busy ||
                  (x.kind === "medical" &&
                    (!x.checked ||
                      x.medicalWarning ||
                      !x.expires ||
                      x.expires < date()))
                }
                onClick={() => apply(x)}
              >
                Am verificat · preia în fișă
              </button>
            </>
          )}
          <button type="button" onClick={() => update(x.id)}>
            Elimină
          </button>
        </section>
      ))}
    </details>
  );
}
export function Inspector({
  d,
  edit,
  minutes,
}: {
  d: Data;
  edit?: (s: Row) => void;
  minutes: Map<string, number>;
}) {
  const [open, toggle] = useState(false);
  if (!open)
    return <button onClick={() => toggle(true)}>Verifică dosarele</button>;
  const today = date(),
    issues = new Map<string, string[]>();
  const active = d.students.filter((s) => !s.archived);
  const ids = new Map(d.identities.map((i) => [i.student_id, i]));
  const seen = new Map<string, string>();
  const add = (id: string, msg: string) => {
    const a = issues.get(id) || [];
    if (!a.includes(msg)) a.push(msg);
    issues.set(id, a);
  };
  const papers = new Map(
    d.documents.map((x) => [x.student_id + ":" + x.kind, x]),
  );
  const contracts = new Set(
    d.series.filter((x) => x.kind === "contract").map((x) => x.id),
  );
  const issued = new Set(
    d.printed
      .filter((x) => contracts.has(x.series_id))
      .map((x) => x.student_id),
  );
  const groups = new Map((d.cohorts || []).map((g) => [g.id, g]));
  const counts = new Map<string, number>();
  for (const s of active)
    counts.set(s.cohort_id, (counts.get(s.cohort_id) || 0) + 1);
  const byStudent = new Map(active.map((s) => [s.id, s]));
  const groupIssues = (d.cohorts || []).flatMap((g) => {
    const issues = [];
    if ((counts.get(g.id) || 0) > g.capacity)
      issues.push("Capacitate depășită");
    if (
      g.starts > g.ends ||
      g.starts < g.series_start ||
      (g.series_end && g.ends > g.series_end)
    )
      issues.push("Perioada grupei nu corespunde seriei");
    if (!g.teacher) issues.push("Profesor de legislație necompletat");
    if (!counts.has(g.id)) issues.push("Niciun elev activ");
    return issues.map((msg) => g.name + " · seria " + g.series + " · " + msg);
  });
  const distances = new Map<string, number>();
  const schedule = new Map<string, Row>();
  for (const l of [...d.lessons]
    .filter((l) => ["done", "active", "planned"].includes(l.status))
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))) {
    const g = groups.get(byStudent.get(l.student_id)?.cohort_id);
    const start = l.actual_start || l.starts_at,
      end = l.actual_end || l.ends_at;
    if (!(Date.parse(end) > Date.parse(start)))
      add(l.student_id, "Durată invalidă la ședință");
    const day = new Date(start).toLocaleDateString("sv-SE", {
      timeZone: "Europe/Bucharest",
    });
    if (g && (day < g.starts || day > g.ends))
      add(l.student_id, "Ședință în afara perioadei grupei · " + day);
    if (
      l.status === "done" &&
      (l.km_start == null || l.km_end == null || l.km_end < l.km_start)
    )
      add(l.student_id, "Kilometraj lipsă sau inversat · " + day);
    if (l.status === "done" && l.km_start != null && l.km_end != null)
      distances.set(
        l.student_id,
        (distances.get(l.student_id) || 0) + Math.max(0, l.km_end - l.km_start),
      );
    for (const k of ["instructor_id", "student_id", "vehicle_id"]) {
      if (!l[k]) continue;
      const key = k + l[k],
        prev = schedule.get(key);
      if (prev && Date.parse(prev.ends_at) > Date.parse(l.starts_at)) {
        for (const x of [prev, l])
          add(
            x.student_id,
            "Ședințe suprapuse · " +
              (
                {
                  instructor_id: "instructor",
                  student_id: "elev",
                  vehicle_id: "vehicul",
                } as Row
              )[k],
          );
      }
      if (!prev || Date.parse(prev.ends_at) < Date.parse(l.ends_at))
        schedule.set(key, l);
    }
  }
  for (const s of active) {
    const id = s.id,
      x = ids.get(id),
      flag = (msg: string) => add(id, msg);
    const group = groups.get(s.cohort_id);
    if (!group) flag("Grupă nealocată sau indisponibilă");
    else if (group.category !== s.category)
      flag("Categoria diferă de grupa " + group.name);
    if (!x?.details?.ren) flag("Număr REN lipsă");
    if (x?.cnp && !validCnp(x.cnp)) flag("CNP nevalid");
    if (x?.issued_on && x.expires_on && x.issued_on > x.expires_on)
      flag("Date CI inversate");
    if (
      papers.get(id + ":medical")?.verified &&
      !papers.get(id + ":medical")?.expires_on
    )
      flag("Fișă medicală fără dată de expirare");
    if (!x?.cnp) flag("CNP lipsă");
    else {
      const key = x.cnp + ":" + s.category,
        other = seen.get(key);
      if (other) {
        flag("CNP duplicat în categorie");
        add(other, "CNP duplicat în categorie");
      }
      seen.set(key, id);
    }
    if (
      !x?.address ||
      !x?.ci_series ||
      !x?.ci_number ||
      !x?.issued_on ||
      !x?.issuer ||
      !x?.expires_on
    )
      flag("Identitate incompletă");
    if (x?.expires_on && x.expires_on < today) flag("CI expirată");
    if (!issued.has(id)) flag("Contract neemis");
    else if (!x?.details?.contractDate || !x.details.price)
      flag("Verifică data și tariful contractului");
    for (const k of Object.keys(docs)) {
      const p = papers.get(id + ":" + k);
      if (p?.expires_on && p.expires_on < today) flag(docs[k] + " · expirat");
      else if (!p?.verified) flag(docs[k] + " · neverificat");
      else if (p.expires_on && p.expires_on <= date(30))
        flag(docs[k] + " · expiră " + p.expires_on);
    }
    const remaining = s.target_minutes - (minutes.get(id) || 0);
    if (remaining > 0)
      flag(
        "Practică rămasă · " +
          Math.floor(remaining / 60) +
          " h " +
          (remaining % 60) +
          " min",
      );
    const km = Number(x?.details?.targetKm) - (distances.get(id) || 0);
    if (km > 0) flag(km + " km rămași");
  }
  const list = active.filter((s) => issues.has(s.id));
  return (
    <section className="folderTool">
      <button onClick={() => toggle(false)}>Închide verificarea</button>
      <h3>
        Inspector de dosare · Control intern ARR · {list.length} din{" "}
        {active.length} de verificat
      </h3>
      <p>
        Toate înscrierile active. Kilometrii sunt verificați doar când ai
        completat pragul în fișă. Verificarea este orientativă.
      </p>
      <p>Nu se transmit date către ARR. Verifică separat cerințele oficiale.</p>
      <details open={groupIssues.length > 0}>
        <summary>Grupe și serii · {groupIssues.length} observații</summary>
        <ul>
          {groupIssues.map((msg, i) => (
            <li key={i}>{msg}</li>
          ))}
        </ul>
      </details>
      {list.map((s) => (
        <details key={s.id}>
          <summary>
            {s.surname} {s.given_name} · {s.category} ·{" "}
            {issues.get(s.id)!.length} observații
          </summary>
          <ul>
            {issues.get(s.id)!.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          {edit && <button onClick={() => edit(s)}>Corectează fișa</button>}
        </details>
      ))}
    </section>
  );
}
