# AutoPilot PRO — verificări înainte de lansarea comercială

## Rezultatele verificării tehnice

- La verificare, toate tabelele auto_ro aveau securitatea la nivel de rând activată. Testele locale folosesc roluri simulate și verifică izolarea datelor școlilor, invitațiile, accesul Super Admin cu autentificare în doi pași, dispozitivele și refuzul accesului unui instructor la copii CI. Comanda npm audit --omit=dev a raportat zero probleme cunoscute în dependențele de producție la data testului. Aceste verificări nu constituie audit independent sau certificare juridică.
- Copia CI se salvează la alegere, în spațiul privat autopilot-ci. Politicile permit doar administratorilor și secretariatului școlii cu acces de scriere să citească, adauge și șteargă copia unui elev existent. Fișierul se identifică prin școală și elev. Nu se includ numele sau CNP în cale. Fotografiile mai vechi din baza de date rămân accesibile. Nu se șterg automat la arhivarea elevului.
- Înainte de deschiderea către clienți, verifică în două școli de test fluxul real de încărcare, tipărire și ștergere cu o imagine de test. Testele automate înlocuiesc serviciul Storage cu tabele locale. O copie de act se păstrează doar dacă există un temei și o necesitate documentate.
- Dispozitivul este identificat la nivel de profil de browser. Pentru conturi cu risc ridicat, activează aprobarea manuală înainte de prima autentificare. Revocarea nu elimină datele deja descărcate. Modul offline utilizează stocare în browser. Folosește dispozitive dedicate cu criptare de disc și blocare automată. Sincronizează și deconectează contul la final, mai ales pe dispozitive folosite de mai multe persoane.

## Continuitate

- Programarea auto-ro-daily rulează la 02:15 UTC. Reține copii zilnice ale tabelelor auto_ro în auto_backup.daily timp de 30 zile în același proiect. Verifică data ultimei copii în Consum și rezultatele programării în Supabase. Verifică separat operațiile BASE din history, care nu expiră automat.
- Copiile nu acoperă auth, auto_devices și fișierele din Storage. Înainte de a prelua date de producție de la alte școli, stabilește o destinație separată, criptată, cu acces limitat și retenție contractuală pentru exporturile bazei și fișierelor. Include o procedură de reînrolare a conturilor. Nu salva exporturi cu date personale în GitHub.
- Pentru recuperarea licenței, folosește Recuperare după verificarea școlii și a versiunii. Pentru alte date restaurează într-un mediu izolat, verifică schema, relațiile și apartenența la școală. Compară cu starea curentă și exclude înregistrările care trebuiau șterse între timp. Nu suprascrie producția la test.
- Testul tests/scale.sql rulează doar în PGlite prin bash tests/ci.sh. Creează 50 de școli și 10.000 de elevi, reconstruiește înregistrările din snapshot și compară toate coloanele. A trecut și verificarea doar în citire a celor 9 rânduri din copia reală din 21 decembrie 2026. Acestea nu validează restaurarea întregii infrastructuri sau timpul de răspuns sub sarcină concurentă.
- Urmărește lunar traficul și costul real. Pragurile din Consum folosesc limitele de referință Free. Spațiul ocupat de istoricul zilnic crește cu volumul bazei. Testează separat sincronizările simultane și pregătește încărcarea incrementală înainte de extindere.

## Protecția datelor

Stabilește împreună cu fiecare școală cine este operator și cine este persoana împuternicită. Documentează condițiile de prelucrare, furnizorii, regiunile, transferurile, temeiurile, duratele pentru elevi, dosare, copii, jurnale și backupuri, inclusiv reguli pentru minori. Verifică necesitatea unei evaluări de impact. Formalizează acordurile conform art. 28 și informarea persoanelor vizate înainte de colectare. Ghidul tehnic nu ține loc de informare juridică.

Pentru cereri de acces, rectificare sau ștergere, verifică identitatea și școala, consemnează cererea și temeiurile de păstrare, verifică exporturile și copiile offline și înregistrează soluționarea. La incidente, izolează accesul, conservă probele și notifică operatorul fără întârziere nejustificată. Operatorul evaluează obligațiile din articolele 33 și 34 GDPR.

## Vânzare

Tarifele publicate sunt orientative. Configurează în Școli → Abonament limitele, prețul lunar și perioada. Înregistrarea încasării și prelungirea licenței sunt acțiuni separate. Nu se debitează carduri și nu se emit facturi fiscale automat. Notificările de expirare apar în aplicație. Înainte de contractare, stabilește prețul final, tratamentul TVA, condițiile de suport, încetare și export.
