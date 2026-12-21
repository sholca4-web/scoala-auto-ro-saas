import { useEffect, useState } from "react";
import type { Data, Row } from "./data";
import { db } from "./session";
import type { Form } from "./forms";

const tariffs: Record<string, number[]> = {
  Starter: [2, 3, 99],
  Business: [5, 10, 199],
  Premium: [15, 25, 349],
};
export function subscription(l: Row, reload: () => Promise<any>): Form {
  return {
    title: "Abonament",
    initial: l,
    fields: {
      plan_name: [
        "Plan",
        Object.fromEntries(
          [...Object.keys(tariffs), "Enterprise", "Personalizat"].map((k) => [
            k,
            k,
          ]),
        ),
      ],
      cycle_months: ["Perioadă", { 1: "Lunar", 12: "Anual" }],
      monthly_ron: ["Tarif lunar (lei)", "number"],
      max_instructors: ["Instructori", "number"],
      max_vehicles: ["Vehicule", "number"],
    },
    onField: (form, k, v) => {
      if (k !== "plan_name" || !tariffs[v]) return;
      ["max_instructors", "max_vehicles", "monthly_ron"].forEach((key, i) => {
        (form.elements.namedItem(key) as HTMLInputElement).value = String(
          tariffs[v][i],
        );
      });
    },
    extra: (
      <p>
        Poți modifica tariful și limitele. Perioada anuală include 12 tarife
        lunare. Încasările se înregistrează manual. Schimbarea planului
        păstrează data expirării.
      </p>
    ),
    submit: async (v) => {
      const { error } = await db!
        .from("licenses")
        .update({ ...v, cycle_months: Number(v.cycle_months) })
        .eq("school_id", l.school_id)
        .select("school_id")
        .single();
      if (error) throw error;
      await reload();
    },
  };
}
export function renew(l: Row) {
  const start = new Date(Math.max(Date.now(), Date.parse(l.expires_at))),
    day = start.getUTCDate();
  start.setUTCDate(1);
  start.setUTCMonth(start.getUTCMonth() + Number(l.cycle_months || 1));
  start.setUTCDate(
    Math.min(
      day,
      new Date(
        Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0),
      ).getUTCDate(),
    ),
  );
  return start.toISOString();
}
const mb = (bytes: number) =>
  (bytes / 1000000).toLocaleString("ro-RO", { maximumFractionDigits: 2 }) +
  " MB";
function Meter({
  title,
  bytes,
  max,
}: {
  title: string;
  bytes: number;
  max: number;
}) {
  const pct = (100 * bytes) / max;
  const level = [95, 85, 70].find((n) => pct >= n);
  return (
    <div>
      <h3>
        {title} · {mb(bytes)} / {mb(max)}
      </h3>
      <progress
        style={{ width: "100%", accentColor: level ? "#d44226" : "#259f7d" }}
        value={Math.min(pct, 100)}
        max={100}
      />
      <p role={level ? "alert" : undefined}>
        {pct.toFixed(1)}%{" "}
        {level &&
          " · Prag atins " + level + "%. Verifică resursele în Supabase."}
      </p>
    </div>
  );
}
export function Usage({ d }: { d: Data }) {
  const [stats, set] = useState<Row>(),
    [error, msg] = useState("");
  async function refresh() {
    if (!db) return;
    const { data, error } = await db.rpc("business_stats");
    if (error) msg(error.message);
    else {
      const usage = await db.rpc("activity_month");
      const metrics = Object.fromEntries(
        (usage.data || []).map((v: Row) => [v.school_id, v]),
      );
      set({
        ...data,
        schools: data.schools.map((v: Row) => ({ ...v, ...metrics[v.id] })),
      });
      msg(usage.error?.message || "");
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  return (
    <section>
      <header>
        <h2>Resurse și copii de siguranță</h2>
        <button className="secondary" onClick={refresh}>
          Actualizează
        </button>
      </header>
      {error && <p role="alert">{error}</p>}
      {stats && (
        <>
          <p>
            Estimări față de limitele Supabase Free. Verifică traficul și
            facturarea în Supabase.
          </p>
          <Meter title="Baza de date" bytes={stats.database} max={500000000} />
          <Meter title="Fișiere" bytes={stats.storage} max={1000000000} />
          <h3>Copii zilnice · {stats.days} zile disponibile</h3>
          <p>
            Ultima copie a elevilor în aceeași bază de date ·{" "}
            {stats.backup || "indisponibilă"}. Fișierele private și
            autentificarea sunt separate.
          </p>
          {(!stats.backup ||
            Date.now() - Date.parse(stats.backup) > 48 * 3600000) && (
            <p role="alert">Verifică programarea copiilor de siguranță.</p>
          )}
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {[
                    "Școală",
                    "Elevi",
                    "Ședințe",
                    "Documente",
                    "Copii CI",
                    "Spațiu CI",
                    "Autori · 30 zile",
                    "Operațiuni · 30 zile",
                    "Ultima modificare",
                  ].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stats.schools.map((x: Row) => (
                  <tr key={x.id}>
                    {[
                      d.schools.find((s) => s.school_id === x.id)?.name,
                      x.students,
                      x.lessons,
                      x.documents,
                      x.files,
                      mb(x.bytes),
                      x.actors ?? 0,
                      x.edits ?? 0,
                      x.last_change
                        ? new Date(x.last_change).toLocaleDateString("ro-RO")
                        : "—",
                    ].map((v, i) => (
                      <td key={i}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
