import { Wordmark } from "../lib/Wordmark";
import Head from "next/head";
import { useState } from "react";
import {
  CalendarDays,
  ArrowUpRight,
  Users,
  CarFront,
  Check,
} from "lucide-react";
const contact = "mailto:sholca4@gmail.com?subject=AxisDrive%20PRO%20";
const lessons = [
  ["08:30", "A", "Motocicletă", 1],
  ["10:00", "B", "Autoturism", 0],
  ["13:30", "CE", "Camion cu remorcă", 4],
  ["16:00", "D", "Autobuz", 5],
] as const;
export default function Presentation() {
  const [active, pick] = useState(1),
    [complete, set] = useState<number[]>([]);
  const [time, category, kind, image] = lessons[active];
  return (
    <div className="sales">
      <Head>
        <title>AxisDrive PRO • Administrarea școlii de șoferi</title>
        <meta
          name="description"
          content="De la înscriere la examen. Testează programările și evidența ședințelor în AxisDrive PRO."
        />
      </Head>
      <header>
        <a href="/prezentare">
          <img width="34" src="/icon.svg" alt="" />
          <Wordmark />
        </a>
        <a href="/ghid">Ghid</a>
        <a href="/">
          Intră în cont <ArrowUpRight />
        </a>
      </header>
      <div className="pitch">
        <div>
          <small>PENTRU ȘCOLI DE ȘOFERI</small>
          <h1>
            Școala ta,
            <br />
            de la înscriere
            <br />
            la <span>examen.</span>
          </h1>
          <p>
            Planifică orele, urmărește încasările și pregătește documentele
            elevilor din aceeași aplicație.
          </p>
          <a className="cta" href="#demo">
            Încearcă gratuit <ArrowUpRight />
          </a>{" "}
          <a href="#preturi">Vezi abonamentele</a>
        </div>
      </div>
      <div className="benefits">
        {[
          [
            Users,
            "O singură fișă",
            "Datele elevului completează contractul, fișa de școlarizare și caietul cursantului.",
          ],
          [
            CalendarDays,
            "Program comun",
            "Verifici disponibilitatea instructorului și a vehiculului înainte să confirmi ora.",
          ],
          [
            CarFront,
            "19 categorii",
            "Alegi categoriile școlii, de la motociclete la vehicule grele și transport public.",
          ],
        ].map(([Icon, title, desc]: any) => (
          <article key={title}>
            <Icon />
            <h3>{title}</h3>
            <p>{desc}</p>
          </article>
        ))}
      </div>
      <div id="demo">
        <small>DEMONSTRAȚIE INTERACTIVĂ</small>
        <h2>O zi la volan</h2>
        <p>
          Alege o ședință și marcheaz-o ca efectuată. Simularea se resetează la
          reîncărcare.
        </p>
        <div className="trial">
          <article>
            <h3>Programul zilei · {complete.length}/4 efectuate</h3>
            {lessons.map(([hour, c, name], i) => (
              <button
                key={c}
                aria-pressed={i === active}
                onClick={() => pick(i)}
              >
                <b>{hour}</b> {name} {complete.includes(i) && <Check />}
              </button>
            ))}
          </article>
          <div
            style={{
              backgroundImage:
                "linear-gradient(90deg,#121215ed,transparent),url(/apex/" +
                image +
                ".webp)",
            }}
          >
            <small>Categoria {category}</small>
            <h2>{time}</h2>
            <p>{kind}</p>
            <button
              className="cta"
              onClick={() =>
                set(
                  complete.includes(active)
                    ? complete.filter((i) => i !== active)
                    : [...complete, active],
                )
              }
            >
              {complete.includes(active)
                ? "Anulează marcarea"
                : "Marchează ca efectuată"}
            </button>
          </div>
        </div>
      </div>
      <div id="preturi">
        <small>ABONAMENTE LUNARE SAU ANUALE</small>
        <h2>Alege după mărimea echipei</h2>
        <div className="rates">
          {[
            ["Starter", 99, 2, 3],
            ["Business", 199, 5, 10],
            ["Premium", 349, 15, 25],
            ["Enterprise", 0, 0, 0],
          ].map(([name, price, n, v]) => (
            <article key={name}>
              <h3>{name}</h3>
              <strong>{price ? price + " lei / lună" : "La cerere"}</strong>
              <p>
                {n
                  ? n + " instructori · " + v + " vehicule"
                  : "Limite personalizate"}
              </p>
              <a href={contact + name}>
                Cere ofertă <ArrowUpRight />
              </a>
            </article>
          ))}
        </div>
        <p>
          Tarife orientative. Confirmăm condițiile prin ofertă. Scrie-ne pentru
          o probă de 14 zile.
        </p>
      </div>
      <footer>
        <a href={contact}>sholca4@gmail.com</a>
        <a href="/ghid#date">Date personale</a>
      </footer>
    </div>
  );
}
