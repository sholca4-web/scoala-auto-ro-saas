# AutoPilot Pro · Școala Auto RO

![Panou principal cu date fictive](docs/desktop.png)

[Versiunea mobilă](docs/mobil.png) · [Tema întunecată](docs/noapte.png)

Caută în școala activă cu Ctrl K sau ⌘ K. Folosește săgețile și Enter pentru navigare. În calendar, barele de sub zile compară numărul de programări neanulate din săptămână. Alege un instructor, o dată sau o stare pentru filtrare. Din panoul principal apasă „Incomplete” pentru a verifica dosarele restante. Pe telefon, meniul de jos se adaptează rolului conectat.

## Pilot web și mobil

```sh
npm ci
npm test
npm run build
npm start
```

Deschide http://localhost:3000 pe același calculator. Pentru test automat, rulează în alt terminal `npx playwright install chromium` apoi `npm run test:ui` și `npm run test:design`. Acest test necesită modul demonstrativ. Pentru dezvoltare folosește `npm run dev`. Instalarea PWA și accesul offline necesită build de producție, HTTPS sau localhost și o primă încărcare online. Folosește o origine dedicată aplicației.

**Demo local**. Fără variabile Supabase se creează o școală fictivă în IndexedDB. Nu introduce date personale în acest mod. Demo-ul simulează administratorul, fără controlul serverului. Pentru resetare șterge datele site-ului.

**Pilot conectat**. Rulează în ordine db/001.sql, db/002.sql, db/003.sql, db/004.sql, db/005.sql în proiectul Supabase dedicat, o singură dată. Urmează configurarea Auth și Data API de mai jos. Copiază .env.example în .env.local și completează URL-ul și cheia publică. Reconstruiește aplicația după configurare. Publică numai directorul out pe un domeniu dedicat, cu HTTPS și fără cache persistent pentru sw.js. Nu transmite chei privilegiate în client. Creează utilizatorii în Supabase Auth înainte de atribuirea UUID-urilor din Echipă. Prima emitere pentru fiecare tip de document numerotat se face din contul de administrator.

| Director | Responsabilitate |
|---|---|
| pages | Panouri și navigare pentru cele cinci roluri |
| lib | Formulare, OCR local, calendar, semnături, documente, sesiune și date |
| db | Migrații, politici de acces și operații tranzacționale |
| public | Manifest, pictogramă și resurse OCR copiate la build |
| tests | Teste SQL, Chromium și generarea cache-ului static |
| arr-extension | Extensie experimentală pentru Chrome și Edge |

### Date locale și conflicte

Service worker-ul reține fișierele statice. Sesiunea conectată folosește un spațiu IndexedDB separat per utilizator și școală. O modificare locală și lotul asociat sunt salvate împreună. La revenirea conexiunii, la salvare sau la sincronizarea manuală, clientul trimite loturile în ordine către sync_batch. Un token UUID previne aplicarea dublă a lotului. Serverul verifică RLS și revizia rândurilor versionate. La conflict coada se oprește. Verifică diferențele cu administratorul înainte de reîncercare. Nu șterge datele site-ului cât există modificări nesincronizate. Nu există încă interfață pentru combinarea versiunilor. Actualizarea celorlalte dispozitive se face prin reîncărcare sau sincronizare manuală.

### Documente și ARR

Din Elevi selectează una sau mai multe persoane și alege tipurile de documente. Folosește „Salvează ca PDF” în dialogul browserului. Modelele sunt orientative. Verifică datele OCR, contractele, formularele DRPCIV, GDPR și regimul chitanțelor cu specialiști înainte de utilizare. Semnăturile desenate sunt imagini simple. Nu reprezintă semnături electronice calificate.

În arr-extension/popup.js înlocuiește domeniul exemplu cu originea HTTPS proprie. Verifică maparea câmpurilor din content.js înainte de utilizare. Încarcă directorul ca extensie neîmpachetată în modul dezvoltator. Selectează un elev, preia datele din popup, deschide ARR și confirmă completarea în maximum două minute. Extensia nu trimite formularul și nu citește parole. Șterge manual datele de sesiune dacă renunți la transfer.

### Limitele pilotului

Testează autentificarea, conectivitatea și revocarea accesului pe Supabase real înainte de lansare. Folosește exclusiv date fictive până la validarea păstrării și criptării datelor locale, a accesului offline după revocare, a fluxului de ștergere și a politicilor GDPR. Cache-ul local nu are criptare la nivel de aplicație. Expirările se afișează în panou. Nu există livrare programată de notificări externe. Extensia ARR nu a fost verificată în portalul real.


Proiect independent. Migrarea [db/001.sql](db/001.sql) vizează PostgreSQL 15+ cu Supabase Auth. Folosește un proiect Supabase nou, cu chei, utilizatori și stocare proprii. Nu aplica migrarea pe baza unei aplicații existente. Nu există date reale sau credențiale în acest repository.

## Instalare și verificare

1. Rulează migrarea o singură dată ca proprietar cu BYPASSRLS, într-o bază curată cu extensia btree_gist disponibilă. Tranzacția se anulează integral la eroare.
2. Creează contul proprietarului în Auth. Din SQL Editor, inserează UUID-ul acestuia în auto_ro.owners(user_id). Lista este inaccesibilă clienților. Expune schema auto_ro prin Data API doar după verificarea granturilor și RLS. Nu folosi cheia service_role în clienți.
3. Cu sesiunea proprietarului creează schools, licenses și primul membru admin. Generează cheia din 32 octeți aleatorii pe server, afișeaz-o o dată și salvează doar SHA-256 al reprezentării UTF-8. Nu trimite cheia în URL sau loguri.
4. Pentru test local rulează `npm ci && npm test` cu Node 22. Testele folosesc PGlite în memorie și simulează auth.uid(). Nu executa fișierul de test în producție.

## Controlul accesului

Toate entitățile școlii au school_id. Cheile externe compuse împiedică referințele între școli chiar când UUID-ul este cunoscut. Identitatea vine din JWT prin auth.uid(). Funcțiile privilegiate au search_path fix. Tabelele fără politici pentru clienți sunt private.

| Rol | Acces |
|---|---|
| Proprietar SaaS | Școli, licențe, audit comercial și acordarea rolului admin. Accesul operațional necesită apartenență explicită. |
| Admin | Configurare, membri, resurse, documente, operațiuni și audit local |
| Secretariat | Elevi, identitate, dosare, examene, calendar, plăți și emitere |
| Instructor | Elevi alocați, vehicule repartizate, ședințe proprii, trasee și alimentări. Fără CNP și plăți. |
| Elev | Fișa proprie, documentele, examenele, ședințele cu notițe și situația financiară proprie |

Rol unic per utilizator în fiecare școală. Dezactivarea unui membru păstrează istoricul. Pentru o nouă înscriere se creează o fișă students distinctă. CNP are verificare de format, fără validarea cifrei de control. Datele CI și sursa OCR sunt separate în identities. Fișierele și semnăturile sunt referințe. Înainte de utilizare configurează bucket-uri private, autorizare per obiect și URL-uri temporare. Nu accepta o cale trimisă de client drept dovadă de acces.

## Licențe și integritate

- access_role verifică la fiecare instrucțiune apartenența și licența. Fără licență sau în suspended accesul operațional este blocat. read_only permite numai citirea. active trece efectiv la citire la expires_at. Numai grace_period explicit prelungește scrierea până la grace_until. Nu este necesar un cron. validate_key verifică cheia unui admin deja autorizat. Activarea prin API și limitarea încercărilor aparțin pasului 3.
- Sloturile sunt întregi unice în școală, între 1 și limita categoriei de resursă. NULL arhivează resursa. La reducerea limitei compactează întâi sloturile. Blocarea licenței serializează alocările la READ COMMITTED. Un instructor fără slot pierde accesul.
- lessons materializează fiecare apariție a recurenței. Trei constrângeri GiST exclud suprapunerea pentru instructor, vehicul și elev. Intervalul include pauza de după ședință. La rezervare și pornire se verifică alocările și valabilitatea RCA/ITP pentru data finalului în România. Anularea eliberează intervalul. Folosește anularea în locul ștergerii fizice.
- expirations oferă days_left pentru alerte la 30, 14 și 3 zile. consumption folosește plinuri consecutive. balances însumează plățile în lei per obligație. Corecțiile de plată sunt înregistrări negative motivate. Numerotarea printed este atomică per serie. Șabloanele HTML se versionează prin inserare și trebuie sanitizate înainte de randare.
- Jurnalul este append-only pentru rolurile aplicației. Reține actorul, operația și valori critice selectate, inclusiv sume și alocări. Administratorul bazei rămâne privilegiat. Pentru protecție față de acesta este necesară arhivare externă imuabilă.
- UUID-urile pot fi generate offline. La sincronizare verifică revision în condiția UPDATE și tratează zero rânduri ca posibil conflict sau acces revocat. Nu presupune că o operație locală a fost acceptată de server.

## Înainte de producție

Verifică RLS prin JWT reale pentru fiecare rol, concurența cu sesiuni separate, retenția datelor personale și restaurarea backupurilor. Testele locale nu acoperă aceste scenarii. Schema nu stochează parole ARR.

## Editor de documente și caietul cursantului

Pentru o instalare existentă cu primele trei migrații aplicate, rulează db/004.sql și db/005.sql înainte de actualizarea clientului. Aceasta introduce drafts și extinde sincronizarea tranzacțională. Administratorul și secretariatul lucrează cu toate formularele. Instructorul poate vedea și completa doar caietul elevilor alocați.

1. Din Elevi sau Dosare alege Documente în dreptul elevului. Instructorii folosesc butonul Caiet.
2. Selectează formularul. Datele preluate din fișă pot fi corectate pe document. Salvează pentru a păstra exemplarul elevului. Modificările din editor nu rescriu fișa sursă. „Reia datele elevului” înlocuiește modificările locale cu valorile actuale. Verifică și semnează din nou după editare.
3. Caietul citește ședințele finalizate și întrerupte, inclusiv semnăturile existente. Doar ședințele finalizate intră în total. În fișa teoretică adaugă data, tema, durata în minute și profesorul.
4. Folosește Previzualizare, apoi Tipărește / PDF. Pe telefon, selectează imprimanta sau opțiunea PDF a sistemului. Pentru loturi, bifează elevii și selectează documentele în dialogul de tipărire. Dosarul complet exclude chitanțele și pagina personalizată, care se pot selecta separat.
5. În Formular personalizat încarcă o singură pagină de fundal din PDF, PNG sau JPG. Pagina este convertită în imagine local, fără păstrarea caracteristicilor interactive ale PDF-ului. Adaugă rubrici și ajustează poziția procentuală față de colțul de sus din stânga. Semnăturile apar sub pagină și pot ocupa o pagină separată la imprimare. Verifică scara printr-o probă.
6. Administratorul poate salva titlul și textul generic sau fundalul și pozițiile rubricilor automate ca model pentru școală. Folosește numai modele goale, fără date personale. Rubricile cu text liber din imagine apar doar în exemplarul elevului.

Documentele sunt modele de lucru. Datele dinamice, inclusiv ședințele și soldurile, pot evolua după salvare. Pentru arhivă exportă exemplarul final semnat ca PDF. Editorul nu este un sistem de arhivare juridică sau de semnare calificată.

## Separarea conturilor și a școlilor

Pentru o instalare cu 001–004 aplicate, rulează db/005.sql în proiectul Supabase înainte de a publica noul client. Sincronizează mai întâi dispozitivele care au operații în așteptare. După actualizare, autentifică-te din nou.

- Folosește câte un cont Auth individual pentru fiecare persoană. Un administrator adaugă contul la școală și îi atribuie rolul local. Drepturile pot diferi între școli.
- Un singur acces activ deschide școala direct. Pentru mai multe, utilizatorul alege școala după autentificare și poate folosi „Schimbă școala” când are internet. Salvează formularele înainte de schimbare. Administratorul platformei are o vedere separată pentru licențe.
- Accesul este verificat prin RLS. Funcția my_schools returnează doar apartenențele active ale contului și informațiile necesare despre licență. Tabelele operaționale sunt încărcate pentru o singură școală.
- Sesiunea conectată aparține filei browserului. Pentru a reîncărca offline este necesară o sesiune validă în acea filă și o verificare online în ultimele 24 de ore. Deconectarea elimină copiile sincronizate ale contului. Loturile nesincronizate sunt păstrate separat în IndexedDB pentru a nu pierde modificări. Nu folosi același profil de browser pe dispozitive partajate pentru date sensibile. Memoria locală nu este criptată de aplicație. Revocarea accesului necesită reconectare pentru a fi detectată.
- Demo rămâne un singur spațiu fictiv local. Testele SQL folosesc inclusiv identificatori identici în două școli. Testul tests/schools.mjs se rulează cu serviciul local de test precizat în fișier și simulează răspunsurile Supabase.
