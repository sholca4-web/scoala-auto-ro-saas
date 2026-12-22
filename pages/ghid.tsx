import { Wordmark } from "../lib/Wordmark";
import Head from "next/head";
const topics = [
  [
    "Super Admin · Creează o școală",
    "În Școli → Școală nouă, introdu denumirea, limitele și data expirării. Poți lăsa e-mailul liber. Salvează cheia într-un loc sigur. Alege Configurează pentru datele firmei și categorii, apoi Abonament pentru tarif și perioadă. Asocierea administratorului se face prin Asociază e-mail. Trimite-i linkul aplicației. Are 7 zile să se conecteze cu adresa confirmată.",
  ],
  [
    "Cont și dispozitive",
    "Folosește propriul cont. Dacă apare o cerere în așteptare, comunică identificatorul administratorului. Acesta poate aproba cererea din Securitate sau poate genera un cod valabil 10 minute. Fiecare profil de browser ocupă un loc. Nu partaja parola, codurile sau imaginea QR.",
  ],
  [
    "Secretariat · Înscrie un elev",
    "Completează datele firmei în Setări. Creează grupa în Grupe și serii. Din Elevi → Elev nou, selectează grupa. Poți scana actul sau completa manual câmpurile. Verifică fiecare dată înainte de salvare. Păstrarea fotografiei este opțională.",
  ],
  [
    "Documente și tipărire",
    "În Dosare alege elevul și documentul. Verifică previzualizarea înainte de imprimare. Pentru caietul în format broșură, folosește A4 orizontal, față-verso, întoarcere pe latura scurtă și o singură pagină de imprimare pe față.",
  ],
  [
    "Instructor · Programează o ședință",
    "În Calendar → Ședință nouă selectează elevul și un vehicul compatibil. Dacă nu apare niciunul, verifică alocarea din Echipă și categoria. Completează data, ora și durata. La final verifică kilometrii și semnăturile înainte să închizi ședința.",
  ],
  [
    "Încasări și reînnoire",
    "Financiar ține evidența sumelor consemnate. Aplicația nu debitează carduri. Super Admin înregistrează separat încasările școlilor. Verifică avertizările de expirare. După confirmarea plății prelungește licența din Școli.",
  ],
  [
    "Date personale și păstrare",
    "Școala stabilește scopul, temeiul legal și perioada de păstrare. Cere școlii informarea completă înainte de înscriere. Scanarea are loc în browser. Salvează copia numai dacă este necesară și permisă. Personalul autorizat o poate șterge din fișa elevului. Accesul, rectificarea și solicitările de ștergere se cer școlii. Nu trimite acte sau CNP prin e-mailul comercial.",
  ],
  [
    "Lucrul offline și siguranța",
    "Pe dispozitive comune evită lucrul offline. Sincronizează modificările înainte de deconectare. Revocarea accesului la server nu șterge fișierele deja descărcate. Copiile zilnice din baza de date nu includ fotografiile private. Verifică periodic secțiunea Consum.",
  ],
];
export default function Guide() {
  return (
    <div className="sales guide">
      <Head>
        <title>Ghid • AxisDrive PRO</title>
      </Head>
      <header>
        <a href="/prezentare">
          <img width="34" src="/icon.svg" alt="" />
          <Wordmark />
        </a>
        <a href="/">Aplicație ↗</a>
      </header>
      <small>GHID DE UTILIZARE</small>
      <h2>Cum începi</h2>
      {topics.map(([title, text], i) => (
        <article id={i === 6 ? "date" : undefined} key={title}>
          <h3>{title}</h3>
          <p>{text}</p>
        </article>
      ))}
    </div>
  );
}
