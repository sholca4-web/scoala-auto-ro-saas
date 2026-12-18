# Școala Auto RO · Pasul 1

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

Verifică RLS prin JWT reale pentru fiecare rol, concurența cu sesiuni separate, retenția datelor personale și restaurarea backupurilor. Testele locale nu acoperă aceste scenarii. Interfața, sincronizarea, generarea PDF, notificările și extensia ARR urmează în pașii următori. Schema nu stochează parole ARR.
