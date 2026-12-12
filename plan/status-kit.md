# Status · partea de server a lui M (kitul, clipul fanului, campaniile, TikTok)

Scris de orchestratorul din thread-ul „Produsul real și pitch-ul demo”. Aplicația are `plan/status-app.md`, iar W are `plan/status-web.md`. Contractul e în `plan/03` („Împărțirea serverului”, „Campaniile cu premii și vizualizările din TikTok”).

Actualizat: sâm. 12 dec., 18:11

## Făcut
- MW1 · nucleul kitului: `kits`, `kit_opens`, schema `fan_clips`, `IssueKit::run`, `POST /api/k/{token}/open`, audio/clip/poster cu `Range`, `php artisan seed:demo-kit` (token `demoKit001`).
- MW2 · randarea clipului fanului (`App\Kits\Render\FanClipRenderer`), fontul Bricolage cu OFL în `web/resources/fonts/`.
- MW3b · primirea filmării (`POST /api/k/{token}/fan-clips`, cu `request_id`), jobul `RenderFanClip` pe coada `priority`, `GET /api/fan-clips/{id}` cu adrese semnate legate de cheia de fan, `consent`, `saved`, `share`. Verificat de mine pe https://seed.test: deschidere → trimitere → randare în ~1,1 s → `gata`; cheia K1 primește 206 pe clip, cheia K2 primește 404.
- MW4b · campaniile: `campaign` în `open`, `POST /api/fan-clips/{id}/entry` (linkul postării verificat prin oEmbed, codul de concurs), `entry` în starea clipului, paginile `/campaigns` și `/campaigns/{id}` (clasament, drumul prin kit, „Alege câștigătorii”), `php artisan seed:demo-campaign`. Pe `main` (5a65181); 62 de teste trec. Răspunsul de la `entry` e obiectul înscrierii, direct, ca în fixture-urile aplicației.
- Cheile TikTok de sandbox sunt în `web/.env` pe Mac-ul lui M (`TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_REDIRECT_URI`), date de M printr-un câmp privat. W le pune separat pe serverul lui.
- Site local pe Mac-ul lui M: https://seed.test (Yerd, din checkout-ul comun, SQLite). Limitele de upload PHP din Yerd: 200M / 210M.
- MW5b · TikTok: „Conectează TikTok” (`/tiktok/connect`, `/tiktok/start`, `/tiktok/callback`), lista postărilor cu sugestie (`/tiktok/videos`), înscriere cu `video_id` sau link verificată pe contul conectat, vizualizări reale (`TikTokMetrics`), `campaigns:refresh-metrics`, pagina organizatorului — pe `main` la 16:06. Verificat: 136 de teste, tipuri, lint, build; local, `connect` → 302 spre `www.tiktok.com/v2/auth/authorize/` cu scope `user.info.basic,video.list`. Neverificat încă: login real și `video.list` în sandbox.
- MW6 · invitația din browser `/k/{token}` (Sol ultrafast, ~4 min) — pe `main` la 16:06. Verificat: `/k/demoKit001` → 200, `/k/nope` → 404, fluxul complet în Chromium la 390 × 844 (raportul implementatorului). Neverificat: camera și „Save Video” pe un iPhone real.
- Proba reală TikTok, 16:12–16:17, prin tunelul lui M, cu contul lui M: login, `video.list` în sandbox (postarea nouă a apărut în listă cu vizualizări și aprecieri), înscriere cu `video_id` → `verificata`, autor și copertă citite, metrici măsurate, înscrierea vizibilă pe pagina organizatorului. Riscul „`video.list` nu merge în sandbox” e închis. Neprobat încă: sugestia automată (postarea de probă nu era un clip Seed) și fluxul pornit din aplicație.
- Drumul complet pe serverul de pe Mac-ul lui M, prin tunel, cu curl (16:20): `seed:demo-song` → 6 clipuri gata → `approve` → kitul real `538E4W8F0G` (prin `IssueKit` chemat de W) → `open` → filmare trimisă → `gata` în ~1,4 s → clipul se descarcă doar cu cheia celui care l-a trimis (altă cheie → 404) → `/k/538E4W8F0G` → 200. Reparat: clipul fanului poartă mereu „Montaj asistat de AI” (prelua eticheta „Conține imagini generate cu AI” a clipului aprobat, contrar `plan/05`).
- MW7 · pagina de proiector `/kits/{token}/live` (drumul prin kit, zidul cu clipurile cu acord, topul după vizualizări, reîmprospătare la 5 s) — pe `main` la 16:36. Verificat local: pagina 200, link nesemnat spre clip → 403, acord retras → 404. Nevăzută încă pe un proiector cu clipuri reale.
- MW8 · materialele piesei „Jackpot” (The Motans) în `web/storage/app/private/demo-song/` (în afara Git): audio 210 s, 51 de rânduri de versuri cu timpi (decalaj de +0,03 s față de pista oficială, verificat), 10 cadre din videoclipul oficial, `SOURCES.md`.
- 16:38 · „Jackpot” încărcată pe serverul lui M (piesa 2): 6 clipuri în ~35 s, pe reguli („AI simulat”). Aprobată varianta 12 (tranziție, refrenul 51,79–66,71 s) → kitul `KMZLD75UZA`, cu campania 2 („Festival demo”, `#seedfest`). Clip de probă al fanului: `gata` în ~1,8 s, cu sunet (−13,7 LUFS) și versurile refrenului; datele mele de probă șterse, numerele kitului pornesc de la 0.
- Reparat 16:42: fragmentul audio al kitului ieșea **mut** pentru fragmente care încep mai târziu în piesă (`IssueKit`, căutarea după `-i` + fade pe ceasul piesei); test de regresie adăugat. **W trebuie să tragă `main`**: kiturile emise la el pentru astfel de fragmente dau clipuri de fan fără sunet și trebuie reemise.
- Reparat 16:37: testele scriau în `storage/app` real (au stricat fișierele `demoKit001` și au șters fișierele clipului 1). Acum rulează pe un folder temporar (`web/tests/TestCase.php`). `demoKit001` a rămas stricat pe Mac-ul lui M; nu-l mai folosim.
- Reparat 17:36 (observația lui W, prin orchestratorul aplicației): kiturile și campaniile piesei de scenă (`is_stage`) sunt ascunse conturilor din afara echipei pe `/campaigns`, `/campaigns/{id}`, acțiunile organizatorului și `/kits/{token}/live` (404). Kitul deschis cu tokenul (drumul fanului) nu e atins. Test: `tests/Feature/Campaigns/StageVisibilityTest.php`. De știut: pe kiturile care nu sunt de scenă, orice cont poate în continuare închide campania sau respinge înscrieri.
- 17:45 · `GET /api/campaigns` pentru ecranul „Aplicația partenerului” din aplicație (cerută de orchestratorul aplicației, aprobată de M în thread-ul lui la 17:39); trecută în `plan/03`. Verificat pe `seed.test`: întoarce campania „Jackpot” (`KMZLD75UZA`) și pe cea de probă.
- MW9 · înscrierea în concurs din pagina de browser a kitului (`/k/{token}`): „Conectează TikTok” cu întoarcere în pagină (`return: "browser"` la `tiktok/connect`, câmp opțional; aplicația rămâne pe `seed://`), lista postărilor, linkul ca rezervă, codul și cifrele — pe `main` la 17:53. Verificat: 299 de teste, tipuri, lint, build; prin tunel, conectarea din browser → 302 spre TikTok, link modificat → 403, `return` greșit → 422. Neverificat: login real și înscrierea din browser după conectare.

## În lucru
- MW10 · cadrele „Jackpot” refăcute pe verticală (9:16, încadrate pe subiect), în `web/storage/app/private/demo-song/images/` — Sol ultrafast, checkout-ul comun, pornit 18:11 — `taskId`: `node:delegated-task:command%3Amcp%3A1c5dcb66-8ed0-4291-9181-8bd0edfa7948%3Adelegate-task%3Abe1f5b74-c32f-4d06-949d-b9f61edfb022`. După ea: lot nou și cadre de arătat lui M.

## Urmează (în ordine)
1. **Postarea reală:** M postează public un clip „Jackpot” pe TikTok cu `#seedfest` și se înscrie (la 18:09: 8 clipuri făcute pe `KMZLD75UZA`, 2 salvate, nicio postare publică pe contul conectat, nicio înscriere).
2. **Serverul de demo și de predare** (hotărârea lui M și W): pe Mac-ul lui M tunelul și workerul se opresc la două ore și browserul vede avertismentul ngrok. Apoi o traversare completă pe telefon pe serverul ales.
3. Clipurile artistului pentru scenă: cadrele verticale + AI real (pe serverul lui W, cu folderul de materiale copiat acolo în afara Git).
4. Pagina de proiector văzută pe un ecran mare cu clipuri reale.
5. Fără funcții noi: de aici, doar reparații și pregătirea prezentării.

## Ce aștept de la oameni
- De la M: 1–2 postări publice de pe conturile de test TikTok. („Apply changes” și Target users: făcute, confirmat de M la ~15:37.)
- De la W: aceleași trei linii `TIKTOK_…` în `.env`-ul lui; calea `/tiktok/` fără parolă în politica ngrok; limitele de upload PHP mărite; `IssueKit::run` chemat la aprobare.

## Buguri și riscuri cunoscute
- Testele de transcriere ale lui W (`WhisperTranscriberTest`) au picat o dată la rularea completă (4 erori, `file_get_contents` pe un fișier temporar) și au trecut la reluare și rulate singure. De urmărit; de spus lui W dacă se repetă.
- **Pagina de avertizare ngrok în browser** (`ERR_NGROK_6024`, „Visit Site”): apare la orice pagină deschisă în browser prin tunel (login-ul TikTok din aplicație la `/tiktok/start` și `/tiktok/callback`, pagina kitului `/k/{token}`, pagina de proiector), fiindcă browserul nu trimite antetul `ngrok-skip-browser-warning`. Raportat de orchestratorul aplicației la 16:51; la fel pe tunelul lui W. Dispare doar cu un server stabil fără ngrok gratuit (hotărârea de hosting e a oamenilor). Până atunci: înainte de demo, deschide o dată adresa tunelului în Safari pe fiecare telefon de scenă și apasă „Visit Site” (neverificat că ține și în foaia de login a aplicației).
- 16:51 · Traversarea din aplicație pe `KMZLD75UZA` (simulator) a ajuns până la pagina de login TikTok fără diferențe față de fixture-uri; restul cere contul lui M.
- Cadrele din videoclipul „Jackpot” sunt late (1920×800); motorul le taie pe centru la 9:16, deci unele cadre prind prost subiectul. De refăcut cadrele gata tăiate pe verticală, în jurul subiectului.
- Pe serverul lui M textele POV și „Mesaj netrimis” vin din reguli („AI simulat”): repetă primul vers. AI-ul real e doar pe serverul lui W.
- Postarea de probă a lui M de la 16:15 nu mai apare în contul TikTok (ștearsă sau privată): înscrierea `46W-S72` are nota „Postarea nu apare în contul TikTok conectat.”
- Workerul cozii nu rulează singur pe Mac-ul lui M: pentru probe, `cd web && php artisan queue:work --queue=priority,default`. Pe serverul lui W trebuie un worker care ascultă `priority`.
- Butonul Stop pe thread-ul orchestratorului oprește și sarcinile delegate (s-a întâmplat la 15:20 cu MW3 și MW4; reluate ca MW3b și MW4b).
- Codex nu a putut controla Chrome-ul lui M pentru sandbox-ul TikTok („browser access host is unavailable”); M termină formularul de mână.
- Nu e confirmat că `video.list` întoarce cifrele în sandbox fără aprobarea TikTok. Rezerva: înscrierea verificată prin oEmbed.

## Decizii
- 17:36 · **Seed e un demo de integrare (M, în thread-ul aplicației):** ecranele fanului stau, ca idee, în aplicația altcuiva (de exemplu a unui festival); în campanie se intră cu un buton din acea aplicație sau cu QR-ul. Pe server: `GET /api/campaigns`; înscrierea în concurs trebuie să meargă și din pagina de browser a kitului.
- 16:31 · **Piesa demo e The Motans – „Jackpot” (M).** M confirmă că avem aprobarea Global Records pentru piesă, versuri și videoclip; sursa e videoclipul oficial de pe YouTube. Prioritatea lui M: un clip real postat în seara asta, ca la demo să arătăm vizualizări reale. Materialele nu intră în Git (`plan/09`).
- 16:10 · **Tunel propriu pentru partea lui M (M),** ca să nu mai depindem de tunelul lui W la probe: `https://rewrite-hedge-pretender.ngrok-free.dev` → `seed.test` pe Mac-ul lui M (ngrok, `--host-header=seed.test`). Parolă HTTP Basic peste tot, mai puțin `/tiktok/`; utilizatorul și parola stau doar în `~/.config/seed-tunnel/credentials.txt` pe Mac-ul lui M. `TIKTOK_REDIRECT_URI` din `web/.env` local arată spre acest tunel. Serverul pentru demo (al lui W sau al lui M) rămâne de hotărât.
- 15:50 · **Implementatorii trec pe Sol ultrafast (M),** efort `high`; `xhigh` doar la accesul la clipuri private, login și coadă. MW5b rămâne pe Luna până termină, ca să nu-i pierdem munca.
- 15:38 · **Ordinea pentru fan (M):** întâi contul TikTok conectat (o dată pe telefon), apoi postarea. Fanul nu lipește linkul: își alege postarea din lista contului, cu cea potrivită sugerată automat (postată după clip, durată apropiată, hashtag); linkul rămâne rezervă. Postarea trebuie să fie a contului conectat. Contractul e în `plan/03`.
- Deciziile de direcție de până la 15:15 sunt în `plan/status-app.md` (poziționarea, împărțirea serverului, campaniile măsurate prin TikTok).
- 15:30 · Fișier de stare separat pentru partea de server a lui M, fiindcă două orchestratoare scriau în `plan/status-app.md` și apăreau conflicte.
