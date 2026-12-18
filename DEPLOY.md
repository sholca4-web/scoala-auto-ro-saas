# AutoPilot Pro pe Cloudflare Pages

Fluxul AutoPilot rulează pe GitHub Actions. Cererile de integrare în main rulează numai testele. Un push în main sau Run workflow pe main rulează testele, reconstruiește aplicația cu Supabase și publică pe https://autopilot-pro-ro.pages.dev. Nu este necesar un al doilea proiect Pages. Folosește ramuri și verifică modificările fluxului înainte să le integrezi.

## Configurare în GitHub Actions

În Settings → Secrets and variables → Actions configurează următoarele valori.

- Variabila AUTOPILOT_PUBLIC_KEY conține cheia publicabilă sb_publishable_ a proiectului Supabase konlpagykgyxnqemqscx.
- Secretul CLOUDFLARE_ACCOUNT_ID identifică contul care deține proiectul autopilot-pro-ro.
- Secretul CLOUDFLARE_API_TOKEN are permisiunea Account → Cloudflare Pages → Edit, limitată la contul respectiv. Folosește un token dedicat și rotește-l dacă expiră.
- Secretul AUTOPILOT_DB_URL devine necesar la prima migrare nouă. Folosește URI-ul Session pooler din Supabase → Connect pentru postgres.konlpagykgyxnqemqscx pe portul 5432, cu parola codificată URL. Conexiunea folosește TLS cu verificarea certificatului. Păstrează accesul de scriere la repository doar pentru persoane de încredere.

## Schimbări SQL

Proiectul existent are deja versiunile 20261218084539, 20261218084559, 20261218084627, 20261218111309 și 20261218170127. Nu rula din nou db/001–007 pe producție. Testele folosesc o bază temporară cu autentificare simulată. Acestea nu reproduc configurarea completă a serviciului Supabase.

1. Verifică backupul, pregătește revenirea și folosește o schimbare compatibilă cu versiunea aflată online. Sincronizează datele offline înainte de intervenții incompatibile.
2. Adaugă un singur fișier supabase/migrations/YYYYMMDDHHMMSS_nume.sql, fără comenzi de tranzacție. Nu modifica migrările publicate.
3. Verifică testele și SQL-ul din main. Publicarea automată se oprește dacă există o migrare neaprobată.
4. În Actions → AutoPilot → Run workflow, selectează main și introdu exact numele fișierului în migration. Versiunile și ordinea se verifică înainte de execuție. Scriptul aplică schimbarea și înregistrează versiunea într-o tranzacție.
5. Dacă publicarea site-ului eșuează după commitul SQL, baza rămâne actualizată. Reia Run workflow cu câmpul gol. Pentru revenirea site-ului, folosește Deployments în Pages sau revino la codul anterior pe main păstrând istoricul migrărilor. Pentru baza de date folosește o migrare corectivă separată.

## Verificare locală

Rulează npm ci, npx playwright install chromium și bash tests/ci.sh într-un director de test. Testele construiesc temporar varianta demo în out. Pentru producție folosește fluxul de publicare. Acesta verifică existența configurației Supabase și compară pagina publică și sw.js cu fișierele generate.

## Administrarea platformei
Migrarea db/006.sql creează o copie inițială a rândurilor din auto_ro înainte de modificare. auto_backup.daily păstrează ultimele 30 zile în baza curentă, la 02:15 UTC prin pg_cron. Nu protejează împotriva pierderii întregului proiect. Verifică rezultatele în cron.job_run_details și spațiul utilizat. Nu sunt incluse auth sau obiectele din Storage. Versiunile licențelor se restaurează în Recuperare (ultimele 200 din 30 zile). Pentru alte tabele, un operator de bază de date trebuie să compare rows_json într-o bază izolată cu schema de la data salvării, apoi să restaureze selectiv, respectând referințele între școli. Nu publica schema auto_backup prin API.

Invitațiile cer confirmarea adresei în Supabase Auth. Adaugă https://autopilot-pro-ro.pages.dev în lista de redirectări permise. Transmite linkul aplicației separat. Accesul Super Admin rămâne separat de invitațiile la școli. Înainte de activarea TOTP, păstrează în siguranță o copie a factorului. Datele locale ale școlii sunt criptate AES-GCM cu cheie stocată în același browser. Acest mecanism nu protejează împotriva accesului la browserul deblocat.

## Grupe și formulare

Versiunea 20261218170127 corespunde fișierului db/007.sql. Este aplicată în proiectul AutoPilot. Copia anterioară a rândurilor modificate se identifică în auto_backup.history prin operația PRE_GROUPS.

1. Completează în Setări datele școlii și Date pentru formulare.
2. În Grupe și serii adaugă seria, grupa și intervalul de școlarizare. Pentru fiecare disciplină poți indica un interval pe zi, de exemplu 08:00-10:00.
3. Adaugă elevul în grupă sau selectează un elev existent din aceeași categorie. Numărul intern este separat de cel primit în Registrul Electronic Național. Completează manual numărul oficial.
4. Salvează și tipărește deschide previzualizarea. Pentru o corecție salvată folosește Date pentru formulare. Modifică doar exemplarul permite ajustări temporare înainte de imprimare.
5. Tipărește caietul separat de restul dosarului pentru imprimare duplex, A4 peisaj, 100%, latură scurtă, o pagină PDF per față. Nu mai activa opțiunea broșură în imprimantă. Pentru imprimare manuală fă un test cu o coală și verifică orientarea alimentatorului.
6. Verifică formularele, planul de învățământ și clauzele cu școala înainte de utilizare. Modelul de contract include secțiunile din prima pagină primită. Tabelul ARR este pentru verificare locală. Nu transmite date către ARR.
