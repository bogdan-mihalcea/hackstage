# Status · partea de server a lui M (kitul, clipul fanului, campaniile, TikTok)

Scris de orchestratorul din thread-ul „Produsul real și pitch-ul demo”. Aplicația are `plan/status-app.md`, iar W are `plan/status-web.md`. Contractul e în `plan/03` („Împărțirea serverului”, „Campaniile cu premii și vizualizările din TikTok”).

Actualizat: sâm. 12 dec., 16:05

## Făcut
- MW1 · nucleul kitului: `kits`, `kit_opens`, schema `fan_clips`, `IssueKit::run`, `POST /api/k/{token}/open`, audio/clip/poster cu `Range`, `php artisan seed:demo-kit` (token `demoKit001`).
- MW2 · randarea clipului fanului (`App\Kits\Render\FanClipRenderer`), fontul Bricolage cu OFL în `web/resources/fonts/`.
- Cheile TikTok de sandbox sunt în `web/.env` pe Mac-ul lui M (`TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_REDIRECT_URI`), date de M printr-un câmp privat. W le pune separat pe serverul lui.
- Site local pe Mac-ul lui M: https://seed.test (Yerd, din checkout-ul comun, SQLite). Limitele de upload PHP din Yerd: 200M / 210M.

## În lucru
- (se completează mai jos, la fiecare pornire)

## Urmează (în ordine)
1. MW5 · „Conectează TikTok” (Login Kit, `video.list`) și citirea vizualizărilor.
2. MW6 · invitația din browser `/k/{token}` (prototipul de predare, fără APK).
3. Legătura cu W: `IssueKit` chemat la aprobare; demo-ul cap-coadă pe serverul lui W.

## Ce aștept de la oameni
- De la M: „Apply changes” în sandbox-ul TikTok și conturile echipei la Target users; 1–2 postări publice de pe ele.
- De la W: aceleași trei linii `TIKTOK_…` în `.env`-ul lui; calea `/tiktok/` fără parolă în politica ngrok; limitele de upload PHP mărite; `IssueKit::run` chemat la aprobare.

## Buguri și riscuri cunoscute
- Butonul Stop pe thread-ul orchestratorului oprește și sarcinile delegate (s-a întâmplat la 15:20 cu MW3 și MW4; reluate ca MW3b și MW4b).
- Codex nu a putut controla Chrome-ul lui M pentru sandbox-ul TikTok („browser access host is unavailable”); M termină formularul de mână.
- Nu e confirmat că `video.list` întoarce cifrele în sandbox fără aprobarea TikTok. Rezerva: înscrierea verificată prin oEmbed.

## Decizii
- Deciziile de direcție de până la 15:15 sunt în `plan/status-app.md` (poziționarea, împărțirea serverului, campaniile măsurate prin TikTok).
- 16:05 · Fișier de stare separat pentru partea de server a lui M, fiindcă două orchestratoare scriau în `plan/status-app.md` și apăreau conflicte.
