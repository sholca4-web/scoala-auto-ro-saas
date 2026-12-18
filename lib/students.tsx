import { Scan } from "./ocr";
import { Data, Row, Op, docs, date, uid, stages, names } from "./data";
import { Form } from "./forms";
export const full = (s?: Row) =>
  s ? [s.given_name, s.surname].join(" ") : "—";
export const options = (a: string[]) =>
  Object.fromEntries(a.map((x) => [x, x]));
export const categories = options(["A", "B", "C", "CE", "D"]);
export const complete = (d: Data, id: string) =>
  Object.keys(docs).every((k) =>
    d.documents.some(
      (x) =>
        x.student_id === id &&
        x.kind === k &&
        x.verified &&
        (!x.expires_on || x.expires_on >= date()),
    ),
  );
export function studentForm(
  d: Data,
  save: (...ops: Op[]) => any,
  instructors: Row,
  s?: Row,
): Form {
  const ident = d.identities.find((x) => x.student_id === s?.id);
  const id = s?.id || uid();
  const fields: Row = {
    given_name: ["Prenume"],
    surname: ["Nume"],
    registration: ["Nr. înregistrare"],
    category: ["Categorie", categories],
    course_type: ["Tip curs"],
    instructor_id: ["Instructor", instructors, true],
    phone: ["Telefon", "tel", true],
    status: ["Etapă", Object.fromEntries(stages.map((k, i) => [k, names[i]]))],
    target_minutes: ["Minute necesare", "number"],
    portal_id: ["UUID cont elev", "text", true],
  };
  const ci = {
    cnp: ["CNP", "text", true],
    address: ["Adresă", "text", true],
    email: ["E-mail", "email", true],
    ci_series: ["Serie CI", "text", true],
    ci_number: ["Număr CI", "text", true],
    issuer: ["Emis de", "text", true],
    issued_on: ["Data emiterii", "date", true],
    expires_on: ["Expirare CI", "date", true],
  };
  return {
    extra: <Scan />,
    title: s ? "Fișă elev" : "Elev nou",
    initial: {
      target_minutes: 1800,
      status: "inscris",
      category: "B",
      course_type: "Standard",
      registration: String(d.students.length + 1),
      ...s,
      ...ident,
      ...Object.fromEntries(
        d.documents
          .filter((x) => x.student_id === id)
          .flatMap((x) => [
            [x.kind, x.verified],
            [x.kind + "Date", x.expires_on],
          ]),
      ),
    },
    fields: {
      ...fields,
      ...ci,
      ...Object.fromEntries(
        Object.keys(docs).flatMap((k) => [
          [k, [docs[k], "checkbox", true]],
          [k + "Date", ["Expirare • " + docs[k], "date", true]],
        ]),
      ),
    },
    submit: (v) => {
      if (v.cnp && !/^[1-9]\d{12}$/.test(v.cnp))
        throw Error("CNP invalid. Sunt necesare 13 cifre.");
      if (
        d.students.some((x) => x.id !== id && x.registration === v.registration)
      )
        throw Error("Număr de înregistrare deja folosit");
      const pick = (map: Row) =>
        Object.fromEntries(Object.keys(map).map((k) => [k, v[k]]));
      return save(
        {
          table: "students",
          edit: !!s,
          row: { id, revision: s?.revision, ...pick(fields) },
        },
        {
          table: "identities",
          edit: !!ident,
          row: {
            id: ident?.id || uid(),
            revision: ident?.revision,
            student_id: id,
            ...pick(ci),
          },
        },
        ...Object.keys(docs).map((kind) => {
          const x = d.documents.find(
            (x) => x.student_id === id && x.kind === kind,
          );
          return {
            table: "documents",
            edit: !!x,
            row: {
              id: x?.id || uid(),
              revision: x?.revision,
              student_id: id,
              kind,
              verified: v[kind],
              expires_on: v[kind + "Date"],
            },
          };
        }),
      );
    },
  };
}
export const papers = [
  "Contract de școlarizare",
  "Fișa elevului",
  "Fișa de pregătire practică",
  "Cerere de înscriere la examen",
  "Acord GDPR",
  "Chitanță",
  "Copertă dosar",
];
export function missing(d: Data, s: Row) {
  const x = d.identities.find((r) => r.student_id === s.id) || {};
  return [
    !x.cnp && "CNP",
    !x.address && "adresă",
    (!x.ci_series ||
      !x.ci_number ||
      !x.issuer ||
      !x.issued_on ||
      !x.expires_on ||
      x.expires_on < date()) &&
      "CI incompletă sau expirată",
    !complete(d, s.id) && "acte lipsă sau expirate",
  ]
    .filter(Boolean)
    .join(", ");
}
export function Print({
  d,
  ids,
  types,
}: {
  d: Data;
  ids: string[];
  types: string[];
}) {
  const school = d.schools[0];
  return (
    <div className="print">
      {ids.flatMap((id) =>
        types.flatMap((t) => {
          const s = d.students.find((x) => x.id === id)!,
            x = d.identities.find((r) => r.student_id === id) || {};
          const numbered = (kind: string, payment?: Row) => {
            const entry = d.printed.find(
              (r) =>
                r.student_id === id &&
                (!payment || r.payment_id === payment.id) &&
                d.series.some((z) => z.id === r.series_id && z.kind === kind),
            );
            return entry?.number
              ? d.series.find((z) => z.id === entry.series_id)?.prefix +
                  " " +
                  entry.number
              : "Ciornă";
          };
          return (
            t === papers[5]
              ? d.payments.filter((y) => y.student_id === id)
              : [null]
          ).map((p) => (
            <article key={id + t + p?.id}>
              {school.logo_path && <img height="60" src={school.logo_path} />}
              <b>
                {school.name} · CUI {school.cui} · ARR {school.arr_number}
              </b>
              <p>{school.address}</p>
              <h1>
                {t}{" "}
                {p
                  ? numbered("chitanta", p)
                  : t === papers[0]
                    ? numbered("contract")
                    : ""}
              </h1>
              <p>
                Înregistrare {s.registration} • Categoria {s.category} •{" "}
                {s.course_type}
              </p>
              <h2>{full(s)}</h2>
              {t !== papers[6] && (
                <>
                  <p>
                    CNP {x.cnp} • CI {x.ci_series} {x.ci_number}, emisă de{" "}
                    {x.issuer} la {x.issued_on}, valabilă până la {x.expires_on}
                  </p>
                  <p>
                    {x.address} • {s.phone} • {x.email}
                  </p>
                </>
              )}
              {t === papers[0] && (
                <p>
                  {school.contract_text ||
                    "Model de lucru. Școala asigură pregătirea teoretică și practică pentru categoria indicată. Elevul se obligă să respecte programul convenit și să achite tarifele înscrise în anexă."}{" "}
                  Total contractat{" "}
                  {d.charges
                    .filter((y) => y.student_id === id)
                    .reduce((a, b) => a + Number(b.amount), 0)}{" "}
                  lei.
                </p>
              )}
              {t === papers[1] &&
                Object.entries(docs).map(([k, label]) => {
                  const doc = d.documents.find(
                    (y) => y.student_id === id && y.kind === k,
                  );
                  return (
                    <p key={k}>
                      {label} — {doc?.verified ? "verificat" : "lipsă"}{" "}
                      {doc?.expires_on}
                    </p>
                  );
                })}
              {t === papers[2] && (
                <table>
                  <thead>
                    <tr>
                      {[
                        "Data și ora",
                        "Minute",
                        "Km",
                        "Manevre",
                        "Elev",
                        "Instructor",
                      ].map((a) => (
                        <th key={a}>{a}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {d.lessons
                      .filter((y) => y.student_id === id)
                      .map((l) => (
                        <tr key={l.id}>
                          <td>{new Date(l.starts_at).toLocaleString("ro")}</td>
                          <td>
                            {Math.round(
                              (Date.parse(l.actual_end || l.ends_at) -
                                Date.parse(l.actual_start || l.starts_at)) /
                                60000,
                            )}
                          </td>
                          <td>
                            {l.km_start}–{l.km_end}
                          </td>
                          <td>
                            {l.maneuvers?.join(", ")} {l.status}
                          </td>
                          {[
                            l.student_signature_path,
                            l.instructor_signature_path,
                          ].map((src, i) => (
                            <td key={i}>
                              {src && <img width="80" src={src} />}
                            </td>
                          ))}
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
              {t === papers[3] && (
                <p>
                  Solicit înscrierea la examenul pentru obținerea permisului de
                  conducere, categoria {s.category}. Model orientativ pentru
                  DRPCIV.
                </p>
              )}
              {t === papers[4] && (
                <p>
                  Confirm că am primit informarea privind prelucrarea datelor
                  pentru școlarizare. Model de lucru.
                </p>
              )}
              {p && (
                <p>
                  Am primit {p.amount} lei prin {p.method} la{" "}
                  {new Date(p.paid_at).toLocaleDateString("ro")}.
                </p>
              )}
              <footer>
                Data {date()}　　　　 Semnătură elev　　　　 Reprezentant școală{" "}
                {school.stamp_path && (
                  <img width="90" src={school.stamp_path} />
                )}
              </footer>
            </article>
          ));
        }),
      )}
    </div>
  );
}
