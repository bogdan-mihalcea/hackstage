# Stare · pista W (web și server)

Actualizat: sâmbătă, 12 dec, 17:00.

## Blocul curent

**13:30–16:30 · Lotul**, apoi **16:30–18:30 · Corectura și aprobarea**. Partea de server a controalelor de la 15:30, 16:30 și 18:30 e gata și verificată de orchestrator prin tunel (15:49): lot nou (6 clipuri în ~28 s) → corectură în cuvinte („Înlocuiește gașca din primul cadru cu ochelarii roz. Păstrează restul.” → v2 randată în ~12 s, cu „Ce am înțeles”) → o cerere imposibilă primește explicație → aprobare → token → `IssueKit` → `POST /api/k/{token}/open` (ruta lui M) răspunde cu kitul. **Neverificat încă în aplicație, pe telefon** (cu M).

**Împărțirea serverului, de la 14:45 (`plan/03`, „Împărțirea serverului”):**
- W: piesa, LRC-ul, footages, fragmentele, variantele, versiunile, motorul video, lotul, corectura, aprobarea și `versions.kit_token`, studioul.
- M: tot ce vine după token (`kits`, `kit_opens`, `fan_clips`, campaniile, RenderFanClip, `/api/k/…`, `/api/fan-clips/…`, `/k/{token}`, rezultatul, zidul), în `web/app/Kits/`, `web/app/Campaigns/`, `web/routes/kits.php`, `web/resources/js/pages/kit/`, `web/resources/js/pages/campaigns/`.
- **W nu creează** migrațiile `fan_clips` și `kit_opens` și nu scrie RenderFanClip. Nu atingem fișierele lui M.
- Legătura: la aprobare, W generează tokenul și cheamă `App\Kits\IssueKit::run(...)` cu `token`, `version_id`, `title`, `artist`, `fan_prompt`, `song_audio_path`, `fragment_start`, `fragment_end`, `lyrics`, `clip_video_path`, `clip_poster_path`, `ai_label`.

## Făcut

- **Protecția înregistrării de scenă și stările de eșec** (17:00, pe `main`, după consultul Astra „publicați după remedieri”): `App\Access\Viewer` + `SEED_TEAM_USERS` (pus în `web/.env` local), `php artisan seed:demo-song --stage`, `App\Songs\ExpireStaleWork` + `seed:expire-stale`. Verificat de orchestrator prin tunel: contul echipei vede și redă copia de scenă (piesa 2); contul `demo` primește 404 pe listă, lot, MP4, poster, corectură, aprobare, generare și pagina piesei; piesa obișnuită merge pentru ambele. Remedii aplicate: clipurile se servesc cu `Cache-Control: private, no-store`; fereastra de expirare se numără de la pornirea jobului; verificarea la polling rulează cel mult o dată la 20 s pe piesă; alegerea AI respinsă se scrie în jurnal.
- **Transcrierea cu MLX Whisper** (17:00, pe `main`, pornită local cu `SEED_WHISPER=true`): o piesă fără LRC ajunge la „Verifică versurile” cu timpi pe cuvânt și refren marcat automat; opțional, versurile scrise ajută transcrierea. Probat de orchestrator prin clasele noi pe 7 s de voce sintetică: 4,3 s. **Neprobat pe o piesă cântată și prin formularul din studio.** 206 teste trec cu setările implicite.

- **AI real prin Codex CLI local** (16:18, pe `main`; pornit în `web/.env` cu `SEED_AI_DRIVER=codex`, `SEED_CODEX_BINARY`, `SEED_CODEX_HOME`, `SEED_CODEX_MODEL=gpt-6-luna`). Verificat de orchestrator prin tunel: lot cu fragmente, motive, texte POV și mesaje alese de model în 33 s (`ai_mode` = `codex`); corectură liberă („pune steagul la început și scrie sus ceva despre vara care nu se termină”) → răspuns în 8 s, v2 cu `changes.mode` = `codex`; „schimbă piesa” → respingere cu explicație în 6 s. 148 de teste trec (testele țin driverul oprit).

- **Studioul web** (15:58, pe `main`): `/studio` cu lista pieselor și formularul „Piesă nouă” (audio + LRC + 4–12 imagini sau filmări, cu etichete), jobul `PrepareSong`, pagina piesei cu „Verifică versurile” (redare pe rând, text, timpi, Refren/Strofă, ștergere) și pornirea lotului; `POST /songs`, `POST /songs/{id}/lyrics`, `/media/songs/…`. Văzut de orchestrator la 1440 și 390 px, fără erori în consolă; drumul complet prin formular l-a rulat implementatorul în browser. 114 teste trec.

- Jobul lotului folosește `App\Ai\ChoosesFragments` când e legat: răspunsul e validat în cod (`web/app/Songs/FragmentsFromAi.php`), altfel rulează regulile, cu `ai_mode` = `simulat`.

- **Aprobarea și corectura în cuvinte** (15:49): `POST /api/variants/{id}/approve` (token de 10 caractere, `App\Kits\IssueKit::run`, repetabilă), `POST /api/variants/{id}/correct` (`request_id`, AI simulat, „Ce am înțeles”: `changed` / `kept` / `rejected`, respingere cu explicație), `lot` cu `kit`, `corrections_count`, `correction_seconds`. 81 de teste trec.
- **Motorul, finisat:** versurile Lumină pe cuvânt, mișcare lentă pe imaginile statice, „Netrimis” mai mare. Un clip de 13 s iese în ~6,5 s singur (~13 s când se randează trei deodată).

- **Motorul video** (`web/app/Video/RenderPlan.php`): un plan → MP4 1080x1920, 30 fps, H.264 + AAC (loudnorm), eticheta AI vizibilă și în metadate, cartonașul POV, bula „Mesaj netrimis”, versurile pe rând, pista `mov_text`, posterul. Un clip de 8 s iese în ~1,7 s. Fontul Bricolage Grotesque ExtraBold + `OFL.txt` sunt în `web/resources/fonts/`.
- **Datele și lotul artistului:** tabelele, parserul LRC, piesa de probă (`php artisan seed:demo-song`, `POST /songs/demo`), fragmente după reguli („AI simulat”), planurile celor trei formate, joburile `GenerateBatch` și `RenderVersion`, rutele `GET /api/songs`, `GET /api/songs/{id}/lot`, `POST /api/songs/{id}/generate` (cu `request_id`), `GET /media/versions/…` cu `Range`. 32 de teste trec.
- Doi workeri porniți de orchestrator: `queue:listen --queue=priority` și `--queue=priority,default` (jurnale în `web/storage/logs/queue-*.log`). Serverul de dev ascultă separat `default`.
- Politica ngrok lasă `/tiktok/…` fără parolă (cererea lui M, pentru întoarcerea de la login); restul cere parolă în continuare. Tunelul a fost repornit la 15:08 (~2 s).
- Limita de upload: PHP și nginx-ul Herd au deja 500M.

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

- **Importul piesei din link, pe `main` (17:20).** `POST /songs/import` (404 dacă `SEED_LINK_IMPORT` e oprit sau cererea nu e a echipei), bifă de drepturi obligatorie, comutator „Fișier audio” / „Link” în studio. YouTube și YouTube Music: se păstrează doar id-ul videoclipului. Spotify și Apple Music: titlul și artistul se iau de pe paginile lor publice, apoi primul rezultat din căutarea pe YouTube; pagina piesei arată videoclipul ales și „găsit prin căutare”. Limite: 10 minute, 60 MB. Piesa importată e `is_stage` (doar echipa). Coloană nouă `songs.import_source`. Verificat de orchestrator cu un link Apple Music real, prin formular: descărcare ~12 s, transcriere ~20 s, `versuri` în 32 s, 62 de rânduri; piesa de probă a fost ștearsă. Formularul în modul „Link” n-a fost apăsat într-un browser de orchestrator (ruta a primit cererea prin curl). Pornit doar în `.env`-ul local.

- **Lotul, corectura și aprobarea în studioul web, pe `main` (17:35).** Pagina piesei arată cele șase clipuri pe fragmente, cu eticheta AI ca text, comutare între versiuni, corectură în cuvinte cu „Ce am înțeles”, aprobare cu linkul kitului și cod QR (biblioteca `qrcode`, MIT — de trecut la licențe). Folosește API-ul existent. Implementatorul a făcut fluxul real pe piesa 1 (corectură, refuz, aprobare, reîncărcare); orchestratorul a văzut capturile la 1440 și 390 px și a rulat verificările (245 de teste). Linkul kitului se construiește acum pe `SEED_PUBLIC_URL` (adresa tunelului, în `.env`-ul local), ca QR-ul afișat pe laptop să meargă de pe telefon; verificat: pagina kitului răspunde 200 prin tunel. QR-ul nu a fost scanat cu un telefon.

- **Versuri căutate pe internet înainte de Whisper, pe `main` (17:50).** Sursa: LRCLIB. Rândurile sincronizate sunt baza; fiecare rând e verificat pe cuvintele auzite de Whisper; zonele în care textul găsit nu e ce se aude rămân pe transcriere; sub 30 % rânduri verificate → doar transcriere. `SEED_LYRICS_LOOKUP=true` în `.env`-ul local (implicit oprit), `lyrics_source = 'internet'`, comanda `seed:refresh-lyrics {song}`. Prima livrare a stricat timpii pe piesa reală și a fost refăcută (o reluare cu date reale, ținute în scratchpad). Verificat de orchestrator: importul videoclipului oficial „Jackpot” (`FvR0PUXKhrg`) → piesa 5, `is_stage`, 51 de rânduri cu textul găsit, 45 cu timpi pe cuvânt, în 28 s; `demo` primește 404. 290 de teste trec.
- **Piesa 5 = „Jackpot” din videoclipul oficial** (versurile publicate se potrivesc pe 49 din 51 de rânduri); **piesa 3** e altă versiune a piesei (YouTube `3asl6kNjkVE`: strofa a doua și puntea diferă, 34 din 51), rămasă pe versurile transcrise. W alege care rămâne; cealaltă se șterge.
- Alegerea AI-ului nu mai e aruncată când refrenul ales începe imediat după versul ales (rândul de intrare în refren se suprapunea cu versul → „AI simulat”): refrenul se păstrează exact cum a fost ales. Lotul 2 al piesei 5: `codex`, șase clipuri în 28 s.

- **Cadre din videoclipul de pe YouTube când importul din link vine fără imagini, pe `main` (18:11).** 8 clipuri de ~5 s tăiate la schimbările de cadru (`origin = 'videoclip'`, etichetă „Videoclip m:ss”, coloană nouă `footages.poster_path`); planurile împart cadrele mai lungi decât clipul-sursă. yt-dlp primește acum un runtime JavaScript (`SEED_NODE_BINARY`, `yt-dlp[default]`): fără el descărcarea video era limitată (14 MB în 172 s) sau refuzată — așa a eșuat importul lui W (piesa 6); cu Node durează ~17 s. Verificat de orchestrator: import fără imagini → piesa 7 în 70 s (sunet 15 s, cadre 30 s, versuri 20 s), lot `codex` în 45 s, cadre din clipuri privite (ecran plin 9:16, „Montaj asistat de AI”, versuri corecte). 307 teste trec.
- **Controlul de la 18:30, partea de server (18:11):** pe piesa 7, „Înlocuiește Videoclip 1:29 din primul cadru cu Videoclip 0:16. Păstrează restul.” → v2 `gata` în 6 s, `changes.mode: codex`, „Cadrul 1: Videoclip 1:29 → Videoclip 0:16”, restul păstrat. Aprobarea și QR-ul pe piesa de scenă așteaptă protecția kiturilor de la M; în aplicație, pe telefon, nu a verificat nimeni de pe pista W.

- **Baza de date golită și refăcută de la zero (18:21, cererea lui W: „șterge tot ce e pe server și fă de la 0 cu Jackpot”, „din baza de date, nu aplicația”).** Șterse: toate piesele cu loturile și clipurile lor, cererile API, kiturile, deschiderile de kit (tabelele lui M `kits` și `kit_opens`; `fan_clips`, `campaigns`, `campaign_entries`, `tiktok_accounts` erau deja goale). Copie de siguranță în afara repo-ului: `/Users/catalin/.config/seed/backup-1819` (baza SQLite și dosarele `songs`, `media`, `stage-song`, ~450 MB) — de șters la sfârșitul evenimentului, conține sunetul piesei. `demo-song` (materialele piesei de probă) a rămas. **Acum există o singură piesă: 1 = „Jackpot” / The Motans**, importată din `https://www.youtube.com/watch?v=FvR0PUXKhrg` fără imagini: `is_stage`, 51 de rânduri de versuri de pe internet, 8 cadre din videoclip, la `versuri` în 75 s; lotul 1 cu `codex`, șase clipuri în 45 s. **Contul `demo` vede o listă goală**; piesa de probă „Drumul de hârtie” revine cu „Încarcă piesa demo” din studio. De spus lui M: kiturile vechi (și cel din probele lui) nu mai există.

- **Ștergerea pieselor și studioul web refăcut vizual, pe `main` (18:25).** `DELETE /songs/{song}` doar pentru echipă (altfel 404), cu confirmare în card și în pagina piesei; refuzat cât piesa e în lucru sau are kit emis; șterge rândurile și fișierele piesei. Studioul: antet comun cu fir de navigare, carduri cu copertă, stare, durată / lot / sursă și insigna „Piesă de scenă”, formular compact în trei pași („Link” implicit), pagina piesei cu pașii Pregătire · Versuri · Lot · Kit. Implementatorul a încărcat și șters o piesă de probă în browser și a verificat 390 px; orchestratorul a văzut capturile listei și lotului și a rulat verificările (317 teste). Corectura, aprobarea și QR-ul nu au fost reluate de mână pe interfața nouă.

- **Refrenul ales greșit, reparat (18:36).** (1) Doar rândurile repetate cel mai des sunt marcate `refren` (înainte intra și pre-refrenul); (2) un rând comun între versul și refrenul alese de AI trece la refren, în loc să arunce tot răspunsul; (3) promptul cere ca refrenul să înceapă cu primul rând marcat. Piesa 1, lotul 5: `codex`, refren „Nu ai decât s-o arzi la greu…” (55,7–66,5 s).
- **„database is locked” (500 la `POST /songs/3/generate`, 18:31):** tranzacțiile SQLite pornesc acum `IMMEDIATE`, cu așteptare de 15 s; înainte, o tranzacție care citea și apoi scria pica pe loc când scria un worker. De urmărit.
- Importul doar cu link desparte „Artist - Titlu | Videoclip Oficial” în artist și titlu, ca versurile să fie găsite pe internet (piesa 3 a lui W ieșise cu titlul întreg al videoclipului și cu versuri doar din Whisper).
- **Tot ce e pe server e vizibil și contului `demo` (hotărârea lui W, 18:39: „vreau ca tot ceea ce facem să fie vizibil contului demo”).** Piesele 1 și 3 („Jackpot”) nu mai sunt `is_stage`; importurile viitoare din link nu mai sunt marcate (`SEED_IMPORT_AS_STAGE=false` în `.env`-ul local; în repo implicitul rămâne „doar echipa”). Verificat prin tunel cu `demo`: `/api/campaigns` întoarce campania 1, `/api/songs` ambele piese, loturile 200, un MP4 206, posterul kitului 200. Urmare: evaluatorii văd piesa reală și cadrele din videoclipul oficial, deci acordul pentru piesă trebuie să acopere și asta. Ștergerea pieselor și importul din link rămân doar pentru echipă.

- **Titlul primei pagini apărea târziu la prima încărcare, reparat pe `main` (18:50).** Titlul aștepta 1,6 s animația fundalului și i se vedeau doar vârfurile literelor deasupra măștii; acum urcă imediat, cu tot cu evidențieri (complet în ~1 s). Văzut de orchestrator în cadre la 1280×800; nu la 390 px.
- **Piesa 1 („Jackpot”, cu versuri de pe internet) nu mai există (văzut la 18:48); a rămas doar piesa 3** („The Motans - Jackpot | Videoclip Oficial”, versuri doar din Whisper), cu lotul 1, un clip aprobat, kitul `Y83WA0PYAU` și campania 1. Orchestratorul nu a șters-o; cel mai probabil W, din studio. Piesa 3 e acum piesa demo-ului.
- **Studioul refăcut vizual a doua oară, pe `main` (19:05; cererea lui W: „mi se pare sec”).** Doar stil, fără schimbări de comportament: fundal cu lumini, titlu cu evidențiere lime, carduri de piesă cu copertă mare și bara celor patru pași, formular „Piesă nouă” cu ramă colorată, pagina piesei cu antet mare, pași legați, carduri violet „Ales de AI” și roz „Ce filmează fanul”, etichete de format, buton lime „Aprobă versiunea”, bloc „Kit de fan” cu QR pe alb. Orchestratorul a privit capturile la 1440 și 390 px (fără erori în consolă) și a rulat verificările după rebase (326 de teste). Acțiunile care scriu (corectură, aprobare, lot nou, ștergere) nu au fost apăsate pe interfața nouă, ca să nu se atingă piesa 3.
- **Baza de date golită din nou (18:59, cererea lui W: „golește iar ce e pe server, lasă-mi db-ul gol”).** Șterse: piesa 3 cu lotul ei, kitul `Y83WA0PYAU`, campania 1, cele 2 clipuri de fan, înscrierea în campanie, cache-ul. Păstrate: contul TikTok conectat (un rând în `tiktok_accounts`), sesiunile de browser, migrările, `demo-song`. Copie în afara repo-ului: `/Users/catalin/.config/seed/backup-1859` (baza și dosarele `media`, `songs`, 36 MB) — de șters la sfârșitul evenimentului. W adaugă piesele din nou. De spus lui M: kitul și campania de până acum nu mai există.
- **Videoclipul pentru prejurizare, făcut de orchestratorul lui W (19:56, cererea lui W).** `~/Desktop/seed-video/seed-prejurizare.mp4`, 2:31, 1920×1080, fără voce, cu texte în română: carton → studioul web (lot, clip redat, corectură în cuvinte, „Ce am înțeles”, v2, QR, campanie) → telefonul lui M (cele două înregistrări de ecran, cu sunet) → pagina organizatorului și zidul live → carton final. Partea web e înregistrată dintr-un browser condus de script pe serverul real; corectura e una adevărată (`codex`, 26 s). Porțiunile accelerate poartă eticheta „accelerat”; fluxul altor conturi TikTok e estompat, iar foaia de partajare cu numele contactelor e tăiată. Nu intră în repo (conține sunetul piesei). **Urmare pe server:** clipul „Tranziție” al refrenului (varianta 6) are acum v2, neaprobată. Piesa de acum: 1 = „Jackpot” / The Motans (versuri de pe internet), kit `CAHD8GLR9G`, campania 1 cu #hackstage.
- **Tunelul și doi ascultători de coadă erau opriți (găsit la 21:15), reporniți de orchestrator.** ngrok răspundea `ERR_NGROK_3200` la orice adresă (procesul nu mai exista; în jurnal, pierdere de conexiune la 20:37), iar din cei trei ascultători rămăsese doar cel din `composer run dev`, care nu ascultă coada `priority` (deci `RenderFanClip` n-ar fi pornit). După repornire: `demo` → `/api/songs`, `/api/campaigns`, `/k/CAHD8GLR9G` 200; fără parolă 401; niciun job blocat. De spus lui M: pagina kitului din browser (`pages/kit/Show.vue`) rămâne la „Deschid kitul…” pe `http://seed.test`, fiindcă `crypto.randomUUID` există doar pe HTTPS; prin tunel nu a fost încercată într-un browser.

## În lucru

- Nimic delegat acum. Doar reparații până la traversarea de la 20:30, dacă W nu cere altceva.
- **Lista lui M pentru serverul lui W, verificată la 18:16:** codul e la zi (`c7dc368` e în `main`), nicio migrare în așteptare, trei ascultători de coadă pornesc joburile (`priority` acoperă `RenderFanClip`), tunelul răspunde 200. Setările TikTok sunt în `.env`, cu adresa de întoarcere a tunelului lui W. **Rămân la W:** (1) o campanie făcută din `/campaigns` (acum sunt 0; kiturile 1–3 sunt „Drumul de hârtie”, kitul 4 e un clip „Jackpot” aprobat de W); (2) contul echipei dat lui M în privat, ca telefonul să vadă campania unei piese de scenă; (3) adresa `https://reboot-antitoxic-tux.ngrok-free.dev/tiktok/callback` înregistrată în aplicația TikTok; (4) laptopul treaz, ca tunelul să nu cadă.
- **Cerere nouă a lui W (17:44): date despre fiecare clip de fan pe un sunet.** E pe partea lui M: `fan_clips` are deja sursa, durata, starea, timpul de randare, salvările și acordul de afișare, iar `campaign_entries` are linkul postării, autorul și vizualizări / aprecieri / comentarii / distribuiri citite de la TikTok. De transmis lui M; orchestratorul lui W nu atinge fișierele acelea.
- **Piesa de scenă e încărcată (17:05): piesa 3, „Jackpot” / The Motans, `is_stage`.** Sunet luat de pe YouTube la cererea lui W, încărcat prin formularul din studio fără LRC, transcris cu Whisper (63 de rânduri, ~25 s), lot cu AI (`codex`) gata în 31 s: fragmentele `vers` 102,76–111,14 și `refren` 119,5–132,5. Contul `demo` primește 404. **Versurile transcrise au greșeli**: W le corectează în „Verifică versurile” (`/songs/3`, prin tunel, cu contul echipei) sau dă versurile scrise; apoi lotul se regenerează. Imaginile sunt tot cele generate cu AI.

## Urmează

1. Verificarea pe telefon a lotului, corecturii și aprobării (cu M).
2. Versurile corectate ale piesei de scenă (W) și regenerarea lotului; imagini autorizate în locul celor generate cu AI.
3. Acordul scris pentru piesă (montaj, versuri, publicarea pitch-ului, versuri trimise la furnizorul AI).
4. `exclude` / `restore`; hostingul stabil (AI-ul și Whisper merg doar pe acest laptop).

## Bug-uri cunoscute

- **Eticheta AI a pieselor 3 și 5 e greșită (17:57):** imaginile lor sunt cele generate cu AI ale primei pagini, încărcate prin formular, deci au `origin = 'upload'` și clipurile poartă „Montaj asistat de AI” în loc de „Conține imagini generate cu AI”. Se rezolvă când piesa de scenă primește cadre din videoclip sau imagini autorizate; până atunci clipurile acelea nu se arată.

- **De spus lui M, critic (consult, 17:26):** pagina `/campaigns` (`web/app/Campaigns/CampaignWebController.php:34`) arată oricărui cont titlul, artistul și tokenul kiturilor fără campanie, iar `web/app/Kits/KitController.php:109` servește fragmentul audio, MP4-ul și posterul doar pe baza tokenului. Când W aprobă un clip al piesei de scenă, evaluatorii îi pot vedea și asculta kitul. Acum nu există niciun kit de scenă (cele două kituri sunt ale piesei de probă). Fișierele sunt ale lui M.

- Un client care trimite antete `X-Forwarded-*` goale primește 500 (Symfony, `Request.php:1039`), înainte de codul nostru; nu dă acces la nimic.
- De spus lui M (din consult): un kit emis pentru o versiune a piesei de scenă se poate deschide de oricine are tokenul, inclusiv de evaluatori (`/api/k/{token}/open`, `/k/{token}`); tokenul nu apare în listele evaluatorilor.

- **Codex răspunde uneori cu 429 (limită de trafic), pe model.** La 16:10 `gpt-6.2-sol` era limitat (apelurile expirau la 20 s, răspundeau regulile), iar `gpt-6-luna` mergea în 6–10 s; de aceea AI-ul produsului e pe Luna. Apelul se oprește acum la primul eveniment de eroare (~4 s) și răspunde „AI simulat”. Agenții de cod pe același cont consumă aceeași limită: **fără agenți Codex porniți în timpul demo-ului.** Nivelul `ultrafast` nu a ajutat.

- SQLite a dat de două ori „database is locked” la preluarea unui job (15:41 și 15:46), cu trei workeri și agenți lucrând pe aceeași bază; joburile au trecut la reluare. De urmărit; MySQL dacă se repetă.

- `herd parked` se blochează pe acest laptop. `herd link` merge.
- Cu serverul de dev pornit (`php artisan dev`), Tailwind nu regenerează CSS-ul când apar fișiere `.vue` noi: `touch web/resources/css/app.css` îl repară.
- Cât rulează serverul de dev, paginile web deschise prin tunel n-au stiluri (cer `[::1]:5173`). Rutele `/api` și fișierele media nu sunt afectate. Pentru pagini prin tunel: oprește serverul de dev și rulează `npm run build`.
- În stilurile `scoped` din Vue, `:global(.a) .b` devine o regulă pe `.a` singur. A fixat greșit toată scena „Cum merge” peste „Formate”; se scrie `.a .b`.
- Implementatorul (gpt-6-luna, xhigh) a expirat la o sarcină mare dată dintr-o bucată. Sarcinile se dau în pași mici, cu commit după fiecare.

## Decizii

- **Cererile făcute direct pe laptopul cu serverul contează drept echipă (17:12, `SEED_LOCAL_IS_TEAM=true` în `.env`-ul local; implicit oprit).** W nu vedea piesa de scenă pe `http://seed.test`, iar paginile prin tunel n-au stiluri cât rulează serverul de dev. Regula: fără cont, fără antete `X-Forwarded-*` / `Forwarded` / `X-Real-IP` și de pe adresa de loopback. Verificat: local se vede „Jackpot”; prin tunel `demo` primește 404 pe studio, pagină și lot, fără parolă 401; local cu `X-Forwarded-For` trimis de mână → 404. Testele nu mai citesc din `.env` echipa, Whisper, regula locală și importul (`phpunit.xml`, cu acordul lui W): `php artisan test` trece simplu (211).
- Consultul pe acces (17:26): regula „local = echipă” poate rămâne (cu `SEED_TEAM_USERS` setat); la import nu a găsit injecții sau destinații arbitrare. Reparat după el: piesa importată se creează direct cu `is_stage` (nu după tranzacție); cei doi ascultători de coadă porniți de orchestrator rulează acum cu `--timeout=900` (înainte 180, sub cele 270 s permise transcrierii).
- **Sunetul piesei de scenă e luat de pe YouTube (decizia lui W, 17:00: „ia tu sunetul de pe yt”)**, clipul oficial „Jackpot” de pe canalul trupei, cu `uvx --python 3.12 --from yt-dlp --with certifi yt-dlp` (Python-ul sistemului pică la verificarea certificatelor; verificarea nu se dezactivează). Fișierul stă în `web/storage/app/private/stage-song/` (în afara Git) și se șterge, cu clipurile lui, la sfârșitul evenimentului. Formularul din studio acceptă acum M4A recunoscut ca `video/mp4`.
- **Transcrierea cu Whisper se construiește acum (cererea lui W, 16:49)**, deși era la nivelul 2: piesa reală vine fără LRC. Probat de orchestrator: `uvx --python 3.12 --from mlx-whisper mlx_whisper`, modelul `mlx-community/whisper-large-v3-turbo` deja în cache, 7 s de vorbire în română transcrise în 5 s, cu diacritice și timpi pe cuvânt. Rulează local; sunetul nu pleacă de pe server. Licențe de declarat: mlx-whisper (MIT), modelul Whisper (MIT).
- **Piesa de scenă poate fi una The Motans (W, după discuția cu organizatorul: orice piesă lansată de Global Records).** Recomandarea orchestratorului: doar pe înregistrarea `is_stage`, cu acord scris (montaj, versuri, publicarea pitch-ului), fișier audio de la organizator sau label, fără imagini AI care seamănă cu trupa, fără piesa în repo; de lămurit dacă versurile pot ajunge la furnizorul AI. Decizia rămâne a oamenilor.

- **AI-ul rulează prin Codex CLI de pe laptop, nu cu o cheie în `.env` (decizia lui W, 15:54).** Testat de orchestrator: o corectură a întors operații valide în ~10 s. Consecințe: (1) eticheta cinstită e `codex`, nu `claude`; aplicația lui M afișează „Claude” pentru orice nu e `simulat` și are tipurile `claude | simulat` → **de anunțat lui M** (schimbare de contract și de text); `plan/06` scrie „Claude”. (2) AI-ul merge doar cât serverul e pe acest laptop, cu CLI-ul autentificat; pe un hosting fără CLI rămâne „AI simulat”.

- **Implementatorul e `gpt-6.2-sol` cu `serviceTier: "ultrafast"` (decizia lui W, 15:50)**, în locul lui `gpt-6-luna`; efortul rămâne `xhigh`.
- PATH-ul cererilor web primește `/opt/homebrew/bin` (`config/seed.php`, `extra_path`): PHP-FPM din Herd nu vedea FFmpeg, așa că aprobarea (IssueKit) mergea din artisan și pica prin HTTP.
- Contractele AI sunt în `web/app/Ai/` (`ChoosesFragments`, `InterpretsCorrection`): cine scrie apelurile Claude le implementează și le leagă în container; validarea și aplicarea rămân în codul lui W.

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

- **Împărțirea serverului la 14:45 (hotărâtă de M, acceptată de W):** vezi „Blocul curent”. Prima pagină se oprește: juriul nu o punctează.
- Contractul dintre motor și restul serverului: `App\Video\RenderPlan::run(array $plan, string $audioPath, array $footage, string $outputBase)` → `video_path`, `poster_path`, `render_ms`; aruncă `RenderFailed` cu mesaj în română. Așa cei doi implementatori lucrează în paralel.
- Ruta media a lui W servește doar `/media/versions/…` (nu un `/media/{path}` general), ca `/media/fan-clips/…` să rămână la M, cu regula lui de acces privat.
- Până vin materialele autorizate, piesa demo e una de probă: audio sintetic făcut cu FFmpeg, LRC fictiv scris la eveniment și imaginile generate cu AI ale primei pagini (clipurile poartă „Conține imagini generate cu AI”). Materialele reale se pun în `web/storage/app/private/demo-song/` și înlocuiesc proba fără cod nou.
- SQLite rămâne (cu WAL) până la hostingul stabil: zero configurare; MySQL se hotărăște odată cu hostingul.

## Biblioteci și licențe de declarat la predare (`plan/09`) — de verificat cu `composer licenses` și `package.json`

- Laravel 13, Inertia (Laravel + Vue 3), Wayfinder, Tinker: MIT.
- Vue 3, Vite / Vite+, Tailwind CSS 4, TypeScript (Apache-2.0), clsx, tailwind-merge: MIT, unde nu scrie altfel.
- Pest, Larastan, Pint (doar dezvoltare): MIT.
- Fontul Bricolage Grotesque: OFL 1.1 (servit din build, prin Bunny Fonts).
- GSAP 3.15 (cu ScrollTrigger): licența standard „no charge” a GSAP, nu MIT.
- Imaginile primei pagini: generate cu AI (Codex), de declarat ca atare.
- ngrok: serviciu extern, folosit ca tunel.
- `qrcode` (npm): MIT, codul QR din studioul web. LRCLIB: serviciu extern pentru versuri (dacă rămâne pornit).
- mlx-whisper și modelul Whisper large-v3-turbo: MIT (transcriere locală). yt-dlp: Unlicense (unealtă rulată de mână, nu e în cod). Codex CLI: unealtă externă, pentru apelurile AI.

## Adresa demo

- Local: `http://seed.test`.
- Public: `https://reboot-antitoxic-tux.ngrok-free.dev` (domeniul fix al contului ngrok), cu HTTP Basic. Utilizatorul și parola se dau în privat; nu intră în repo.
- Tunelul rulează pe laptopul lui W și se oprește când laptopul doarme. Repornire (politica cu parola e în `~/.config/seed/ngrok-policy.yml`, în afara repo-ului):
  `ngrok http seed.test:80 --host-header=rewrite --traffic-policy-file="$HOME/.config/seed/ngrok-policy.yml"`
- Pentru M: cererile aplicației trimit și antetul `ngrok-skip-browser-warning: 1`, altfel ngrok poate răspunde cu pagina lui de avertizare în loc de JSON.
