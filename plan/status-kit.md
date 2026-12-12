# Status · partea de server a lui M (kitul, clipul fanului, campaniile, TikTok)

Scris de orchestratorul din thread-ul „Produsul real și pitch-ul demo”. Aplicația are `plan/status-app.md`, iar W are `plan/status-web.md`. Contractul e în `plan/03` („Împărțirea serverului”, „Campaniile cu premii și vizualizările din TikTok”).

Actualizat: sâm. 12 dec., 15:40

## Făcut
- MW1 · nucleul kitului: `kits`, `kit_opens`, schema `fan_clips`, `IssueKit::run`, `POST /api/k/{token}/open`, audio/clip/poster cu `Range`, `php artisan seed:demo-kit` (token `demoKit001`).
- MW2 · randarea clipului fanului (`App\Kits\Render\FanClipRenderer`), fontul Bricolage cu OFL în `web/resources/fonts/`.
- MW3b · primirea filmării (`POST /api/k/{token}/fan-clips`, cu `request_id`), jobul `RenderFanClip` pe coada `priority`, `GET /api/fan-clips/{id}` cu adrese semnate legate de cheia de fan, `consent`, `saved`, `share`. Verificat de mine pe https://seed.test: deschidere → trimitere → randare în ~1,1 s → `gata`; cheia K1 primește 206 pe clip, cheia K2 primește 404.
- MW4b · campaniile: `campaign` în `open`, `POST /api/fan-clips/{id}/entry` (linkul postării verificat prin oEmbed, codul de concurs), `entry` în starea clipului, paginile `/campaigns` și `/campaigns/{id}` (clasament, drumul prin kit, „Alege câștigătorii”), `php artisan seed:demo-campaign`. Pe `main` (5a65181); 62 de teste trec. Răspunsul de la `entry` e obiectul înscrierii, direct, ca în fixture-urile aplicației.
- Cheile TikTok de sandbox sunt în `web/.env` pe Mac-ul lui M (`TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_REDIRECT_URI`), date de M printr-un câmp privat. W le pune separat pe serverul lui.
- Site local pe Mac-ul lui M: https://seed.test (Yerd, din checkout-ul comun, SQLite). Limitele de upload PHP din Yerd: 200M / 210M.

## În lucru
- MW5b · „Conectează TikTok” întâi, apoi alegerea postării din lista contului (cu sugestie automată), verificarea că postarea e a contului, citirea vizualizărilor, `campaigns:refresh-metrics` — Luna, checkout-ul comun — `taskId`: `node:delegated-task:command%3Amcp%3A0f5dbc53-f283-4f4f-828a-a028d907f61e%3Adelegate-task%3A9da9e54f-75fb-48ba-8911-5b47cb6dbe0d`. (MW5 a fost anulat după câteva minute, când M a schimbat ordinea; fișierele lui necomise au rămas în checkout și sunt preluate.)
- MW6 · invitația din browser `/k/{token}` (prototipul de predare, fără APK; ascultă, filmează sau alege, trimite, așteaptă, salvează) — Sol ultrafast, worktree, pornit 15:50 — `taskId`: `node:delegated-task:command%3Amcp%3A2a490086-6994-4844-ba29-c14ca2e6ff4a%3Adelegate-task%3A592d4a28-42ff-434c-a3f1-93c843dd87ca`.

## Urmează (în ordine)
1. Proba reală de login TikTok (după MW5b), cu un cont de test al lui M.
2. Legătura cu W: `IssueKit` e chemat la aprobare (W, `6487e9e`); demo-ul cap-coadă pe serverul lui W.

## Ce aștept de la oameni
- De la M: 1–2 postări publice de pe conturile de test TikTok. („Apply changes” și Target users: făcute, confirmat de M la ~15:37.)
- De la W: aceleași trei linii `TIKTOK_…` în `.env`-ul lui; calea `/tiktok/` fără parolă în politica ngrok; limitele de upload PHP mărite; `IssueKit::run` chemat la aprobare.

## Buguri și riscuri cunoscute
- Workerul cozii nu rulează singur pe Mac-ul lui M: pentru probe, `cd web && php artisan queue:work --queue=priority,default`. Pe serverul lui W trebuie un worker care ascultă `priority`.
- Butonul Stop pe thread-ul orchestratorului oprește și sarcinile delegate (s-a întâmplat la 15:20 cu MW3 și MW4; reluate ca MW3b și MW4b).
- Codex nu a putut controla Chrome-ul lui M pentru sandbox-ul TikTok („browser access host is unavailable”); M termină formularul de mână.
- Nu e confirmat că `video.list` întoarce cifrele în sandbox fără aprobarea TikTok. Rezerva: înscrierea verificată prin oEmbed.

## Decizii
- 15:50 · **Implementatorii trec pe Sol ultrafast (M),** efort `high`; `xhigh` doar la accesul la clipuri private, login și coadă. MW5b rămâne pe Luna până termină, ca să nu-i pierdem munca.
- 15:38 · **Ordinea pentru fan (M):** întâi contul TikTok conectat (o dată pe telefon), apoi postarea. Fanul nu lipește linkul: își alege postarea din lista contului, cu cea potrivită sugerată automat (postată după clip, durată apropiată, hashtag); linkul rămâne rezervă. Postarea trebuie să fie a contului conectat. Contractul e în `plan/03`.
- Deciziile de direcție de până la 15:15 sunt în `plan/status-app.md` (poziționarea, împărțirea serverului, campaniile măsurate prin TikTok).
- 15:30 · Fișier de stare separat pentru partea de server a lui M, fiindcă două orchestratoare scriau în `plan/status-app.md` și apăreau conflicte.
