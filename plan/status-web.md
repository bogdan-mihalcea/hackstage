# Stare · pista W (web și server)

Actualizat: sâmbătă, 12 dec, 14:31.

## Blocul curent

**10:45–13:30 · Primul clip și probele telefoanelor** → următorul control: **12:00** (aplicația afișează răspunsul de la `/api/ping`, trecând de parolă), apoi **12:30** (un plan scris de mână se randează și se redă în aplicație).

Controlul de la 10:45: linkul HTTPS cu parolă **există** (tunel ngrok, vezi „Adresa demo”). Netestat încă în browserul unui telefon, pe date mobile.

## Făcut

- Proiectul `web/`: Laravel 13 + Inertia 3 + Vue 3 + TypeScript + Tailwind 4 (kitul oficial Vue, fără autentificare, Pest, SQLite local).
- Tema Seed (culorile cu sens fix, în `web/resources/css/app.css`) și fontul Bricolage Grotesque pentru titluri, cu subsetul Latin Extended.
- Prima pagină (ecranul 1 din `plan/02`) și pagina provizorie `/studio`. Verificate la 1440, 390 și 320 px.
- Tunelul ngrok spre `seed.test`, cu HTTP Basic; serverul are încredere în antetele proxy-ului.
- `GET /api/ping` → `{"ok": true, "name": "Seed", "time": "<ISO 8601, UTC>"}`, fără cookie-uri. Verificată prin tunel: 401 fără parolă, 200 JSON cu parolă.

- Prima pagină, varianta „wow” (cererea lui W): fotografie de festival pe tot ecranul, trei telefoane cu formatele de clip, GSAP 3.15 cu ScrollTrigger (titlu, paralaxă, scena fixată la derulare „Ce iese dintr-o piesă”).
- Zece imagini generate cu AI pentru prima pagină (`web/public/images/landing/`), setul vesel de festival pe plajă. Fără text, logo-uri sau festival real; oamenii sunt fictivi. Pe pagină sunt marcate „Imagine generată cu AI” / „Conține imagini generate cu AI”.
- Tunelul ngrok repornit la 11:16 și verificat din nou (401 fără parolă, 200 cu parolă pe `/api/ping`).

- Prima pagină refăcută după macheta din planul de ecrane și publicată pe `main` (12:00): deschidere cu colajul de trei telefoane, stickere, cuvinte evidențiate și bare de energie; secțiunile Formate · Cum merge (scenă fixată la derulare) · La festival · Dovada; final cu două rânduri de clipuri și sloganul. Verificată la 1440, 390 și 320 px, fără erori în consolă și fără derulare pe orizontală. Pagina provizorie `/lab` e ștearsă.

- Prima pagină, varianta cu scene la derulare, publicată pe `main` (14:31). Fiecare secțiune are înălțimea unui viewport pe desktop și la 390×844:
  - deschiderea (colaj de telefoane, stickere, bare de energie);
  - „Formate”: titlu mare în stânga, telefon în dreapta, apoi carusel de telefoane cu explicații (fixată, GSAP);
  - „Cum merge”: patru panouri pe orizontală, pas cu pas (fixată, GSAP);
  - „La festival”: un telefon mare, apoi ecranul plin de telefoane și mesajul de final (fixată, GSAP);
  - „Dovada” și finalul cu rândurile de clipuri, sloganul și subsolul.
  Verificat de orchestrator: înălțimile secțiunilor la 1920×1080, 1440×900, 1366×768, 1280×720, 390×844, 360×640, 320×640; capturi la 1440×900, 1280×720 și 390×844; fără erori în consolă, fără derulare pe orizontală. La 360×640 și 320×640 deschiderea și „Dovada” sunt mai înalte decât ecranul (nu încape conținutul).

## În lucru

- Nimic delegat acum.

## Urmează

1. Motorul video: un plan scris de mână → MP4 1080x1920 (controlul de la 12:30).
2. Baza de date: MySQL în loc de SQLite, înainte de cei doi workeri ai cozii.
3. Piesa, LRC-ul și imaginile autorizate urcate pe server; fișierul fontului Bricolage Grotesque cu licența OFL în repo (pentru GD).

## Bug-uri cunoscute

- `herd parked` se blochează pe acest laptop. `herd link` merge.
- Cu serverul de dev pornit (`php artisan dev`), Tailwind nu regenerează CSS-ul când apar fișiere `.vue` noi: `touch web/resources/css/app.css` îl repară.
- Cât rulează serverul de dev, paginile web deschise prin tunel n-au stiluri (cer `[::1]:5173`). Rutele `/api` și fișierele media nu sunt afectate. Pentru pagini prin tunel: oprește serverul de dev și rulează `npm run build`.
- În stilurile `scoped` din Vue, `:global(.a) .b` devine o regulă pe `.a` singur. A fixat greșit toată scena „Cum merge” peste „Formate”; se scrie `.a .b`.
- Implementatorul (gpt-6-luna, xhigh) a expirat la o sarcină mare dată dintr-o bucată. Sarcinile se dau în pași mici, cu commit după fiecare.

## Decizii

- Kitul oficial Vue cu `--no-authentication`: planul nu are conturi Seed, accesul e HTTP Basic.
- SQLite local la schelet: zero configurare; `plan/03` cere MySQL.
- Fără Laravel Boost: ar fi scris fișiere de agent în `web/`, peste regulile din `AGENTS.md`.
- Prima pagină completă e de nivelul 2 în `plan/02`; făcută acum la cererea lui W.
- **Prima pagină înaintea motorului video (decizia lui W, ~11:00)**: „hai să terminăm landing-page-ul prima oară”. Risc: controlul de la 12:30 (primul MP4 în aplicație) nu are nimic în lucru.
- Tonul primei pagini: vesel, hype, festival (cererea lui W). Fără numele, logoul sau un parteneriat al vreunui festival real (`plan/08`).
- Macheta primei pagini din planul de ecrane (captură din aplicația de repetiție) e folosită doar ca referință vizuală, la cererea lui W: fără cod sau imagini copiate, fără textele ei vechi (nume de platforme). „Dovada” arată doar ce se poate verifica în demo, fără cifre nemăsurate; „La festival” e marcat ca scenariu.
- Tunelul a căzut de două ori între 12:21 și 12:29 („heartbeat timeout”: rețea sau laptop adormit), nu a fost oprit; procesul s-a reconectat singur. Un script de supraveghere cu `caffeinate` a fost refuzat de permisiuni: laptopul trebuie ținut treaz de W.
- Contul de tunel `demo` cu parola de 8 caractere cerută de ngrok (cererea lui W, 11:22), pe lângă contul echipei.
- Skillul `dickwu/apple-design-skill` (MIT) folosit doar ca îndrumar de design; nimic copiat în repo.
- **ngrok pentru server (decizia lui W, 10:44)**, ca W și M să lucreze pe același server. `plan/03` și `plan/09` acceptă un tunel doar ca ajutor de construcție și cer un hosting stabil la predare: rămâne de hotărât de oameni înainte de predare.
- Lucrăm doar pe `main`, fără ramuri (decizia lui W): `git pull --rebase` înainte de fiecare push.
- Parola e pusă de ngrok (politică de trafic), nu de Laravel: un singur utilizator deocamdată. Cei doi utilizatori (echipă / evaluatori) și `is_stage` vin în tura de noapte.

## Biblioteci și licențe de declarat la predare (`plan/09`) — de verificat cu `composer licenses` și `package.json`

- Laravel 13, Inertia (Laravel + Vue 3), Wayfinder, Tinker: MIT.
- Vue 3, Vite / Vite+, Tailwind CSS 4, TypeScript (Apache-2.0), clsx, tailwind-merge: MIT, unde nu scrie altfel.
- Pest, Larastan, Pint (doar dezvoltare): MIT.
- Fontul Bricolage Grotesque: OFL 1.1 (servit din build, prin Bunny Fonts).
- GSAP 3.15 (cu ScrollTrigger): licența standard „no charge” a GSAP, nu MIT.
- Imaginile primei pagini: generate cu AI (Codex), de declarat ca atare.
- ngrok: serviciu extern, folosit ca tunel.

## Adresa demo

- Local: `http://seed.test`.
- Public: `https://reboot-antitoxic-tux.ngrok-free.dev` (domeniul fix al contului ngrok), cu HTTP Basic. Utilizatorul și parola se dau în privat; nu intră în repo.
- Tunelul rulează pe laptopul lui W și se oprește când laptopul doarme. Repornire (politica cu parola e în `~/.config/seed/ngrok-policy.yml`, în afara repo-ului):
  `ngrok http seed.test:80 --host-header=rewrite --traffic-policy-file="$HOME/.config/seed/ngrok-policy.yml"`
- Pentru M: cererile aplicației trimit și antetul `ngrok-skip-browser-warning: 1`, altfel ngrok poate răspunde cu pagina lui de avertizare în loc de JSON.
