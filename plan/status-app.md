# Status · pista `app/` (M)

Actualizat: sâm. 12 dec., 13:45

## Blocul curent
**10:00–10:45 · Scheletul și contractul** → urmează **10:45–13:30 · Primul clip și probele telefoanelor**.
Următoarele controale: **12:00** (aplicația pornește pe ambele telefoane și arată `/api/ping`, trecând de parolă) · **12:30** (un MP4 de pe server se redă în aplicație) · **13:30** (decizia de cameră și rolurile).

## Făcut
- `app/` creat din șablonul public `create-expo-app` (default): Expo SDK 58.1, React Native 0.88, Expo Router, TypeScript. `node_modules` instalat, `package-lock.json` în Git (10:45).
- T2 · `app/src/api/types.ts` + 15 fixture-uri JSON în `app/src/fixtures/` (cele 5 scenarii din `plan/10`), pe `main` (61c646b). Verificat: JSON valid, `tsc` trece. Numele nefixate de `plan/03` sunt în `app/src/fixtures/README.md`, de confirmat cu W.
- T1 · module native, permisiuni fără microfon (verificat în `Info.plist`), build de dezvoltare pe simulatorul „iPhone 18 Pro” (b0574c4, 55dd8d9). Build-ul pe telefonul fizic: nefăcut, lipsește certificatul de semnare.
- T3 · accesul la demo, clientul API cu comutatorul „date de probă / server”, ecranul rolului cu ping, lista pieselor (eacc964, a268437, b3fe016), după consultul Astra. Verificat pe simulator, pe date de probă: acces → rol → piese → lot (provizoriu) → înapoi. Pe serverul real (tunelul ngrok), verificat pe simulator la 11:30: parolă greșită → „Cod de acces greșit”; acces corect → ecranul rolului cu „Server: conectat · ora”.
- T6 · ecranul lotului (b83825a): carduri, stări, polling la 2 s, timpii lotului, „Aprobă”, „Generează alt lot”. Verificat pe simulator, pe date de probă: lotul pe jumătate randat trece singur la cel randat; „Generează alt lot” reia secvența.

- T7 · ecranul clipului (8831fdb, 1704b61): player cu antetul de acces, pastile de versiuni, „De ce acest fragment”, „Ce am înțeles”, „Compoziția”, corectura cu cipuri și `request_id` păstrat, „Aprobă vN”, „Kit de fan”. Verificat pe simulator, pe date de probă: v1/v2, corectură acceptată, corectură respinsă („Cererea nu a produs o versiune nouă”), aprobare, „1 aprobat”. Redarea unui MP4 real nu e verificată: serverul nu are încă clipuri.
- T8 · ecranul kitului (1f21333): QR pentru `/k/{token}?e=qr`, „Copiază linkul”, „Deschide kitul pe acest telefon”. Verificat pe simulator, pe date de probă.
- Build-ul de dezvoltare e instalat pe „Bogdan's iPhone” (12:00), semnat cu echipa personală Apple. Nepornit încă pe telefon: trebuie „Trust” în Setări și aceeași rețea cu laptopul.
- Piese comune pentru fan (fb22fe1): cheia de fan (`app/src/api/fan-key.ts`), kitul deschis ținut în memorie și constanta `CAPTURE_MODE` (`app/src/fan/kit-session.ts`), playerul cu cheie de fan și mărime mică.
- T9 · fanul: „Scanează un kit” și invitația (45a4766). Verificat pe simulator, pe date de probă: un link de pe altă adresă e refuzat („Codul acesta nu e un kit Seed.”); linkul kitului de probă deschide invitația; „Deschide kitul pe acest telefon” de pe ecranul artistului ajunge la aceeași invitație. Scanarea cu camera nu e verificată (simulatorul nu are cameră).
- T10 · fanul: „Ascultă fragmentul, apoi filmează” cu selectorul de sistem, trimiterea multipart cu progres, cererea păstrată pe telefon, așteptarea randării (3f4e2a6). Verificat pe simulator, pe date de probă: galeria se deschide fără cerere de permisiune; un clip de 2 s e refuzat („Filmarea are sub 3 s…”); un clip de 5 s trece prin „Trimit filmarea… 83%” → „Montez clipul…” → navigare la `/fan/clip/501`. Neverificat: reluarea după închiderea aplicației, starea `eroare`, trimiterea reală spre server.
- T11 · „Clipul tău e gata” (5e0c7a6). Verificat pe simulator, pe date de probă, tot drumul fanului: link → invitație → galerie → trimitere → „Montez clipul…” → clipul se redă; „Salvează în galerie” cere doar dreptul de adăugare („Allow Seed to add photos and videos…”) și ajunge la „Salvat în galerie ✓”; „Distribuie” deschide foaia nativă cu fișierul video; bifa de acord se pune prin `setConsent`. Neverificat: descărcarea clipului real de pe server cu cheia de fan.
- T13 · fontul de titluri Bricolage Grotesque 600/800, ca pe web, încărcat la rulare (eca710b); eroarea de la „Aprobă” apare deasupra barei de jos; câmpul de corectură nu mai subliniază cuvintele. Verificat pe simulator: titlurile și diacriticele apar în fontul nou pe ecranul rolului și pe lot. După `git pull` e nevoie de `npm install` în `app/` (un pachet nou).
- T12 · camera din aplicație, `/fan/kit/[token]/camera` (7ce09b9, 8c29058): pregătirea piesei în cache, numărătoarea 3, 2, 1, filmarea fără sunet cu piesa pornită, rândul de versuri, oprirea la limită, predarea către trimitere. Proba de captură pe „Bogdan's iPhone” (iPhone 15 Pro Max), pe date de probă, ~13:10 (spus de M): numărătoarea merge, **nu apare cererea de microfon**, tonul de probă se aude în timpul filmării, **și pe silențios**. Confirmat tot de M, ~13:25: rândul de versuri se schimbă în timpul filmării; după oprire vin „Trimit filmarea…” și „Clipul tău e gata”; „Salvează în galerie” cere doar dreptul de adăugare și clipul apare în Poze. Clipul de probă are acum sunet (4b544a2) și, salvat în Poze, se aude (confirmat de M, ~13:35). Rămâne neverificat: lipsa pistei de sunet din fișierul filmat (se vede când îl primește serverul) și tot drumul pe serverul real. Telefoanele reale merg la cameră, simulatorul la selector (`CAPTURE_MODE` din `app/src/fan/kit-session.ts`).
- T14 · reparațiile de design din revizuirea cu `apple-design` (a7eb4e5 pe ramură, pe `main` după rebase): text de minimum 11 pt pe cardurile lotului, „Generează alt lot” ca buton secundar, titluri de ecran 28/34, ecranul de filmare aliniat sus. Verificat pe simulator doar ecranul lotului: etichetele încap, nimic tăiat.
- T16 · iconița Seed (sămânță lime cu triunghi de redare, desenată vectorial, în format Icon Composer), ecranul de pornire pe fundalul nostru și aspectul doar întunecat (68c05b9). Verificat: `expo prebuild` trece, `Info.plist` are `UIUserInterfaceStyle = Dark` și nicio cheie de microfon. Build-ul nou pe simulator e făcut (13:50, 0 erori): iconița apare pe ecranul principal, aplicația pornește din Metro pe fundalul întunecat. Reinstalarea a șters accesul salvat pe simulator (se reintroduce la probă). Pe telefon urmează, o dată cu textele de permisiune de la copywriter.

## În lucru
- T15 · bara nativă de navigare pe toate ecranele, simboluri SF în loc de caractere, piese comune (iconiță, vibrații, stări de încărcare/eroare) — Luna, worktree, pornit 13:30 — `taskId`: `node:delegated-task:command%3Amcp%3Ade374c4e-814e-4ab4-880d-bdad8b67c4d7%3Adelegate-task%3A66f76840-b93a-4018-800f-9c707454417b`
- Consult Astra (cerut de M): textele aplicației rescrise ca de un copywriter senior, ecran cu ecran, cu vocea, glosarul și termenii iOS în română; nu editează fișiere, întoarce lista „text actual → text nou” — pornit 13:38 — `taskId`: `node:delegated-task:command%3Amcp%3Ade374c4e-814e-4ab4-880d-bdad8b67c4d7%3Adelegate-task%3Ac349a90c-af3d-4e72-afc7-961c4a9a1afc`

## Urmează (în ordine)
1. După T15: lotul cu carduri mari 9:16 derulate orizontal; clipul cu bara de jos plutitoare și corectura într-un panou nativ.
2. Apoi ecranele fanului (invitație, filmare, clipul gata) și camera, în același limbaj; ecranul rolului și cel de acces.
3. Build nativ nou pe telefonul lui M (iconița, ecranul de pornire, aspectul întunecat), o dată cu textele de permisiune; pe simulator e făcut.
4. Proba cu text mărit (Dynamic Type) și VoiceOver pe ecranele demo-ului.
5. Cu serverul lui W: redarea unui MP4 cu antetul de acces, trimiterea pe date mobile, scanarea QR pe telefon.
6. Build-ul Release pentru demo, pe ambele iPhone-uri.

## Ce aștept de la oameni
- De la M, pe telefon: Setări → General → VPN & Device Management → „Trust”; apoi Seed deschis pe aceeași rețea cu laptopul.
- De la W: rutele `/api/songs`, `/api/songs/{id}/lot` și un MP4 randat, ca să verificăm redarea reală.
- Al doilea iPhone: legat prin cablu când ajungem la proba pe două telefoane (nu acum).
- W trebuie să afle că, fără Android, invitația din browser devine livrabilul de predare.

## Buguri și riscuri cunoscute
- Metro rulează din terminalul lui M (de la ~13:15), nu ca sarcină a orchestratorului; cel pornit de orchestrator s-a oprit la 13:09, la limita de 2 ore. Dacă aplicația de dezvoltare nu găsește serverul: `cd app && npx expo start --dev-client`.
- Orele notate în acest fișier între 12:15 și 13:45 au fost estimate și sunt cu circa 35 de minute înaintea ceasului real (ultima intrare reală: 13:10). Ordinea lor e corectă.
- Tunelul lui W a fost oprit la 12:26 (`ERR_NGROK_3200`, „endpoint is offline”): aplicația arată „Serverul a răspuns cu o eroare (404)”. Îl repornește W; până atunci lucrăm pe date de probă.
- Trimiterea filmării folosește încărcarea nativă din `expo-file-system` (singura cu progres), care nu are opțiune de refuzat redirecționările. Adresa de plecare e verificată (doar serverul configurat), dar dacă serverul ar redirecționa spre altă adresă, cheia de fan ar putea pleca acolo. De pus în auditul dinaintea demo-ului; serverul nu trebuie să redirecționeze `POST /api/k/{token}/fan-clips`.
- Pe simulator, reîncărcarea automată (Fast Refresh) nu mai ajunge la aplicație („No apps connected” în jurnalul Metro): după o schimbare de cod repornesc aplicația. O rută nouă cere oricum repornire.
- „Deschide camera” din selectorul de sistem e ascuns până la proba pe telefon: camera sistemului filmează cu sunet, iar build-ul nostru nu are permisiunea de microfon; se poate închide aplicația.
- Pe datele de probă, kitul apare doar la varianta deja aprobată din fixture (POV); aprobarea altei variante arată „Aprobă o versiune ca să apară kitul de fan” pe ecranul kitului. Pe server, lotul recitit aduce kitul.
- De spus lui W: `GET /api/songs` nu există încă (404), iar mesajul de eroare vine în engleză („The route api/songs could not be found.”); contractul cere `message` în română, gata de afișat, și pentru 404/500.
- iOS oferă „Save Password?” la ieșirea de pe ecranul de acces, chiar cu `textContentType` schimbat. Se închide cu „Not Now”; de tastat accesul înainte de oglindire.
- Fixture-urile au adrese media pe `seed.example`: în modul „date de probă” posterele și clipurile nu se pot încărca.
- Rețeaua de pe laptop e lentă (~400 KB/s măsurat la 10:35); `npm install` a stat 11 min în rezolvarea pachetelor. Instalăm cu `--prefer-offline`. Primul build nativ poate dura mult dacă Gradle sau CocoaPods au de descărcat.

## Decizii (câte un rând)
- 13:45 · Copywriterul poate propune și alte formulări pentru textele fixe (cererea lui M). Cele folosite și pe web, pe server sau în pitch („Ce am înțeles”, numele formatelor, „AI simulat”, etichetele de AI) vin marcate separat și nu se schimbă doar în aplicație; marcarea AI rămâne explicită și vizibilă.
- 13:38 · Textele aplicației se rescriu după lista copywriterului (Astra), la cererea lui M. Rămân fixe: „Montaj asistat de AI”, „Conține imagini generate cu AI”, „Ce am înțeles”, numele formatelor, „AI simulat” / „Claude”, și faptele din nota pentru demo. Textele din `plan/02` și cele de pe web nu se schimbă fără W; diferențele i se spun.
- 13:25 · **Trecerea „nativ iOS” (cererea lui M: „fă aplicația să se simtă cât mai nativ, cu skillul apple”; M a dat mână liberă).** Direcția, după `apple-design`: (1) bara nativă de navigare pe toate ecranele, cu butonul standard de înapoi și titlu scurt, titlu mare pe liste (`toolbars.md`); (2) simboluri SF în loc de caractere; (3) acțiunea principală într-o bară de jos plutitoare, una singură colorată pe ecran (`buttons.md`, `liquid-glass.md`); (4) corectura într-un panou nativ cu trepte (`sheets.md`); (5) lotul ca rânduri de carduri mari 9:16 care se derulează orizontal; (6) schelete la încărcare, vibrații de sistem la aprobare și salvare (`loading.md`, `playing-haptics.md`); (7) iconiță și ecran de pornire proprii. Fontul Bricolage rămâne doar pe titluri; sensul culorilor și eticheta de AI nu se schimbă.
- 13:25 · Abateri de la `plan/02` acceptate de M pentru aplicație (de spus lui W; `plan/02` rămâne neschimbat până e de acord și W): cardurile lotului nu mai au butoanele „Aprobă” și „Corectează” (se ajunge la ele din ecranul clipului), iar cele trei carduri ale unui fragment se derulează orizontal în loc să stea toate pe un rând.
- 13:20 · Revizuirea de design (skillul `apple-design`, pe capturi și pe valorile din cod): contrastul e bun peste tot (cel mai slab text: 5,6:1 pe fundalurile noastre, pragul e 4,5:1); singura abatere de accesibilitate e textul sub 11 pt de pe cardurile lotului. Neverificat: textul mărit din setările iOS (Dynamic Type) și VoiceOver.
- 13:10 · „Bogdan's iPhone” păstrează camera din aplicație: proba de captură a trecut (fără microfon, piesa se aude pe silențios). Al doilea iPhone e netestat.
- 13:05 · Pe iPhone, `CameraView.isAvailableAsync` nu există (e doar pentru web) și arunca eroare; „fără cameră” înseamnă acum doar simulatorul (4796673).
- 12:28 · Pe datele de probă, „clipul randat” al fanului e un fișier de test din `app/assets/fixtures/` (4 s, făcut cu ffmpeg), ca salvarea în galerie și distribuirea să se poată verifica înainte ca serverul să randeze. Pe server, clipul se descarcă o dată în cache și se redă local.
- 12:20 · Fanul se construiește întâi în forma „selector de sistem” (ascultă fragmentul, apoi alege filmarea), fiindcă se poate verifica pe simulator; camera din aplicație vine după, pe telefon. Comutarea e constanta `CAPTURE_MODE`.
- 12:15 · Playerul de clip are mărime fixă (cel mult 52% din înălțimea ecranului), nu lățimea întreagă: un cadru 9:16 lat cât ecranul îl umplea cu totul.
- 12:00 · Semnarea: Apple ID-ul lui M în Xcode (echipa personală). Certificatul intermediar Apple WWDR G3 e în keychain, deci `security find-identity` vede acum o identitate validă și merge și build-ul prin Expo CLI.
- 11:25 · Culorile aplicației sunt cele din `web/resources/css/app.css` (`app/src/theme.ts`).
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
- Server: `https://reboot-antitoxic-tux.ngrok-free.dev` (tunelul lui W; utilizatorul și parola se tastează pe telefon).
