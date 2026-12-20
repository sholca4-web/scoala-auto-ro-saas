import { available, checkClass } from "./categories";
import { Row, Data, Op, uid, date } from "./data";
import { useEffect, useRef, useState } from "react";
import { Form } from "./forms";
import SignaturePad from "signature_pad";
import { full, options } from "./students";
export const cancelled = (l: Row) =>
  ["cancelled", "late_cancel"].includes(l.status);
export const labels: Row = {
  planned: "Programată",
  active: "În curs",
  done: "Finalizată",
  cancelled: "Anulată",
  late_cancel: "Anulare <24h",
  interrupted: "Întreruptă",
};
export function booking(
  d: Data,
  day: string,
  save: (...ops: Op[]) => any,
): Form {
  return {
    title: "Programează ședință",
    fields: {
      student_id: [
        "Elev",
        Object.fromEntries(
          d.students
            .filter(
              (s) =>
                !s.archived &&
                s.instructor_id &&
                available(d).includes(s.category) &&
                d.instructors
                  .find((i) => i.id === s.instructor_id)
                  ?.categories?.includes(s.category) !== false,
            )
            .map((s) => [s.id, full(s) + " · " + s.category]),
        ),
      ],
      vehicle_id: [
        "Vehicul",
        Object.fromEntries(
          d.vehicles
            .filter((v) => v.slot && available(d).includes(v.category))
            .map((v) => [v.id, v.plate + " · " + v.category]),
        ),
      ],
      start: ["Data și ora", "datetime-local"],
      minutes: ["Durată în minute", "number"],
      weeks: ["Număr de săptămâni", "number"],
    },
    onField: (form, key, value) => {
      if (key !== "student_id") return;
      const s = d.students.find((x) => x.id === value);
      const list = form.elements.namedItem("vehicle_id") as HTMLSelectElement;
      for (const opt of Array.from(list.options)) {
        const disabled =
          !!s &&
          !!opt.value &&
          (!d.vehicles.some(
            (v) => v.id === opt.value && v.category === s.category,
          ) ||
            !d.assignments.some(
              (a) =>
                a.vehicle_id === opt.value &&
                a.instructor_id === s.instructor_id,
            ));
        opt.hidden = opt.disabled = disabled;
        if (disabled && opt.selected) list.value = "";
      }
    },
    initial: { start: day + "T09:00", minutes: 90, weeks: 1 },
    submit: ({ student_id, vehicle_id, start, minutes, weeks }) => {
      const s = d.students.find((x) => x.id === student_id)!,
        v = d.vehicles.find((x) => x.id === vehicle_id)!,
        instructor_id = s.instructor_id,
        recurrence_id = uid();
      checkClass(d, s);
      if (s.category !== v.category)
        throw Error("Alege un vehicul din categoria " + s.category);
      if (
        !d.assignments.some(
          (a) =>
            a.vehicle_id === vehicle_id && a.instructor_id === instructor_id,
        )
      )
        throw Error("Vehicul nealocat instructorului");
      if (
        !Number.isInteger(weeks) ||
        weeks < 1 ||
        weeks > 52 ||
        minutes < 1 ||
        minutes > 720
      )
        throw Error("Verifică durata și numărul de săptămâni");
      return save(
        ...Array.from({ length: weeks }, (_, i) => {
          const a = new Date(start);
          a.setDate(a.getDate() + 7 * i);
          const b = new Date(+a + minutes * 60000),
            day = b.toLocaleDateString("sv-SE", {
              timeZone: "Europe/Bucharest",
            });
          if (v.itp < day || v.rca < day)
            throw Error("ITP sau RCA expirat la " + day);
          const buffer = d.schools[0].buffer_minutes * 60000;
          if (
            d.lessons.some(
              (l) =>
                !cancelled(l) &&
                (l.instructor_id === instructor_id ||
                  l.vehicle_id === vehicle_id ||
                  l.student_id === student_id) &&
                Date.parse(l.starts_at) < +b + buffer &&
                Date.parse(l.ends_at) + buffer > +a,
            )
          )
            throw Error("Interval ocupat la " + day + " (inclusiv pauza)");
          return {
            table: "lessons",
            row: {
              student_id,
              vehicle_id,
              instructor_id,
              id: uid(),
              starts_at: a.toISOString(),
              ends_at: b.toISOString(),
              recurrence_id,
              status: "planned",
            },
          };
        }),
      );
    },
  };
}
function Pad({
  title,
  store,
}: {
  title: string;
  store: (v: SignaturePad) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    p = useRef<SignaturePad | null>(null);
  useEffect(() => {
    const pad = (p.current = new SignaturePad(ref.current!));
    store(pad);
    return () => pad.off();
  }, []);
  return (
    <div>
      {title}
      <canvas ref={ref} width={280} height={95} />
      <button
        type="button"
        onClick={() => {
          p.current?.clear();
        }}
      >
        Șterge
      </button>
    </div>
  );
}
function Timer({ start }: { start: string }) {
  const [now, set] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <h2>
      {new Date(Math.max(0, now - Date.parse(start)))
        .toISOString()
        .slice(11, 19)}
    </h2>
  );
}
export function drive(d: Data, l: Row, save: (...ops: Op[]) => any): Form {
  const active = l.status === "active",
    v = d.vehicles.find((v) => v.id === l.vehicle_id)!,
    maneuvers = [
      "Parcare",
      "Pornire în rampă",
      "Întoarcere",
      "Depășire",
      "Mers înapoi",
    ];
  let a: SignaturePad, b: SignaturePad;
  return {
    title: full(d.students.find((s) => s.id === l.student_id)),
    initial: {
      km_start: v.km,
      km_end: l.km_start,
      status: active ? "Finalizare" : "Pornire",
    },
    fields: active
      ? {
          status: [
            "Acțiune",
            options([
              "Finalizare",
              "Întreruptă • meteo",
              "Întreruptă • tehnic",
            ]),
          ],
          km_end: ["Km sosire", "number"],
          notes: ["Observații", "text", true],
          ...Object.fromEntries(
            maneuvers.map((k) => [k, [k, "checkbox", true]]),
          ),
        }
      : {
          status: [
            "Acțiune",
            options(["Pornire", "Anulare", "Anulare elev sub 24h"]),
          ],
          km_start: ["Km plecare", "number"],
        },
    extra: active ? (
      <>
        <Timer start={l.actual_start} />
        <div className="fields">
          <Pad title="Elev" store={(x) => (a = x)} />
          <Pad title="Instructor" store={(x) => (b = x)} />
        </div>
      </>
    ) : null,
    submit: (x) => {
      const edit = (r: Row) => ({
        table: "lessons",
        edit: true,
        row: { id: l.id, revision: l.revision, ...r },
      });
      const now = new Date().toISOString();
      if (!active) {
        if (
          x.status === "Pornire" &&
          (x.km_start < v.km || v.rca < date() || v.itp < date())
        )
          throw Error("Verifică kilometrajul, RCA și ITP");
        return save(
          edit(
            x.status === "Pornire"
              ? { actual_start: now, status: "active", km_start: x.km_start }
              : {
                  status: x.status === "Anulare" ? "cancelled" : "late_cancel",
                },
          ),
        );
      }
      if (x.km_end < l.km_start) throw Error("Kilometraj invalid");
      if (x.status === "Finalizare" && (!a || !b || a.isEmpty() || b.isEmpty()))
        throw Error("Sunt necesare ambele semnături");
      return save(
        edit({
          status: x.status === "Finalizare" ? "done" : "interrupted",
          reason: x.status,
          km_end: x.km_end,
          actual_end: now,
          notes: x.notes,
          maneuvers: maneuvers.filter((k) => x[k]),
          student_signature_path: a?.toDataURL(),
          instructor_signature_path: b?.toDataURL(),
        }),
        {
          table: "trips",
          row: {
            id: uid(),
            vehicle_id: v.id,
            instructor_id: l.instructor_id,
            departed_at: l.actual_start,
            km_start: l.km_start,
            km_end: x.km_end,
          },
        },
      );
    },
  };
}
