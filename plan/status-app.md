# Status · pista `app/` (M)

Actualizat: sâm. 12 dec., 11:00

## Blocul curent
**10:00–10:45 · Scheletul și contractul** → urmează **10:45–13:30 · Primul clip și probele telefoanelor**.
Următoarele controale: **12:00** (aplicația pornește pe ambele telefoane și arată `/api/ping`, trecând de parolă) · **12:30** (un MP4 de pe server se redă în aplicație) · **13:30** (decizia de cameră și rolurile).

## Făcut
- `app/` creat din șablonul public `create-expo-app` (default): Expo SDK 58.1, React Native 0.88, Expo Router, TypeScript. `node_modules` instalat, `package-lock.json` în Git (10:45).
- T2 · `app/src/api/types.ts` + 15 fixture-uri JSON în `app/src/fixtures/` (cele 5 scenarii din `plan/10`), pe `main` (61c646b). Verificat: JSON valid, `tsc` trece. Numele nefixate de `plan/03` sunt în `app/src/fixtures/README.md`, de confirmat cu W.

## În lucru
- T1 · module native + configurare permisiuni + build-ul local de iOS (Android scos la 10:52) — Luna, checkout comun, pornit 10:48, comite local pe `main` fără push — `taskId`: `node:delegated-task:command%3Amcp%3A3e2be976-6b63-40fe-b8ca-2ed9ae3393b6%3Adelegate-task%3Ab094dbd8-5653-4718-823f-e83015891b7f`
- T3 · accesul la demo (HTTP Basic în secure store), clientul API cu comutatorul „date de probă / server”, ecranul rolului cu `/api/ping`, lista pieselor — Luna, worktree, pornit 10:58 — `taskId`: `node:delegated-task:command%3Amcp%3A7a57a560-c846-4063-9538-db7ffeaa33f4%3Adelegate-task%3A3d53bd40-0633-4e9e-bd32-a8a38e408f3c`. Înainte de merge: consult Astra pe partea de acces/parolă (zonă riscantă, AGENTS.md).

## Urmează (în ordine)
2. T4 · Ecranul de probă: captura locală fără sunet + piesa, trimiterea prin ruta de probă a lui W, salvarea în galerie, selectorul de sistem (decizia 13:30).
3. T5 · Redarea unui MP4 de pe server cu antetul de acces și derulare (controlul 12:30); rezerva: descărcare în cache.
4. T6 · Ecranul lotului pe fixture-uri.

## Ce aștept de la oameni
- Linkul HTTPS stabil al serverului (de la W) și utilizatorul + parola de hosting (se tastează pe telefon, nu intră în repo).
- Al doilea iPhone: legat prin cablu când ajungem la proba pe două telefoane (nu acum).
- W trebuie să afle că, fără Android, invitația din browser devine livrabilul de predare.
- Forma rutei de probă de la W (calea și câmpurile), pentru T4.

## Buguri și riscuri cunoscute
- Rețeaua de pe laptop e lentă (~400 KB/s măsurat la 10:35); `npm install` a stat 11 min în rezolvarea pachetelor. Instalăm cu `--prefer-offline`. Primul build nativ poate dura mult dacă Gradle sau CocoaPods au de descărcat.
- La 10:45: iPhone-ul e văzut („available (paired)”), Android-ul nu (`adb devices` gol). `security find-identity -p codesigning` arată 0 identități de semnare: de verificat Apple ID-ul în Xcode.

## Decizii (câte un rând)
- 11:30 · **Design:** aplicația se inspiră din web (studioul lui W: culori, fonturi, ton), iar pentru revizuirea ecranelor folosim skillul `apple-design` (github.com/dickwu/apple-design-skill, MIT, commit 244c446). E instalat local în `.claude/skills/apple-design/` și e în afara Git, fiindcă include textul ghidurilor Apple, care nu e sub MIT. Implementatorii îl citesc de la calea absolută `/Users/bogdan/Dev/Personal/hackstage/.claude/skills/apple-design/SKILL.md`. De declarat la predare ca unealtă AI de design.
- 11:20 · Inspectorul de rețea al build-ului de dezvoltare e oprit (`app/plugins/withoutDevNetworkInspector.js`). De ce: trimitea spre Metro toate antetele, inclusiv parola de acces (consult Astra).
- 11:15 · Serverul de construcție e tunelul ngrok al lui W (`https://reboot-antitoxic-tux.ngrok-free.dev`), pus în `app/src/config.ts`; cererile poartă antetul `ngrok-skip-browser-warning`. La hostingul stabil se schimbă doar constanta.
- 10:55 · **Livrabilele trec înaintea ceasului** (decizia lui M): orele din `plan/07` rămân ordinea de lucru, nu porți; nu propunem tăieri doar pentru că a trecut o oră. Preferăm rezultate verificate.
- 10:55 · **Unde rulăm:** zi de zi pe simulatorul „iPhone 18 Pro”; „Bogdan's iPhone” doar când e nevoie de telefon real (cameră, sunet pe silențios, galerie, date mobile). Al doilea iPhone nu e legat încă.
- 11:05 · **Două iPhone-uri** pentru demo (confirmat de M): unul artist, unul fan; rolurile se împart la 13:30, după probe. Pe amândouă merge build-ul nostru (dev client, apoi Release); Expo Go rămâne doar rezervă de dezvoltare dacă semnarea se blochează, fiindcă demo-ul nu poate rula pe el (cere Metro) și nu dovedește permisiunile fără microfon.
- 10:58 · Adresa serverului e o singură constantă, `app/src/config.ts` (`API_ORIGIN`), provizoriu `https://seed.example`; cât e provizorie, aplicația pornește pe date de probă. De ce: W nu are încă hosting.
- 10:50 · **Doar iOS** (decizia lui M). Nu construim și nu testăm Android. Urmări de hotărât de oameni: (1) fără APK, prototipul de predare e invitația din browser a lui W, care după `plan/07` devine obligatorie și prima în tura de noapte; (2) pentru demo-ul pe două telefoane trebuie un al doilea iPhone, altfel un singur telefon cu ambele roluri („Deschide kitul pe acest telefon”).
- 10:25 · Șablonul `default` al `create-expo-app`, cu `src/app` (Expo Router). De ce: e șablonul public cerut de Art. 5.2 și are deja Router + TypeScript.
- 10:25 · Dosarele native `ios/` și `android/` rămân generate (`expo prebuild`), în afara Git. De ce: așa vine șablonul; configurarea stă în `app.json`.
- 10:40 · T1 lucrează în checkout-ul comun, T2 într-un worktree. De ce: build-urile native și `node_modules` trebuie să rămână în checkout-ul din care rulăm Metro.
- 10:48 · Identificatorul aplicației: `com.seedhackstage.app` (iOS și Android), nume „Seed”, schemă `seed`. De ce: trebuie unul unic pentru echipa Apple gratuită.
- 10:48 · Module native în plus față de `plan/10`: `expo-crypto` (cheia de fan, `request_id`), `expo-clipboard` („Copiază linkul”), `expo-haptics`, `expo-keep-awake`, `expo-dev-client`. De ce: un modul nativ adăugat mai târziu cere build nou.
- 10:40 · Fixture-urile sunt fișiere JSON în `app/src/fixtures/`, ca W să le poată folosi direct ca model de răspuns. Numele de câmpuri pe care `plan/03` nu le fixează sunt listate în `app/src/fixtures/README.md`, de confirmat cu W la înghețare.

## Adresa demo
- Server: (de la W)
