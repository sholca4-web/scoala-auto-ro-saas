import { available, checkClass } from "./categories";
import { saveCopy, CopyDraft } from "./ci-copy";
import { Scan } from "./ocr";
import { Data, Row, Op, docs, date, uid, stages, names } from "./data";
import { Form } from "./forms";
export const full = (s?: Row) =>
  s ? [s.given_name, s.surname].join(" ") : "—";
export const options = (a: string[]) =>
  Object.fromEntries(a.map((x) => [x, x]));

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
  afterSave?: (id: string) => void,
  group?: Row,
): Form {
  const ident = d.identities.find((x) => x.student_id === s?.id);
  const id = s?.id || uid();
  const draft: CopyDraft = { student: id, school: d.schools[0]?.school_id };
  const fields: Row = {
    given_name: ["Prenume"],
    surname: ["Nume"],
    registration: ["Nr. intern elev"],
    cohort_id: [
      "Serie și grupă",
      Object.fromEntries(
        (d.cohorts || []).map((g) => [
          g.id,
          g.year +
            " • " +
            g.series +
            " / " +
            g.name +
            " • " +
            g.category +
            " • " +
            g.starts +
            " – " +
            g.ends,
        ]),
      ),
      true,
    ],
    category: ["Categorie", options(available(d, s?.category))],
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
  const details: Row = {
    previous: ["Nume anterior"],
    father: ["Prenume tată"],
    mother: ["Prenume mamă"],
    sex: ["Sex", options(["M", "F"])],
    birth: ["Data nașterii", "date"],
    birthCountry: ["Țara nașterii"],
    birthCounty: ["Județ naștere"],
    birthCity: ["Localitate naștere"],
    citizenship: ["Cetățenie"],
    idType: ["Tip act"],
    county: ["Județ / sector"],
    city: ["Localitate"],
    street: ["Stradă"],
    house: ["Nr."],
    block: ["Bloc"],
    stairs: ["Scara"],
    floor: ["Etaj"],
    flat: ["Apartament"],
    country: ["Țara domiciliului"],
    studies: ["Studii"],
    job: ["Ocupație"],
    work: ["Loc de muncă"],
    workPhone: ["Telefon serviciu"],
    reason: [
      "Motivul emiterii",
      options(["Obținere permis", "Adăugare categorie", "Permis nou"]),
    ],
    license: ["Permis", options(["Nu am posedat", "Anulat", "Dețin permis"])],
    prior: ["Categorii deținute"],
    permitNo: ["Nr. permis"],
    permitBy: ["Eliberat de"],
    permitDate: ["Data permisului", "date"],
    cancelYear: ["An anulare", "number"],
    ren: ["Nr. Registrul Electronic Național"],
    registerDate: ["Data completării registrului", "date"],
    contractDate: ["Data contractului", "date"],
    addNo: ["Act adițional nr."],
    addDate: ["Data actului", "date"],
    price: ["Tarif contract (lei)", "number"],
    parts: ["Nr. rate", "number"],
    fuel: ["Carburant", options(["inclus", "neinclus"])],
    weeks: ["Durata minimă (săptămâni)", "number"],
    testDate: ["Test legislație • data", "date"],
    points: ["Răspunsuri corecte", "number"],
    practical: ["Evaluare practică • puncte", "number"],
    examDate: ["Data examenului", "date"],
    examCounty: ["Județ examinare"],
    instructorCert: ["Atestat instructor / valabilitate"],
    teacherCert: ["Atestat profesor / valabilitate"],
    graduationDate: ["Data eliberării certificatului", "date"],
  };
  return {
    afterSave: afterSave ? () => afterSave(id) : undefined,
    sections: {
      given_name: "Elev și înscriere",
      cnp: "Act de identitate și contact",
      previous: "Date personale",
      county: "Domiciliu",
      reason: "Permis de conducere",
      ren: "Registru, contract și evaluări",
      medical: "Verificarea dosarului",
    },
    onField: (form, k, value) => {
      const g = d.cohorts?.find((x) => x.id === value);
      if (k === "cohort_id" && g) {
        (form.elements.namedItem("category") as HTMLSelectElement).value =
          g.category;
        (form.elements.namedItem("instructor_id") as HTMLSelectElement).value =
          g.instructor_id || "";
      }
    },
    extra: <Scan draft={draft} existingStudent={!!s} />,
    title: s ? "Fișă elev" : "Elev nou",
    initial: {
      target_minutes: 1800,
      studentKey: id,
      status: "inscris",
      category: available(d).includes("B") ? "B" : available(d)[0],
      course_type: "Standard",
      registration: String(
        1 +
          d.students.reduce(
            (max, x) =>
              /^\d+$/.test(x.registration) &&
              Number.isSafeInteger(+x.registration)
                ? Math.max(max, +x.registration)
                : max,
            0,
          ),
      ),
      cohort_id: group?.id,
      ...(group
        ? { category: group.category, instructor_id: group.instructor_id }
        : {}),
      idType: "CI",
      ...(!s ? { contractDate: date() } : {}),
      ...s,
      ...ident,
      ...ident?.details,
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
        Object.entries(details).map(([k, [label, type]]) => [
          k,
          [label, type || "text", true],
        ]),
      ),
      ...Object.fromEntries(
        Object.keys(docs).flatMap((k) => [
          [k, [docs[k], "checkbox", true]],
          [k + "Date", ["Expirare • " + docs[k], "date", true]],
        ]),
      ),
    },
    submit: async (v) => {
      if (s?.category !== v.category || s?.instructor_id !== v.instructor_id)
        checkClass(d, v);
      if (v.cnp && !/^[1-9]\d{12}$/.test(v.cnp))
        throw Error("CNP invalid. Sunt necesare 13 cifre.");
      if (
        d.students.some((x) => x.id !== id && x.registration === v.registration)
      )
        throw Error("Număr de înregistrare deja folosit");
      const g = d.cohorts?.find((x) => x.id === v.cohort_id);
      if (
        g &&
        (g.category !== v.category ||
          d.students.filter(
            (x) => !x.archived && x.id !== id && x.cohort_id === g.id,
          ).length >= g.capacity)
      )
        throw Error("Verifică grupa, categoria și locurile disponibile.");
      if (v.expires_on && v.issued_on && v.expires_on < v.issued_on)
        throw Error("Verifică valabilitatea actului.");
      if (
        !v.address ||
        (v.address === ident?.address &&
          [
            "county",
            "city",
            "street",
            "house",
            "block",
            "stairs",
            "floor",
            "flat",
          ].some((k) => v[k] !== (ident?.details?.[k] ?? null)))
      )
        v.address =
          [
            v.county,
            v.city,
            v.street,
            v.house,
            v.block,
            v.stairs,
            v.floor,
            v.flat,
          ]
            .filter(Boolean)
            .join(", ") || null;
      const pick = (map: Row) =>
        Object.fromEntries(Object.keys(map).map((k) => [k, v[k]]));
      if (draft.photo && draft.cnp && draft.cnp !== v.cnp)
        throw Error("CNP modificat. Verifică și reatașează copia corectă.");
      await save(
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
            details: pick(details),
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
      if (draft.photo)
        try {
          await saveCopy(draft);
        } catch (e: any) {
          alert(
            "Fișa a fost trimisă spre salvare, dar copia CI nu a fost atașată. " +
              e.message,
          );
        }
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
