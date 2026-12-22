import { Paper, Download } from "./paper";
import { scanned, fillScan } from "./scans";
import { Dimensions } from "./dimensions";
import { useState, useRef } from "react";
import { Data, Row } from "./data";
import { full, missing } from "./students";
import { days, subjects, groupPapers } from "./groups";
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const cells = (arr: any[]) => arr.map((x, i) => <td key={i}>{x}</td>);
const rows = (n: number, m: number) =>
  range(n).map((i) => <tr key={i}>{cells(range(m).map(() => ""))}</tr>);
const dt = (s?: string) =>
  s ? s.slice(0, 10).split("-").reverse().join(".") : "";
const line = (x: any, w = 20) => (
  <b
    style={{
      display: "inline-block",
      minWidth: w + "mm",
      borderBottom: "1px dotted",
      textAlign: "center",
    }}
  >
    {x ?? " "}
  </b>
);
const box = (checked = false) => (checked ? "☒" : "☐");
const plan = `AM – 2 24 14 2 4 2 2 8 8
A1 a) 3 12 7 1 2 1 1 20 40
A1 b) 3 24 14 2 4 2 2 10 20
A1 c) 4 24 14 2 4 2 2 26 60
A2 d) 3 12 7 1 2 1 1 20 40
A2 e) 3 24 14 2 4 2 2 10 20
A2 f) 4 24 14 2 4 2 2 26 60
A g) 3 12 7 1 2 1 1 20 40
A h) 3 24 14 2 4 2 2 10 20
A i) 4 24 14 2 4 2 2 26 60
B1 – 4 24 14 2 4 2 2 30 300
B – 4 24 14 2 4 2 2 30 300
C1 j) 6 60 15 5 20 2 18 30 200
C j) 7 60 15 5 20 2 18 30 200
C k) 6 50 5 5 20 2 18 36 250
C l) 5 50 5 5 20 2 18 30 200
D1 k) 7 72 14 10 22 6 20 40 250
D k) 8 72 14 10 22 6 20 50 350
D m) 5 46 10 5 15 6 10 25 200
D n) 4 46 10 5 15 6 10 20 150
BE – +1 10 2 1 5 - 2 10 50
C1E – +1 10 2 1 5 - 2 10 100
CE – +2 10 2 1 5 - 2 10 100
D1E – +1 10 2 1 5 - 2 6 60
DE – +2 10 2 1 5 - 2 6 60
TR – 6 54 14 10 10 2 18 36 250
TB – 11 122 14 56 16 6 30 60 600
TV – 11 122 14 56 16 6 30 60 600`;
function Schedule({ g }: { g: Row }) {
  return (
    <>
      <center>
        <b>
          ORARUL
          <br />
          pentru pregătirea teoretică
        </b>
      </center>
      <table data-grid="orar">
        <tbody>
          <tr>
            <th rowSpan={3}>Zilele</th>
            <th colSpan={10}>Disciplina</th>
          </tr>
          <tr>
            {subjects.map((s) => (
              <th key={s} colSpan={2}>
                {s}
              </th>
            ))}
          </tr>
          <tr>
            {cells(range(10).map((i) => (i % 2 ? "La ora" : "De la ora")))}
          </tr>
          {days.map((day, i) => (
            <tr key={day}>
              {cells([
                day,
                ...subjects.flatMap(
                  (_, j) => g.timetable?.["t" + i + j]?.split("-") || ["", ""],
                ),
              ])}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
function Theory() {
  const sub = ["Nr. ore", "Data", "Semnătură profesor"];
  return (
    <>
      <center>
        <b>Pregătirea teoretică</b>
      </center>
      <table data-grid="teorie" className="theoryGrid">
        <tbody>
          <tr>
            {[0, 1, 3].map((i) => (
              <th key={i} colSpan={3}>
                {subjects[i]}
              </th>
            ))}
          </tr>
          <tr>{cells([...sub, ...sub, ...sub])}</tr>
          {rows(7, 9)}
          <tr>
            {cells(["", "", ""])}
            {[0, 1].map((i) => (
              <td key={i} colSpan={3}>
                Total ore ………
              </td>
            ))}
          </tr>
          <tr>
            {cells(["", "", ""])}
            {[2, 4].map((i) => (
              <th key={i} colSpan={3}>
                {subjects[i]}
              </th>
            ))}
          </tr>
          <tr>{cells(["", "", "", ...sub, ...sub])}</tr>
          {rows(14, 9)}
          <tr>
            {cells(["", "", ""])}
            {[0, 1].map((i) => (
              <td key={i} colSpan={3}>
                Total ore ………
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <center>
        <b>Rezultate obținute la testele de verificare a cunoștințelor</b>
      </center>
      <table data-grid="rezultate">
        <tbody>
          <tr>
            {cells(
              Array(2)
                .fill([
                  "Data",
                  "Disciplina",
                  "Punctaj (nota)",
                  "Semnătură profesor",
                ])
                .flat(),
            )}
          </tr>
          {rows(4, 8)}
        </tbody>
      </table>
    </>
  );
}
function record(d: Data, id: string, blank: boolean) {
  const s: Row = blank ? {} : d.students.find((x) => x.id === id) || {},
    c: Row = d.identities.find((x) => x.student_id === s.id) || {},
    a: Row = c.details || {},
    g: Row = d.cohorts?.find((x) => x.id === s.cohort_id) || {},
    h: Row = blank ? {} : d.schools[0] || {},
    b: Row = h.paperwork || {},
    teacher =
      !blank && s.instructor_id
        ? d.members.find((x) => x.user_id === s.instructor_id)?.display_name
        : undefined,
    doc = d.printed.find(
      (x) =>
        x.student_id === s.id &&
        d.series.some((y) => y.id === x.series_id && y.kind === "contract"),
    ),
    num = doc?.number
      ? d.series.find((y) => y.id === doc.series_id)?.prefix + " " + doc.number
      : "",
    name = [s.surname, s.given_name].filter(Boolean).join(" ").toUpperCase();
  return { s, c, a, g, h, b, teacher, num, name };
}
type Model = ReturnType<typeof record>;
function booklet(d: Data, m: Model, recording: string) {
  const { s, c, a, g, h, b, teacher, num, name } = m;
  let minutes = 0;
  const clock = (x: string) =>
    new Date(x).toLocaleTimeString("ro", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Bucharest",
    });
  const entries =
    recording !== "auto"
      ? []
      : d.lessons
          .filter(
            (x) =>
              x.student_id === s.id &&
              ["done", "interrupted"].includes(x.status),
          )
          .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
          .map((x) => {
            const start = x.actual_start || x.starts_at,
              end = x.actual_end || x.ends_at,
              t = Math.round((Date.parse(end) - Date.parse(start)) / 60000);
            minutes += t;
            return [
              new Date(start).toLocaleDateString("ro", {
                timeZone: "Europe/Bucharest",
              }),
              (t / 60).toFixed(2),
              clock(start),
              clock(end),
              x.km_start,
              x.km_end,
              x.km_end != null && x.km_start != null
                ? x.km_end - x.km_start
                : "",
              (minutes / 60).toFixed(2),
              "",
              "",
            ];
          });
  const rowsPerPage = recording === "compact" ? 40 : 20;
  const practice = (offset: number) => (
    <>
      <div className="practiceTitle">
        <b>Evidența efectuării orelor de instruire practică</b>
        <br />
        Categoria {line(s.category, 9)} {line(a.weeks, 9)} săptămâni{" "}
        {line(
          s.target_minutes ? Number((s.target_minutes / 60).toFixed(2)) : "",
          10,
        )}{" "}
        ore
        <br />
        Instructor {line(teacher, 65)}
      </div>
      <table
        data-grid={"practica-" + rowsPerPage}
        className={rowsPerPage === 40 ? "road compactRoad" : "road"}
      >
        <colgroup>
          {[8, 6, 8, 8, 17, 17, 7, 7, 11, 11].map((w, i) => (
            <col key={i} style={{ width: w + "%" }} />
          ))}
        </colgroup>
        <tbody>
          <tr>
            <th rowSpan={2}>Data</th>
            <th rowSpan={2}>Nr. ore efec&shy;tuate</th>
            <th colSpan={2}>Durata</th>
            <th colSpan={3}>Km. parcurși</th>
            <th rowSpan={2}>Ore cumu&shy;late</th>
            <th colSpan={2}>Confirmare</th>
          </tr>
          <tr>
            {cells([
              "De la ora",
              "La ora",
              "Km. plecare",
              "Km. sosire",
              "Km. total",
              "Instructor",
              "Cursant",
            ])}
          </tr>
          {range(rowsPerPage).map((i) => (
            <tr key={i}>{cells(entries[offset + i] || Array(10).fill(""))}</tr>
          ))}
        </tbody>
      </table>
    </>
  );
  const pages = [
    <div className="cover">
      ȘCOALA DE CONDUCĂTORI AUTO
      <br />
      <br />
      {line(h.name, 95)}
      <br />
      Autorizație A.R.R. {line(h.arr_number)} din {line(dt(b.arrDate))}
      <center style={{ marginTop: "39mm" }}>
        <strong style={{ fontSize: "17pt" }}>CAIETUL CURSANTULUI</strong>
        <br />
        <br />
        <b>{name}</b>
        <br />
        <br />
        <br />
        Perioadă școlarizare {line(dt(g.starts))} – {line(dt(g.ends))}
        <br />
        <br />
        Nr. din Registrul Electronic Național {line(a.ren)}
        <br />
        <br />
        Seria {line(g.series)} Grupa {line(g.name)}
      </center>
    </div>,
    <>
      <center>
        <b>Plan de învățământ (extras)</b>
      </center>
      <table data-grid="plan" className="plan">
        <tbody>
          <tr>
            {["Categorii", "Mențiuni", "Durata minimă (săptămâni)"].map((t) => (
              <th key={t} rowSpan={2}>
                <div>{t}</div>
              </th>
            ))}
            <th colSpan={6}>Pregătire teoretică</th>
            <th colSpan={2}>Pregătire practică</th>
          </tr>
          <tr>
            {["Total ore", ...subjects, "Conducere • total ore", "Km."].map(
              (t) => (
                <th key={t}>
                  <div>{t}</div>
                </th>
              ),
            )}
          </tr>
          {plan.split("\n").map((r, i) => (
            <tr key={i}>{cells(r.split(" "))}</tr>
          ))}
        </tbody>
      </table>
      <center>
        ACTE NECESARE PENTRU ÎNTOCMIREA DOSARULUI ÎN VEDEREA PREZENTĂRII LA
        EXAMENUL PENTRU OBȚINEREA PERMISULUI DE CONDUCERE
      </center>
      {[
        "Cerere de înscriere",
        "Actul de identitate, în copie",
        "Permisul de conducere, în copie, după caz",
        "Certificat medical cu mențiunea „apt”",
        "Document de evaluare obligatorie a capacității psihologice, în original",
        "Declarație notarială pe proprie răspundere",
        "Contractul de școlarizare",
        "",
        "",
        "",
      ].map((t, i) => (
        <div style={{ fontSize: "8pt", borderBottom: "1px dotted" }} key={i}>
          {i + 1}. {t}
        </div>
      ))}
    </>,
    <div className="detailsBook">
      <div>
        Școala de conducători auto
        <br />
        {line(h.name, 100)}
        <br />
        Autorizație {line(h.arr_number)} data {line(dt(b.arrDate))}
        <br />
        Adresa {line(h.address, 90)}
        <br />
        Telefon {line(b.phone)} e-mail {line(b.email)}
        <center>
          DIRECTOR
          <br />
          {b.director}
          <br />
          Semnătura ………………… L.S.
        </center>
      </div>
      <div>
        Cursant · Numele {line(s.surname, 70)}
        <br />
        Prenumele {line(s.given_name, 70)}
        <br />
        C.N.P. {line(c.cnp, 65)}
        <br />
        Adresa {line(c.address, 90)}
        <br />
        Telefon {line(s.phone)} e-mail {line(c.email)}
        <br />
        Categoria {line(s.category)}
      </div>
      <div>
        Alte informații
        <br />
        Nr. din Registrul Electronic Național {line(a.ren)}
        <br />
        Nr. și data încheierii contractului de școlarizare {line(num)}{" "}
        {line(dt(a.contractDate))}
        <br />
        Seria {line(g.series)} Grupa {line(g.name)}
      </div>
    </div>,
    <>
      <Schedule g={g} />
      <div className="frame" style={{ minHeight: "19mm" }}>
        Informații utile
      </div>
      {["teoretic", "practic"].map((t, i) => (
        <div className="frame" key={t}>
          <b>Examenul {t} susținut în cadrul școlii de conducători auto</b>
          <br />
          D-ul(na) {line(name, 65)} a absolvit pregătirea{" "}
          {i ? "practică" : "teoretică"} și a obținut la examenul final un număr
          de {line(i ? a.practical : a.points)} pct.
        </div>
      ))}
      <b>Luat la cunoștință rezultat evaluare practică</b>
      <table data-grid="evaluari">
        <tbody>
          <tr>
            {cells(["Cursant " + name, "Instructor auto " + (teacher || "")])}
          </tr>
          <tr>{cells(["Semnătura ……………", "Semnătura ……………"])}</tr>
          <tr>
            {cells([
              "Managerul activității școlii de conducători auto",
              "Director",
            ])}
          </tr>
          <tr>{cells([b.manager, b.director])}</tr>
          <tr>{cells(["Semnătura ……………", "Semnătura …………… L.S."])}</tr>
        </tbody>
      </table>
    </>,
    <Theory />,
    practice(0),
    rowsPerPage === 40 ? <></> : practice(rowsPerPage),
  ];
  for (let i = 2 * rowsPerPage; i < entries.length; i += rowsPerPage)
    pages.push(practice(i));
  do {
    pages.push(<></>);
  } while (pages.length % 4);
  pages[pages.length - 1] = (
    <div className="enrolRequest">
      <div style={{ fontFamily: "Arial" }}>
        <b>{line(h.name, 65)}</b>
        <br />
        Nr. {line("", 24)} din {line("", 34)}
      </div>
      <center style={{ margin: "15mm auto 9mm", fontSize: "13pt" }}>
        <b>Cerere</b>
      </center>
      <div style={{ textIndent: "10mm" }}>Subsemnatul(a) {line(name, 79)},</div>
      cu domiciliul în localitatea {line(a.city, 76)},<br />
      str. {line(a.street || (!a.city && c.address) || "", 55)}, nr.{" "}
      {line(a.house, 10)}, bl. {line(a.block, 10)}, ap. {line(a.flat, 10)},
      <br />
      județul {line(a.county, 33)}, adresez această cerere societății
      dumneavoastră, pentru a fi înscris(ă) la cursuri în vederea obținerii
      permisului de conducere categoria {line(s.category, 12)}.
      <div style={{ marginTop: "16mm", textAlign: "center" }}>
        Data {line("", 30)}　　Semnătura {line("", 40)}
      </div>
    </div>
  );
  return pages;
}
function ExamHeader({ county, count }: { county?: string; count: number }) {
  return (
    <>
      Instituția Prefectului Județului {line(county, 38)}
      <br />
      Serviciul public comunitar regim permise de conducere și înmatriculare a
      vehiculelor
      <br />
      Nr. ……………… din …………………
      <table
        data-grid={count === 8 ? "scolarizare" : "cerere"}
        className="examhead"
      >
        <tbody>
          <tr>
            <th rowSpan={3} style={{ width: "5%" }}>
              Nr. crt.
            </th>
            <th rowSpan={3}>Data programării la examen</th>
            <th rowSpan={3} style={{ width: "19%" }}>
              Gradul profesional, numele și prenumele lucrătorului care a primit
              și verificat dosarul
            </th>
            <th colSpan={4}>Rezultatul examenului</th>
            <th rowSpan={3}>Categoria obținută</th>
            <th rowSpan={3}>Data obținerii categoriei</th>
            <th rowSpan={3}>Semnătură examinator</th>
          </tr>
          <tr>
            <th rowSpan={2}>Proba teoretică</th>
            <th rowSpan={2}>Semnătură lucrător</th>
            <th colSpan={2}>Proba practică</th>
          </tr>
          <tr>
            <th>Poligon</th>
            <th>Traseu</th>
          </tr>
          {range(count).map((i) => (
            <tr key={i}>{cells([i + 1, ...Array(9).fill("")])}</tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
function digits(x: string | undefined, n: number) {
  return (
    <span style={{ whiteSpace: "nowrap" }}>
      {range(n).map((i) => (
        <span
          style={{
            display: "inline-block",
            width: "4mm",
            border: "1px solid",
            borderTop: 0,
            textAlign: "center",
          }}
          key={i}
        >
          {x?.[i] || " "}
        </span>
      ))}
    </span>
  );
}
function FormPage({ m, n }: { m: Model; n: number }) {
  const { s, c, a, b, g, h, teacher, num, name } = m;
  const auth = (
    <>
      Autorizație {line(h.arr_number)} Emitent {line(b.authority)} din{" "}
      {line(dt(b.arrDate))} Valabilitate {line(dt(b.valid))}
    </>
  );
  const ident = (
    <>
      {line(a.idType, 8)} seria {line(c.ci_series, 8)} nr. {line(c.ci_number)}{" "}
      eliberat de {line(c.issuer, 31)} la data de {line(dt(c.issued_on))}
    </>
  );
  if (n === 0)
    return (
      <div className="legal">
        {line(h.name, 75)}
        <br />
        {auth}
        <center>
          <strong>CONTRACT DE ȘCOLARIZARE</strong>
          <br />
          în vederea obținerii permisului de conducere
          <br />
          Nr. {line(num)} din {line(dt(a.contractDate))}
        </center>
        <b>I. PĂRȚILE CONTRACTANTE</b>
        <br />
        1. {line(h.name, 70)}, reprezentată legal prin {line(b.director, 45)},
        având funcția de {line(b.position)}, cu punct de lucru în{" "}
        {line(h.address, 80)}, telefon/fax {line(b.phone)}, înmatriculată la
        Registrul comerțului sub nr. {line(b.trade)}, cod unic de înregistrare{" "}
        {line(h.cui)}, în calitate de <b>prestator servicii</b>.<br />
        2. Dl./d-na {line(name, 48)}, fiul (fiica) lui {line(a.father)} și al
        (a) {line(a.mother)}, nume anterior {line(a.previous)}, data nașterii{" "}
        {line(dt(a.birth))}, domiciliu{" "}
        {a.city || a.street ? (
          <>
            jud./sect. {line(a.county)} localitatea {line(a.city, 40)} str.{" "}
            {line(a.street, 35)} nr. {line(a.house, 8)} bl. {line(a.block, 8)}{" "}
            sc. {line(a.stairs, 8)} ap. {line(a.flat, 8)}
          </>
        ) : (
          line(c.address, 95)
        )}
        , act de identitate {ident}, cod numeric personal {line(c.cnp, 32)},
        studii {line(a.studies)}, ocupația {line(a.job)}, loc de muncă{" "}
        {line(a.work)}, tel. acasă {line(s.phone)}, tel. serviciu{" "}
        {line(a.workPhone)}, posesor al permisului de conducere
        categorie/subcategorie {line(a.prior)}, eliberat de {line(a.permitBy)}{" "}
        la data de {line(dt(a.permitDate))}, în calitate de{" "}
        <b>solicitant al școlarizării</b>.<br />
        <b>II. OBIECTUL CONTRACTULUI</b>
        <br />
        Pregătirea teoretică și practică în vederea obținerii permisului de
        conducere pentru categoria/subcategoria {line(s.category)}.<br />
        <b>III. TERMENUL DE EXECUTARE A SERVICIILOR</b>
        <br />
        Școala de conducători auto va începe pregătirea teoretică la data de{" "}
        {line(dt(g.starts))}. Durata școlarizării (teorie + practică) este de
        minim {line(a.weeks, 8)} săptămâni, conform planului de învățământ
        avizat de Ordin nr. 733/2013 – „Norme metodologice privind autorizarea
        școlilor de conducători auto”.
        <br />
        Cursantul va susține testul de evaluare a cunoștințelor teoretice la
        finalizarea cursului. Cursantul declarat admis va începe instruirea
        practică, iar cel declarat respins are dreptul la reexaminare.
        <br />
        <b>IV. MODALITĂȚI DE PLATĂ</b>
        <br />
        Valoarea activității prestate este de {line(a.price)} lei, carburant{" "}
        {line(a.fuel)}, convenită de ambele părți, plătită integral sau în{" "}
        {line(a.parts, 8)} rate pe parcursul școlarizării.
        <br />
        Evidența ședințelor de instruire practică va fi ținută și justificată de
        către instructorul auto prin foile de parcurs ale autoturismului folosit
        la instruirea practică și confirmate de către cursant.
        <br />
        <b>V. OBLIGAȚIILE PĂRȚILOR</b>
        <br />
        Școlii de conducători auto îi revin următoarele obligații
        {[
          "Să înregistreze elevii înscriși în Registrul unic de înscrieri.",
          "Să stabilească componența grupelor care alcătuiesc seriile de școlarizare.",
          "Să transmită către A.R.R. și să înregistreze tabelele cu grupele de elevi și orarele aferente fiecărei grupe.",
          "Să asigure pregătirea teoretică a elevilor în spații adecvate, dotate corespunzător și cu personal autorizat.",
          "Să asigure efectuarea pregătirii practice a elevilor cu autovehicule aparținând școlii sau a unor instructori autorizați pentru pregătirea practică, cu care școala are contract, prevăzute cu dotarea corespunzătoare.",
          "Să încheie contracte în vederea pregătirii teoretice și practice cu fiecare dintre persoanele care solicită pregătirea.",
          "Să înmâneze fiecărui cursant un exemplar din Contractul de școlarizare și Caietul cursantului.",
        ].map((x, i) => (
          <div key={i}>
            {i + 1}. {x}
          </div>
        ))}
      </div>
    );
  if (n === -1) {
    const [year, month, day] = (a.contractDate || "").split("-");
    return (
      <div className="legal contractBack">
        8. Să informeze cursanții înainte de începerea cursurilor asupra modului
        de desfășurare a orelor.
        <br />
        9. Să respecte planul de învățământ, programa școlară și orarul
        stabilit.
        <br />
        10. Să facă public prin afișare la sediu orarul, planul de învățământ,
        programa școlară și tarifele pentru serviciile prestate.
        <br />
        <b>Obligațiile solicitantului (cursantului)</b> să depună
        {[
          "Copia actului de identitate.",
          "Copia permisului de conducere.",
          "Certificat medical cu mențiunea „Apt” (în original).",
          "Avizul psihologic (în original).",
          "Cazierul judiciar (în original).",
          "Declarație notarială din care să rezulte că nu posedă alt permis de conducere național.",
          "Să înștiințeze în scris conducerea școlii despre orice modificare apărută cu privire la documentele de mai sus, în perioada cuprinsă între data depunerii documentelor respective și data finalizării pregătirii.",
          "Să se prezinte la orele de pregătire teoretică și practică într-o stare psihofizică adecvată.",
          "Pe parcursul orelor de curs să aibă asupra sa actul de identitate și Caietul cursantului pe care să le prezinte la cerere organelor de control.",
          "Să se prezinte la orele de pregătire teoretică conform orarului grupei în care a fost repartizat.",
          "Să respecte întocmai planificarea orelor de pregătire practică convenite de comun acord cu instructorul. Ora de pregătire practică, ca și cea teoretică, este considerată ora didactică, de 50 de minute și va fi urmată de o pauză de 10 minute. Orele neefectuate din alte motive vor fi reprogramate.",
        ].map((text, i) => (
          <div key={i}>
            {i + 1}. {text}
          </div>
        ))}
        <b>VI. REZILIEREA CONTRACTULUI</b> se face în următoarele cazuri
        <br />
        1. În cazul neîndeplinirii obligațiilor stipulate în prezentul contract
        de una din părți.
        <br />
        2. De către școală, în cazul în care cursantul are manifestări
        incompatibile cu calitatea de conducător.
        <br />
        <b>VII. DURATA CONTRACTULUI</b> Prezentul contract se încheie pe o
        perioadă de 6 luni. Cursantul are obligația de a finaliza pregătirea în
        acest interval.
        <br />
        <b>VIII. ALTE CLAUZE</b>
        <br />
        În cazul în care cursantul solicită retragerea de la școală, după
        începerea cursurilor, din sumele achitate se vor reține contravaloarea
        orelor teoretice și practice efectuate.
        {h.contract_text && (
          <div style={{ whiteSpace: "pre-wrap" }}>{h.contract_text}</div>
        )}
        <center>
          <b>NOTĂ DE INFORMARE</b>
        </center>
        <div style={{ fontSize: "10pt" }}>
          Conform prevederilor Regulamentului (UE) 2016/679 al Parlamentului
          European și al Consiliului din 27 aprilie 2016 privind protecția
          persoanelor fizice în ceea ce privește prelucrarea datelor cu caracter
          personal și privind libera circulație a acestor date și de abrogare a
          Directivei 95/46/CE (Regulamentul general privind protecția datelor)
          beneficiați de dreptul la informare, dreptul de acces, dreptul la
          rectificare, dreptul la ștergerea datelor (dreptul de a fi uitat),
          dreptul la restricționarea prelucrării, dreptul la portabilitatea
          datelor, dreptul la opoziție, dreptul de a nu face obiectul unei
          decizii bazate exclusiv pe prelucrarea automatizată și dreptul de a
          depune o plângere la autoritatea de supraveghere. Pentru exercitarea
          acestor drepturi, vă puteți adresa cu o cerere scrisă, datată și
          semnată, la Instituția Prefectului Județului {line(a.examCounty, 22)}.
          Totodată, în situația în care considerați că prelucrarea datelor cu
          caracter personal încalcă prevederile legale în vigoare, aveți
          posibilitatea de a depune o plângere la Autoritatea de Supraveghere a
          Prelucrării Datelor cu Caracter Personal (ANSPDCP) cu sediul în
          București, B-dul G-ral. Gheorghe Magheru nr. 28-30, Sector 1. De
          asemenea, fără a fi adusă vreo atingere posibilității de a vă adresa
          cu plângere autorității de supraveghere, aveți dreptul de a vă adresa
          instanței competente în vederea apărării oricăror drepturi generate de
          prevederile Regulamentului (UE) 2016/679 care v-au fost încălcate.
        </div>
        <div style={{ margin: "6mm 0" }}>
          Data încheierii contractului　　　 ziua {line(day, 12)} luna{" "}
          {line(month, 12)} anul {line(year, 16)}
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-around",
            textAlign: "center",
          }}
        >
          <div>
            ȘCOALA DE CONDUCĂTORI AUTO
            <br />
            {line(h.name, 60)}
          </div>
          <div>
            SEMNĂTURA
            <br />
            {line("", 50)}
          </div>
        </div>
      </div>
    );
  }
  if (n === -2)
    return (
      <div className="graduation">
        <center
          style={{
            border: "1px solid",
            width: "94mm",
            padding: "6mm",
            marginBottom: "9mm",
          }}
        >
          <b>CERTIFICAT DE ABSOLVIRE</b>
        </center>
        <div style={{ textIndent: "12mm" }}>
          2. Se certifică absolvirea cursurilor de pregătire teoretice și
          practice în vederea susținerii examenului pentru obținerea permisului
          de conducere categoria {line(s.category, 25)}, organizate de{" "}
          {line(h.name, 145)}, în perioada {line(dt(g.starts), 25)} –{" "}
          {line(dt(g.ends), 25)}.
        </div>
        <div style={{ marginTop: "7mm" }}>
          Data eliberării {line(dt(a.graduationDate), 35)}
        </div>
        <div className="certPeople">
          {[
            ["DIRECTOR", b.director],
            ["SECRETAR", b.secretary],
          ].map(([role, person], i) => (
            <div key={role}>
              <b>{role}</b>
              <br />
              {line(person, 65)}
              <br />
              {line("", 65)}
              <br />
              <small>
                (nume, prenume și semnătură{i === 0 ? " și ștampilă" : ""})
              </small>
            </div>
          ))}
        </div>
        <div
          className="certPeople"
          style={{ gridTemplateColumns: "1fr 1fr 1.3fr", marginTop: "19mm" }}
        >
          {[
            ["PROFESOR DE LEGISLAȚIE RUTIERĂ", g.teacher, a.teacherCert],
            [
              "INSTRUCTOR AUTO DE PREGĂTIRE PRACTICĂ",
              teacher,
              a.instructorCert,
            ],
          ].map(([role, person, cert]) => (
            <div key={role}>
              <b>{role}</b>
              <br />
              {line(person, 46)}
              <br />
              <small>
                (nume, prenume și semnătură)
                <br />
                Nr. atestat / valabil până la data de
              </small>
              <br />
              {line(cert, 46)}
            </div>
          ))}
          <div>
            <b>MEDIC</b>
            <br />
            <br />
            APT/INAPT PENTRU CONDUCEREA AUTOVEHICULELOR DIN GRUPA I / II
            <br />
            ȘI RESTRICȚII APLICATE (după caz)
            <br />
            {line("", 57)}
            <br />
            <small>(nume, prenume, semnătura, ștampila și parafa)</small>
            <div style={{ marginTop: "10mm", textAlign: "left" }}>
              Fișa medicală nr. {line("", 14)} din {line("", 13)}
              <br />
              Unitatea medicală emitentă {line("", 16)}
              <br />
              {line("", 57)}
            </div>
          </div>
        </div>
      </div>
    );
  if (n === 1)
    return (
      <>
        <ExamHeader county={a.examCounty} count={8} />
        ȘCOALA DE CONDUCĂTORI AUTO
        <br />
        {line(h.name, 150)}
        <br />
        {auth}
        <center>
          <b>1. FIȘA DE ȘCOLARIZARE PENTRU CONDUCEREA AUTOVEHICULELOR</b>
          <br />
          Nr. {line(a.ren)} din {line(dt(a.registerDate))}
        </center>
        <div className="frame">
          CNP {digits(c.cnp, 13)}
          <br />
          Motivul emiterii
          {["Obținere permis", "Adăugare categorie", "Permis nou"].map(
            (x, i) => (
              <div key={x}>
                　{box(a.reason === x)} EXAMEN PENTRU{" "}
                {
                  [
                    "OBȚINERE PERMIS",
                    "ADĂUGARE CATEGORIE PERMIS",
                    "OBȚINEREA UNUI NOU PERMIS",
                  ][i]
                }
              </div>
            ),
          )}
          <br />
          Numele {line(s.surname, 40)} Prenumele {line(s.given_name, 40)} Nume
          anterior {line(a.previous, 30)}
          <br />
          Prenumele părinților · Tata {line(a.father, 32)} Mama{" "}
          {line(a.mother, 32)} Cetățenie {line(a.citizenship)}
          <br />
          Sex M {box(a.sex === "M")} F {box(a.sex === "F")}　Data nașterii{" "}
          {digits(a.birth?.replaceAll("-", ""), 8)} (an / lună / zi)
          <br />
          Locul nașterii · Țara {line(a.birthCountry)} jud.{" "}
          {line(a.birthCounty)} localitatea {line(a.birthCity, 45)}
          <br />
          Domiciliul · jud. (sect.) {line(a.county)} localitatea{" "}
          {line(a.city, 75)}
          <br />
          Str. {line(a.street || c.address, 45)} nr. {line(a.house, 8)} bl.{" "}
          {line(a.block, 8)} sc. {line(a.stairs, 8)} etaj {line(a.floor, 8)} ap.{" "}
          {line(a.flat, 8)}
          <br />
          Act de identitate {ident}
          <br />
          <br />
          {box(a.license === "Nu am posedat")} Nu am posedat permis de conducere
          <br />
          {box(a.license === "Anulat")} Am posedat permis categoria{" "}
          {line(a.license === "Anulat" ? a.prior : "")} anulat în anul{" "}
          {line(a.cancelYear)}
          <br />
          {box(a.license === "Dețin permis")} Posed permis de conducere
          categoria {line(a.license === "Dețin permis" ? a.prior : "")} numărul{" "}
          {line(a.permitNo)}
          <br />
          eliberat de {line(a.permitBy, 55)} la data de {line(dt(a.permitDate))}
          <br />
          <br />
          Telefon {line(s.phone, 45)}　　 Semnătura candidatului …………………………
        </div>
        <div className="frame">
          <b>Certific autenticitatea imaginii și corectitudinea datelor</b>
          <br />
          Lucrător serviciul public comunitar ……………………………………… Semnătura ……………
          <br />
          Operator introducere date (nume și prenume) ………………………… Semnătura ……………
          <br />
          Chitanța reprezentând contravaloarea permisului de conducere, cu seria
          ………… nr. …………
          <br />
          Taxa prestări servicii ……………………………………………………
        </div>
      </>
    );
  return (
    <div className="request">
      <center>
        <strong>CERERE</strong>
      </center>
      <ExamHeader county={a.examCounty} count={7} />
      <center>
        <b>Domnule șef de serviciu,</b>
      </center>
      Subsemnatul/Subsemnata {line(name, 67)}, cu domiciliul/reședința/adresa în
      localitatea {line(a.city || c.address, 65)}, județul {line(a.county)},
      posesor/posesoare al/a actului de identitate {ident}, valabil până la data
      de {line(dt(c.expires_on))}, nr. de telefon {line(s.phone)}, adresa de
      e-mail {line(c.email, 40)}, solicit prezentarea la examenul pentru
      obținerea permisului de conducere categoria {line(s.category, 9)}, ☐ cu /
      ☐ fără exceptarea de la susținerea probei teoretice, în condițiile legii.
      <br />
      Menționez că pregătirea necesară susținerii acestui examen am efectuat-o
      în cadrul Școlii de conducători auto {line(h.name, 80)}
      <br />
      {auth}
      <br />
      cu instructor auto {line(teacher, 50)} AIC {line(a.instructorCert, 55)}
      <br />
      Anexez dosarul de examinare.
      <br />
      ☐ Solicit / ☐ Nu solicit editarea permisului de conducere
      <br />
      Solicit examinarea teoretică în limba engleză ☐ franceză ☐ germană ☐ (în
      cazul străinilor, al cetățenilor statelor membre ale Uniunii Europene,
      altele decât România, al cetățenilor statelor membre ale Spațiului
      Economic European sau ai Confederației Elvețiene).
      <br />
      Solicit examinarea teoretică în limba maternă maghiară ☐ germană ☐.
      <br />
      Declar pe propria răspundere, sub sancțiunea prevăzută de art. 326 din
      Codul penal, că
      <br />
      ☐ locuiesc în mod obișnuit cel puțin 185 de zile într-un an calendaristic
      la adresa sau adresele sus-menționată/menționate din România datorită unor
      legături personale și profesionale ori datorită unor legături personale
      care relevă legături strânse cu adresa/adresele respective, dacă nu am
      legături profesionale, sau
      <br />
      ☐ revin periodic la adresa sus-menționată din România datorită unor
      legături personale cu adresa respectivă, deși locuiesc alternativ în
      locuri diferite, situate în două sau mai multe state membre ale Uniunii
      Europene ori ale Spațiului Economic European sau în Confederația
      Elvețiană, deoarece legăturile mele profesionale sunt într-un loc diferit
      de cel al legăturilor personale, sau
      <br />
      ☐ locuiesc în mod obișnuit la adresa sus-menționată din România datorită
      legăturilor personale cu adresa respectivă, deși locuiesc temporar și în
      alt stat membru al Uniunii Europene ori al Spațiului Economic European sau
      în Confederația Elvețiană, pentru îndeplinirea unei activități sau misiuni
      cu durată determinată, sau
      <br />
      ☐ mă aflu la studii în România de cel puțin 6 luni și locuiesc la adresa
      sus-menționată. Instituția de învățământ …………………………
      <br />
      ☐ Sunt de acord ca D.G.P.C.Î. să îmi comunice prin e-mail/SMS notificări
      referitoare la situația personală în raport cu instituția menționată
      anterior (de ex. ora/data/locul de întâlnire în urma programării la proba
      practică, data până la expirarea permisului de conducere, etc.).
      <br />
      ☐ Sunt de acord ca S.P.C.R.P.C.I.V. să îmi prelucreze datele pentru
      obținerea informațiilor din cazierul judiciar necesare la dosarul de
      examinare pentru obținerea permisului de conducere. Declar pe propria
      răspundere că nu am avut și nici nu am folosit alte nume și/sau date de
      identificare în afara celor înscrise în prezenta cerere și îmi exprim
      acordul pentru prelucrarea datelor cu caracter personal.
      <br />
      <br />
      Semnătura ……………………………
      <center>NOTĂ DE INFORMARE</center>
      <div style={{ fontSize: "8pt" }}>
        Conform prevederilor Regulamentului (UE) 2016/679 al Parlamentului
        European și al Consiliului din 27 aprilie 2016 privind protecția
        persoanelor fizice în ceea ce privește prelucrarea datelor cu caracter
        personal și privind libera circulație a acestor date și de abrogare a
        Directivei 95/46/CE (Regulamentul general privind protecția datelor)
        beneficiați de dreptul la informare, dreptul de acces, dreptul la
        rectificare, dreptul la ștergerea datelor, dreptul la restricționarea
        prelucrării, dreptul la portabilitatea datelor, dreptul la opoziție,
        precum și dreptul de a nu face obiectul unui proces decizional
        individual automatizat, inclusiv crearea de profiluri. Pentru
        exercitarea acestor drepturi, vă puteți adresa cu o cerere scrisă,
        datată și semnată, la Instituția Prefectului Județului{" "}
        {line(a.examCounty)}. Totodată, în situația încălcării drepturilor
        prevăzute de Regulamentul (UE) 2016/679, aveți posibilitatea de a depune
        o plângere la Autoritatea Națională de Supraveghere a Prelucrării
        Datelor cu Caracter Personal, cu sediul în București, B-dul G-ral.
        Gheorghe Magheru nr. 28-30, Sector 1. De asemenea fără a aduce atingere
        posibilității de a vă adresa instanței de judecată, aveți dreptul de a
        depune o plângere în fața unei autorități în cazul în care considerați
        că drepturile de care beneficiați în temeiul Regulamentului (UE)
        2016/679 v-au fost încălcate.
      </div>
    </div>
  );
}
const formSides = (n: number) => (n === 0 ? [0, -1] : n === 1 ? [1, -2] : [n]);
export function DuplexPrint({
  d,
  id,
  type,
}: {
  d: Data;
  id: string;
  type: 0 | 1;
}) {
  const model = record(d, id, false);
  return (
    <div className="folio batchDuplex">
      {formSides(type).map((n) => (
        <div key={n} className="official">
          <FormPage m={model} n={n} />
        </div>
      ))}
    </div>
  );
}
export const titles = [
  "Contract de școlarizare",
  "Fișa de școlarizare pentru conducerea autovehiculelor",
  "Cerere de prezentare la examen",
  "Caietul cursantului",
  "Dosar complet • 3 formulare și caiet",
];
export function spreads(count: number) {
  return range(count / 4).flatMap((i) => [
    [count - i * 2, 1 + i * 2],
    [2 + i * 2, count - 1 - i * 2],
  ]);
}
function Catalog({
  d,
  ids,
  g,
  blank,
  editable,
  nominal,
  roster,
}: {
  roster: boolean;
  nominal: boolean;
  d: Data;
  ids: string[];
  g: Row;
  blank: boolean;
  editable: boolean;
}) {
  const school = blank ? {} : d.schools[0] || {},
    b = school.paperwork || {};
  const now = useRef(new Date()).current;
  const time = { timeZone: "Europe/Bucharest" };
  const list = blank
    ? range(Math.max(ids.length, 7)).map(() => "")
    : ids.length
      ? ids
      : [""];
  const pages: string[][] = [];
  if (nominal) {
    for (let i = 0; i < list.length; i += 11) pages.push(list.slice(i, i + 11));
  } else {
    pages.push(list.slice(0, 5));
    for (let i = 5; i < list.length; i += 6) pages.push(list.slice(i, i + 6));
    // Reserve room on the final sheet for the notes and signatures.
    if (pages.length === 1) pages.push([]);
    if (pages.at(-1)!.length > 5) pages.push(pages.at(-1)!.splice(5));
  }
  return (
    <>
      {pages.map((part, index) => (
        <div
          key={index}
          className="official groupCatalog"
          contentEditable={editable ? "plaintext-only" : false}
          suppressContentEditableWarning
        >
          {(!index || nominal) && (
            <>
              <div className="catalogHead">
                {nominal ? (
                  <>
                    <div>
                      <b>
                        Școala de conducători auto {school.name}
                        <br />
                        Autorizație A.R.R. seria și nr.{" "}
                        {school.arr_number || "............"} din{" "}
                        {dt(b.arrDate) || "............"}
                        <br />
                        Nr. înreg. ..................... din
                        .................................
                      </b>
                    </div>
                    <div>
                      {roster ? (
                        <>
                          <br />
                          <br />
                        </>
                      ) : (
                        <>
                          {" "}
                          Agenția A.R.R.
                          .............................................................
                          <br />
                          Nr. înreg. ......................... data
                          ...................................
                        </>
                      )}{" "}
                      <center>
                        Listare　{now.toLocaleDateString("ro-RO", time)}
                        <br />
                        {now.toLocaleTimeString("ro-RO", {
                          ...time,
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </center>
                    </div>
                    <strong style={{ left: "36%", bottom: 0 }}>
                      {roster ? "COMPONENȚĂ GRUPĂ" : "TABEL NOMINAL"}
                    </strong>
                  </>
                ) : (
                  <>
                    <div>
                      <b>
                        {school.name ||
                          "................................................"}
                        <br />
                        Școala de conducători auto {school.name}
                        <br />
                        Autorizație A.R.R. seria și nr.{" "}
                        {school.arr_number || "............"} din{" "}
                        {dt(b.arrDate) || "............"}
                      </b>
                      <br />
                      Listare　{now.toLocaleDateString("ro-RO", time)}　
                      {now.toLocaleTimeString("ro-RO", {
                        ...time,
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                    <div>
                      Agenția A.R.R.
                      .............................................................
                      <br />
                      Nr. înreg. ........................ data
                      ....................................
                      <center>
                        Director,
                        <br />
                        {b.director ||
                          "........................................"}
                        <br />
                        Semnătura ........................................　L.S.
                      </center>
                    </div>
                    <strong>CATALOG</strong>
                  </>
                )}
              </div>
              {nominal && !roster && (
                <center>
                  <b>
                    cu persoanele cu care s-au încheiat contracte de școlarizare
                    și sunt cuprinse în
                  </b>
                </center>
              )}
              <b>
                Grupa nr. {line(g.name, 34)} data începerii pregătirii{" "}
                {line(dt(g.starts), 25)} data finalizării pregătirii{" "}
                {line(dt(g.ends), 25)}
                <br />
                {!roster && (
                  <>
                    Seria nr. {line(g.series, 36)} data începerii pregătirii{" "}
                    {line(dt(g.series_start || g.starts), 25)} data finalizării
                    pregătirii {line(dt(g.series_end || g.ends), 25)}
                    <br />
                  </>
                )}
                Categoria/subcategoria pentru care se efectuează pregătirea{" "}
                {line(g.category, 57)}
              </b>
            </>
          )}
          {nominal ? (
            <>
              <table
                data-grid={roster ? "componenta-grupa" : "nominal-contracte"}
                className="nominal"
              >
                <colgroup>
                  {[4, 27, 12, 13, 16, 12, 6, 10].map((w, i) => (
                    <col key={i} style={{ width: w + "%" }} />
                  ))}
                </colgroup>
                <thead>
                  <tr>
                    {[
                      "Nr. crt.",
                      "Numele și prenumele",
                      "CNP",
                      "Nr. din Registrul de evidență al cursanților",
                      "Contract nr. / data",
                    ].map((t) => (
                      <th key={t} rowSpan={2}>
                        {t}
                      </th>
                    ))}
                    <th colSpan={2}>Posesor permis</th>
                    <th rowSpan={2}>Obs.</th>
                  </tr>
                  <tr>
                    <th>Da (categorii)</th>
                    <th>Nu</th>
                  </tr>
                </thead>
                <tbody>
                  {part.map((id, i) => {
                    const { name, c, a, num } = record(d, id, blank || !id);
                    const no =
                      a.license === "Nu am posedat" || a.license === "Anulat";
                    return (
                      <tr key={id || i}>
                        {cells([
                          index * 11 + i + 1,
                          name,
                          c.cnp,
                          a.ren,
                          [num, dt(a.contractDate)].filter(Boolean).join(" / "),
                          no ? "" : a.prior,
                          no ? "X" : "",
                          "",
                        ])}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="nomSign">
                {[
                  [
                    "Persoana care conduce și organizează activitatea școlii de conducători auto",
                    b.manager,
                  ],
                  ["Director", b.director],
                ].map(([label, person]) => (
                  <div key={label}>
                    <center>
                      <b>{label}</b>
                    </center>
                    Numele și prenumele {line(person, 66)}
                    <br />
                    <br />
                    Semnătura
                    ...........................................................　L.S.
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <table data-grid="catalog-evaluare">
                <colgroup>
                  {[4, 20, 8, 8, 8, 8, 11, 5, 9, 9, 10].map((w, i) => (
                    <col key={i} style={{ width: w + "%" }} />
                  ))}
                </colgroup>
                <thead>
                  <tr>
                    <th rowSpan={3}>
                      Nr.
                      <br />
                      crt.
                    </th>
                    <th rowSpan={3}>
                      Numele și prenumele cursantului
                      <br />
                      C.N.P.
                      <br />
                      ............................
                      <br />
                      Nr. din registrul de evidență al cursanților
                      <br />
                      ............................
                    </th>
                    <th colSpan={5}>Discipline teoretice</th>
                    <th colSpan={4}>Evaluare finală</th>
                  </tr>
                  <tr>
                    {subjects.map((s, i) => (
                      <th key={i} rowSpan={2}>
                        {i === 2 ? "Conducere preventivă" : s}
                      </th>
                    ))}
                    <th colSpan={2}>Test</th>
                    <th colSpan={2}>Pregătire practică</th>
                  </tr>
                  <tr>
                    <th>Nr. pct.</th>
                    <th>
                      Calificativ
                      <br />
                      (Admis/Respins)
                    </th>
                    <th>
                      Calificativ final <sup>(1)</sup>
                    </th>
                    <th>Semnătură instructor</th>
                  </tr>
                </thead>
                {part.map((id, i) => {
                  const { name, c, a } = record(d, id, blank || !id);
                  return (
                    <tbody key={id || i}>
                      {[2, 3, 4].map((n) => (
                        <tr key={n}>
                          {n === 2 && (
                            <>
                              <td rowSpan={3}>
                                {index ? 5 + (index - 1) * 6 + i + 1 : i + 1}
                              </td>
                              <td rowSpan={3} className="catalogName">
                                <div>{name}</div>CNP{" "}
                                {c.cnp || "......................"}　Nr.{" "}
                                {a.ren || "..........."}
                              </td>
                            </>
                          )}
                          <td style={{ textAlign: "left" }}>
                            <sup>({n})</sup>
                          </td>
                          {cells(["", "", "", ""])}
                          {n === 2 && (
                            <>
                              <td rowSpan={3}>{a.points}</td>
                              <td rowSpan={3}></td>
                              <td rowSpan={3}></td>
                              <td rowSpan={3}></td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  );
                })}
              </table>
              {index === pages.length - 1 && (
                <div className="catalogEnd">
                  <div>
                    (1) Se completează de către instructorul de conducere auto
                    cu „nesatisfăcător”, „satisfăcător”, „bine”, „foarte bine”.
                    <br />
                    (2) Se înscriu de către titularul disciplinei absențele
                    înregistrate de cursant.
                    <br />
                    (3) Se înscrie de către titularul disciplinei situația
                    recuperării absențelor.
                    <br />
                    (4) Se înscriu de către titularul disciplinei rezultatele
                    obținute de cursant la testele intermediare.
                    <center>
                      <br />
                      <b>
                        Persoana care conduce și organizează activitatea
                        <br />
                        școlii de conducători auto
                      </b>
                      <br />
                      {b.manager || "........................................"}
                      <br />
                      Semnătura ........................................
                    </center>
                  </div>
                  <div>
                    <center>
                      <b>Comisia de testare</b>
                    </center>
                    {[1, 2, 3].map((i) => (
                      <p key={i}>
                        {i}. Numele și prenumele ...............................
                        semnătura ...................
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
          <span className="catalogNumber">
            Pagina {index + 1} din {pages.length}
          </span>
        </div>
      ))}
    </>
  );
}

function GroupPage({
  d,
  g,
  n,
  ids,
  blank,
  offset,
  limit,
}: {
  d: Data;
  g: Row;
  n: number;
  ids: string[];
  blank: boolean;
  offset: number;
  limit: number;
}) {
  const head = [
    [
      "Nr.",
      "Nume și prenume",
      "Nr. registru",
      "Categorie",
      "Instructor",
      "Semnătură",
    ],
    ["Nr.", "Cursant", ...range(10).map((i) => "Zi " + (i + 1))],
    [],
    ["Nr.", "Cursant", "Registru", "Categorie", "Perioadă", "Instructor"],
    ["Nr.", "Cursant", "Registru", "De completat"],
  ][n];
  return (
    <>
      <center>
        <strong>{groupPapers[n]}</strong>
        <br />
        {!blank && d.schools[0]?.name} · Seria {line(g.series)} Grupa{" "}
        {line(g.name)} Categoria {line(g.category)}
        <br />
        {dt(g.starts)} – {dt(g.ends)}　Profesor {line(g.teacher, 40)}
      </center>
      {n === 2 || n === 3 ? <Schedule g={g} /> : null}
      {n !== 2 && (
        <table data-grid={"grupa" + n} className="classlist">
          <tbody>
            <tr>
              {head.map((h, i) => (
                <th
                  key={i}
                  style={
                    i === 0 ? { width: "6%" } : i === 1 ? { width: "25%" } : {}
                  }
                >
                  {h}
                </th>
              ))}
            </tr>
            {range(blank ? Math.min(limit, 30 - offset) : ids.length).map(
              (i) => {
                const { s, teacher, a } = record(d, ids[i], blank);
                return (
                  <tr key={i}>
                    {cells([
                      offset + i + 1,
                      blank ? "" : full(s),
                      ...(n === 1
                        ? Array(10).fill("")
                        : n === 4
                          ? [a.ren, blank ? "" : missing(d, s) || "Complet"]
                          : [
                              a.ren,
                              s.category,
                              ...(n === 3
                                ? [dt(g.starts) + " – " + dt(g.ends), teacher]
                                : [teacher, ""]),
                            ]),
                    ])}
                  </tr>
                );
              },
            )}
          </tbody>
        </table>
      )}
      <br />
      Responsabil ………………………………　　 Semnătură ………………………
    </>
  );
}
export function Folio({
  d,
  config,
  close,
  edit,
  issue,
}: {
  d: Data;
  config: Row;
  close: () => void;
  edit?: (s: Row) => void;
  issue: (ids: string[]) => Promise<void>;
}) {
  const [models] = useState(() => scanned(d));
  const [type, setType] = useState<number>(
      config.type ?? (config.group ? 5 : 1),
    ),
    [blank, empty] = useState(!!config.blank),
    [mode, layout] = useState("both"),
    [recording, setRecording] = useState("hand"),
    [busy, set] = useState(false),
    [error, msg] = useState(""),
    [editable, allow] = useState(!!config.manual),
    [revision, reset] = useState(0);
  const pages = useRef<HTMLDivElement>(null);
  const ids: string[] = config.ids,
    book = type === 3 || type === 4,
    group = type >= 5 && type < 1000;
  const custom = models[type - 1000];
  const items = blank ? [""] : ids;
  const example = record(d, items[0], blank);
  const types = group ? [] : type === 4 ? [0, 1, 2, 3] : [type];
  const limit = type === 8 ? 12 : type === 9 ? 14 : 20;
  const need =
    !blank &&
    types.includes(0) &&
    ids.filter((id) => !record(d, id, false).num);
  async function run() {
    if (!group && !items.length) {
      msg("Grupa nu are elevi.");
      return;
    }
    set(true);
    msg("");
    try {
      if (need && need.length) {
        if (
          pages.current?.querySelector(".official") &&
          Array.from(
            pages.current.querySelectorAll<HTMLElement>(".official,.leaf"),
          ).some(
            (el) =>
              el.scrollHeight > el.clientHeight + 3 ||
              el.scrollWidth > el.clientWidth + 3,
          )
        )
          throw Error("Verifică lungimea textului înainte de emitere.");
        if (
          !confirm(
            "Emiți " +
              need.length +
              " contract(e) cu număr permanent înainte de tipărire?",
          )
        )
          return;
        await issue(need);
      }
      await document.fonts.ready;
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      const all = Array.from(
        pages.current!.querySelectorAll<HTMLElement>(".leaf,.official"),
      );
      if (
        all.some(
          (el) =>
            el.scrollHeight > el.clientHeight + 3 ||
            el.scrollWidth > el.clientWidth + 3,
        )
      )
        throw Error(
          "Textul depășește pagina. Scurtează rubricile înainte de tipărire.",
        );

      window.print();
    } catch (e: any) {
      msg(e.message);
    } finally {
      set(false);
    }
  }
  return (
    <div className="folio" role="dialog" aria-label="Formulare pentru tipărire">
      <div className="folioTools">
        <div className="ops">
          {custom && config.canExport !== false && <Download root={pages} />}
          <button disabled={busy} onClick={close}>
            ← Înapoi
          </button>
          <b>
            {config.group
              ? "Grupa " + config.group.name
              : example.name || "Formulare"}
          </b>
          <select
            aria-label="Model de tipărit"
            value={type}
            onChange={(e) => {
              setType(+e.target.value);
              msg("");
              allow(false);
              layout("both");
            }}
          >
            {[...titles, ...(config.group ? groupPapers : [])].map((t, i) => (
              <option value={i} key={i}>
                {t}
              </option>
            ))}
            {!config.group && models.length > 0 && (
              <optgroup label="Modelele școlii">
                {models.map((x, i) => (
                  <option key={x.id} value={1000 + i}>
                    {x.category} · {x.title}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          {(type === 0 || type === 1) &&
            [0, 1].map((side) => (
              <button
                type="button"
                key={side}
                onClick={() => {
                  const target =
                    pages.current?.querySelectorAll<HTMLElement>(".official")[
                      side
                    ];
                  const pane = pages.current?.closest<HTMLElement>(".folio");
                  if (target && pane)
                    pane.scrollTop +=
                      target.getBoundingClientRect().top -
                      (pane
                        .querySelector(".folioTools")
                        ?.getBoundingClientRect().bottom || 0) -
                      10;
                }}
              >
                {side === 0
                  ? "1 · Față"
                  : type === 0
                    ? "2 · Verso – clauze"
                    : "2 · Verso – certificat"}
              </button>
            ))}
          <select
            aria-label="Completare"
            disabled={config.manual || (!ids[0] && !config.group)}
            value={+blank}
            onChange={(e) => {
              empty(e.target.value === "1");
              allow(false);
            }}
          >
            <option value="0">Formulare complete (cu date)</option>
            <option value="1">Formulare fără date</option>
          </select>
          {book && (
            <select
              aria-label="Evidență practică"
              value={recording}
              onChange={(e) => setRecording(e.target.value)}
            >
              <option value="hand">40 rânduri goale • 20 + 20</option>
              <option value="compact">40 rânduri goale • o pagină</option>
              <option value="auto">Preia ședințele efectuate</option>
            </select>
          )}
          {book && (
            <select
              aria-label="Așezare caiet"
              value={mode}
              onChange={(e) => layout(e.target.value)}
            >
              <option value="both">A4 • întoarcere pe latura scurtă</option>
              <option value="long">
                A4 • latura lungă (corectează versoul inversat)
              </option>
              {[
                "Foaia 1 • față (8 și 1)",
                "Foaia 1 • verso (2 și 7)",
                "Foaia 2 • față (6 și 3)",
                "Foaia 2 • verso (4 și 5)",
              ].map((label, i) => (
                <option key={i} value={"side" + i}>
                  {label}
                </option>
              ))}
              <option value="read">Pagină cu pagină • A5</option>
              <option value="front">Manual • doar fețele</option>
              <option value="back">Manual • doar versourile</option>
            </select>
          )}
          {edit && !group && !!ids[0] && ids.length === 1 && (
            <button
              onClick={() => edit(d.students.find((s) => s.id === ids[0])!)}
            >
              Date pentru formulare
            </button>
          )}
          <button onClick={() => allow(!editable)}>
            {editable ? "Încheie editarea" : "Modifică doar exemplarul"}
          </button>
          <button
            onClick={() => {
              reset(revision + 1);
              allow(false);
            }}
          >
            Refă din fișă
          </button>
          <button disabled={busy} className="primary" onClick={run}>
            Tipărește / Salvează PDF
          </button>
        </div>
        <small>
          {book && mode !== "read"
            ? "A4 orizontal • 1 pagină pe coală • dezactivează modul Broșură al imprimantei. " +
              (mode === "long"
                ? "Alege duplex pe latura lungă. Versourile se rotesc la tipărire."
                : mode === "both"
                  ? "Alege duplex pe latura scurtă. Dacă versoul iese invers, schimbă latura."
                  : "Tipărește pe o singură parte. Folosește aceeași foaie pentru față și verso.")
            : ""}
          {type === 4 ? "Pentru duplex imprimă separat caietul. " : ""}
          {type === 1 &&
            "Fișă și certificat • 2 pagini A4. Față-verso pe latura lungă. "}
          {types.includes(0)
            ? "Contract • 2 pagini A4. Pentru față-verso, alege latura lungă. "
            : ""}
          {editable
            ? "Scrie direct pe pagină. Corecturile se pierd la schimbarea modelului."
            : "Verifică rubricile libere înainte de tipărire. Modele de verificat cu autoritățile."}
        </small>
        {type !== 0 && !editable && (
          <Dimensions
            pages={pages}
            school={d.schools[0]?.school_id || "demo"}
            version={[type, mode, recording, blank, revision].join("-")}
          />
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      <div
        ref={pages}
        className="folioPages"
        key={[revision, type, mode, recording, blank].join("-")}
      >
        {type === 10 || type === 11 || type === 12 ? (
          <Catalog
            nominal={type !== 10}
            roster={type === 12}
            d={d}
            ids={ids}
            g={blank ? {} : config.group}
            blank={blank}
            editable={editable}
          />
        ) : group ? (
          range(
            type === 7
              ? 1
              : Math.max(1, Math.ceil((blank ? 30 : ids.length) / limit)),
          ).map((i) => (
            <div
              key={i}
              className="official"
              contentEditable={editable ? "plaintext-only" : false}
              suppressContentEditableWarning
            >
              <GroupPage
                d={d}
                g={blank ? {} : config.group}
                ids={ids.slice(i * limit, (i + 1) * limit)}
                offset={i * limit}
                limit={limit}
                n={type - 5}
                blank={blank}
              />
            </div>
          ))
        ) : (
          items.map((id) => {
            const model = record(d, id, blank);
            const sheets = book ? booklet(d, model, recording) : [];
            const order =
              mode === "read"
                ? range(sheets.length).map((i) => [i + 1])
                : spreads(sheets.length).filter((_, i) =>
                    mode.startsWith("side")
                      ? mode === "side" + i
                      : mode === "long" ||
                        mode === "both" ||
                        i % 2 === (mode === "back" ? 1 : 0),
                  );
            return (
              <div key={id}>
                {custom?.pages.map((text: string, i: number) => (
                  <div
                    className="official scannedPage"
                    key={i}
                    contentEditable={editable ? "plaintext-only" : false}
                    suppressContentEditableWarning
                  >
                    <Paper text={fillScan(text, model)} />
                  </div>
                ))}
                {types
                  .filter((n) => n < 3)
                  .flatMap(formSides)
                  .map((n) => (
                    <div
                      className="official"
                      key={n}
                      contentEditable={editable ? "plaintext-only" : false}
                      suppressContentEditableWarning
                    >
                      <FormPage m={model} n={n} />
                    </div>
                  ))}
                {order.map((pair) => (
                  <div
                    key={pair.join()}
                    data-pages={pair.join("-")}
                    data-rotate={
                      mode === "long" &&
                      pair[0] % 2 === 0 &&
                      pair[1] % 2 === 1 &&
                      pair[0] < pair[1]
                    }
                    className={pair.length === 2 ? "spread" : "single"}
                  >
                    {pair.map((i) => (
                      <div
                        key={i}
                        className="leaf"
                        contentEditable={editable ? "plaintext-only" : false}
                        suppressContentEditableWarning
                      >
                        {sheets[i - 1]}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
