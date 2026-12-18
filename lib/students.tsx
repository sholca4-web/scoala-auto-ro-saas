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
  "Caietul cursantului",
  "Fișa de pregătire teoretică",
  "Cerere de înscriere la curs",
  "Declarație pe propria răspundere",
  "Adeverință",
  "Fișa de școlarizare",
  "Formular personalizat",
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
