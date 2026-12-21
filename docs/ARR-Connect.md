# AutoPilot ARR Connect 0.2.0

## Instalare unică
1. Super Admin deschide Centru → Funcții, selectează școala și activează ARR Connect. Modulul este inițial oprit.
2. Administratorul școlii deschide Centru → ARR Connect pe https://autopilot-pro-ro.pages.dev/ și descarcă arhiva. Extrage într-un folder permanent.
3. În Chrome 120+ accesează chrome://extensions și, dacă politica dispozitivului permite, activează modul dezvoltator și încarcă folderul despachetat. Elimină orice extensie experimentală veche. Chrome cere instalare locală explicită în lipsa unei publicări în magazin.
4. Reîncarcă aplicația, verifică conexiunea, asociază browserul și selectează o fișă fictivă. Păstrează aplicația deschisă în timpul lucrului. Rezultatul apare în Centru și în fila locală.

## Limite și recuperare
Identificatorul instalării nu este o parolă. RPC-ul verifică sesiunea, rolul, dispozitivul sau accesul proprietarului și modulul școlii. Coada PostgreSQL păstrează doar identificatori, stare și coduri de simulare. Workerul acceptă mesaje din pagina principală a originii configurate și lucrează exclusiv cu datele fictive incluse. Un mesaj local nu este dovada autorizării unei operațiuni reale.

Operațiunile neîncepute se reiau la reconectare. O operațiune preluată este marcată incertă înainte de execuție. Verifică fila și închide manual cazul înainte de reluarea cozii. Nu există retransmitere automată. La conflict, CAPTCHA sau formular schimbat verifică manual situația. Deconectarea anulează operațiunile în așteptare. Dezactivarea din Funcții blochează comenzile noi pe server, fără a opri o simulare deja lansată.

## Livrare
Aplică db/017.sql după 016. Rulează npm ci și npm run arr:build. Arhiva este public/AutoPilot-ARR-Connect.zip. tests/ci.sh verifică SQL și adaptorul în DOM. GitHub Actions verifică separat extensia în Chromium cu origine simulată și distribuie arhiva doar la succes. Pentru revenire dezactivează modulul, păstrează istoricul, dezinstalează extensia și restaurează ultima livrare stabilă a site-ului. Coloanele noi sunt opționale. Nu reactiva vechiul prototip.

Etapa reală necesită verificarea portalului corect pentru școli, permisiunilor și formularelor autorizate, autorizare individuală pe server pentru fiecare operațiune și reconcilierea rezultatului. Nu există acces ARR oficial, stocare de parole sau rezolvare automată CAPTCHA.
