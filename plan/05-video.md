# 05 · Motorul video

Un singur motor face tot: lotul artistului, corecturile și clipul fanului. Primește un plan (vezi [03-date-si-fluxuri.md](03-date-si-fluxuri.md)) și scoate un MP4 vertical, cu un singur apel FFmpeg pe clip.

Motorul rulează numai pe server și e al lui W. Aplicația mobilă nu montează nimic: trimite filmarea și redă MP4-ul primit.

## Ieșirea (aceeași pentru toate clipurile)

- **Imagine:** 1080x1920, 30 fps, H.264 `yuv420p`, BT.709, `+faststart` (pornește imediat pe telefon).
- **Audio:**
  - fragmentul din piesă, AAC;
  - `loudnorm` la −14 LUFS, true peak −1,5;
  - apoi `alimiter` 0,75;
  - fade-out de 0,4 s.
- **Cadrele:** `scale … force_original_aspect_ratio=increase`, apoi `crop` la 1080x1920. Fiecare cadru pornește de la `in` din plan.
- **Textele:** PNG-uri transparente desenate cu GD, puse cu `overlay` și `enable='between(t,a,b)'`.
- **Eticheta AI, vizibilă** pe toată durata clipului, sus, mică:
  - „Montaj asistat de AI”, sau „Conține imagini generate cu AI” dacă vreun cadru e generat;
  - același text intră și în metadatele MP4 (`comment`, `description`), ca **măsură suplimentară**;
  - eticheta nu e o certificare juridică sau de platformă.
- **Pista de subtitrare** `mov_text`, limba `ron`, cu versurile (accesibilitate).
- **Posterul:** un JPG din clip, la 0,5 s.
- **Cele 13 verificări tehnice proprii ale exportului** sunt opționale (vezi ordinea din [07-program-pe-ore.md](07-program-pe-ore.md)). Dacă sunt construite, rulează după fiecare randare: rezoluție, raport, fps, codec, profil, culoare, audio, volum, durată, `faststart` etc., după specificațiile publice ale platformelor.
  - În interfață apare „✓ Export 13/13” **numai dacă toate 13 rulează și trec**. Dacă verificările nu sunt construite, cipul nu apare nicăieri și nu pomenim cifra.
  - Nu e o certificare TikTok și nu o prezentăm așa.

**Zona sigură pentru aplicațiile de clipuri verticale** (procente din cadru): sus 12,5%, jos 22%, dreapta 17%, stânga 5,5%. Niciun text în afara ei.

**Ținta de timp:** câteva secunde pe clip de 7–15 s. Verificăm durata la eveniment.

## Fragmentele: cum se calculează timpii

- AI-ul dă ID-uri de rânduri. Codul face din ele un fragment de **7–15 s**:
  - de la începutul primului rând la finalul ultimului;
  - adaugă rânduri până la minimum 7 s;
  - scoate rânduri peste 15 s.
- **Intrarea refrenului:** dacă fragmentul e refren și rândul dinainte e strofă, include și rândul dinainte, ca intrarea să cadă la mijlocul clipului.
- **Tăieturile** se mută pe începutul unui vers aflat la cel mult 0,6 s; altfel, pe o bătaie aflată la cel mult 0,3 s. Așa schimbarea de cadru cade pe muzică.
- **Un vers tăiat de marginea fragmentului** arată doar cuvintele care se aud în clip (timpul cuvântului între −0,1 s și finalul − 0,1 s), fără virgula de la capăt.

## Cele 3 formate

| Format | Cadrele | Textele |
|---|---|---|
| **Scenă POV** | Primul cadru atrage atenția: min(5 s, max(2,5 s, 35% din clip)). Restul se împarte egal în 2 cadre, sau 3 dacă rămân peste 6 s. | Cartonașul alb „POV: …” sus, de la 0 la max(primul cadru, 3 s); pe un prim-plan cu o față, la centru, pe piept. Versurile jos. |
| **Mesaj netrimis** | 2 cadre, tăiate la jumătate (lipite de vers sau bătaie). | O bulă de chat albastră (RGB 10,132,255), text alb, aliniată la dreapta, cu „Netrimis” și „!” roșu dedesubt. Apare la min(0,6 s, ¼ din clip) și ține până la final. **Fără versuri**, ca să nu se bată cu bula. |
| **Tranziție pe accent** | 2 cadre. Tăietura cade pe cel mai mare salt de energie între 35% și 75% din fragment (energie RMS pe ferestre de 20 ms, la 8 kHz mono). | Versurile jos. |

Fiecare format trebuie să se deosebească **din prima secundă, chiar fără sunet**: cartonaș alb, bulă albastră sau doar imagine.

## Subtitrările „Lumină” (stilul implicit)

Versul rămâne centrat, iar cuvântul cântat se luminează.

**Așezarea:**
- tot versul odată, centrat pe **tot** cadrul (x = 50%);
- cel mult 70% din lățime și cel mult 3 rânduri; dacă nu încape, literele se micșorează;
- centrul la 66% din înălțime pentru „jos”, 32% pentru „sus”, 50% pentru „centru”, sau unde a tras fanul.

**Fontul:** Bricolage Grotesque ExtraBold, 38/44/50 pt pe cadrul de 720 (S/M/L).

**Culorile:**
- ce urmează: alb ~51%;
- cuvântul cântat: alb plin, cu strălucire albă;
- ce s-a cântat rămâne alb plin;
- toate au umbră neagră moale.

**Fundalul:** o bandă de noapte (#080414, 56%) care se stinge lin (smoothstep) pe 96 px deasupra și dedesubt.

**Mișcarea:** niciuna. Versul apare și dispare în 0,16 s, iar strălucirea trece de pe un cuvânt pe altul cu un fade de 0,08–0,12 s. Cuvântul se aprinde cu 0,04 s înainte de timpul lui.

**Cum se randează:** un PNG pe vers (banda + cuvintele estompate), plus două pe fiecare cuvânt (aprins și strălucind), puse cu `enable` pe timpii cuvintelor.

**Trucuri GD:**
- GD nu are blur cu rază mare, așa că umbra și strălucirea se fac micșorând stratul de 8–10 ori și mărindu-l la loc în doi pași;
- sprite-urile au 56 px margine, altfel strălucirea iese tăiată drept;
- totul se desenează la scară dublă, apoi se micșorează.

**Celelalte stiluri din kit:**
- **Pop:** 2–3 cuvinte mari, centrate; o pastilă lime sare pe cuvântul cântat.
- **Cutie:** același ritm, pe cartonaș alb, cu cuvântul cântat în roz.
- **Clasic:** rândul alb cu contur, fără animație.
- **Fără:** fără versuri.

**Previzualizarea, cu trei locuri care desenează (server, web, aplicație):**

- **Nivelul 1:** niciun client nu desenează o previzualizare proprie. Artistul și fanul văd **MP4-ul randat de server**, deci exact ce se exportă. În timpul filmării apare doar rândul curent, orientativ.
- **Nivelul 2:** stilurile din kit folosesc chiar sprite-urile PNG ale serverului, plus un manifest cu timpii relativi la clip și pozițiile în cadrul de 1080×1920. Clientul aplică previzualizării același decupaj ca exportul.
- Așa geometria se calculează într-un singur loc: pe server.

## Clipul fanului

### Nivelul 1: din aplicație

Mecanica de pe telefon e în [10-aplicatia-mobila.md](10-aplicatia-mobila.md).

1. **Kitul dă aplicației** fragmentul aprobat, fără liniște în față, și versurile fragmentului. Aplicația le descarcă înainte de filmare.
2. **Filmarea:**
   - camera aplicației, **fără sunet**: microfonul nu înregistrează;
   - vertical, 720p, minimum 3 s; maximul e cel mai mic dintre 8 s și durata fragmentului;
   - piesa pornește odată cu filmarea, la finalul numărătorii;
   - rândul curent al versurilor apare pe ecran;
   - rezerva (decizia de la 13:30, pe fiecare telefon): selectorul de sistem, adică fanul ascultă fragmentul, apoi filmează cu camera telefonului sau alege un fișier.
3. **Pe server:**
   - citește filmarea și verifică dacă are video;
   - respinge, cu mesaj, o filmare sub 3 s; pe una mai lungă decât limita o taie la primele secunde;
   - acceptă MOV și MP4, H.264 și HEVC;
   - aplică **o singură dată** rotația din metadate: telefonul filmează „culcat” și notează rotația;
   - aduce cadența variabilă la 30 fps;
   - dacă e HDR (iPhone HLG/PQ), o convertește în SDR. Camera sistemului de pe iPhone dă des HEVC și HDR, deci rezerva trece sigur pe aici;
   - aruncă sunetul camerei, dacă există;
   - durata vine din fișier; durata trimisă de aplicație e rezerva.
4. **Planul fanului:**
   - planul aprobat, cu un singur cadru (filmarea lui) și durata = min(clipul aprobat, filmarea);
   - versurile vin din copia păstrată în planul versiunii aprobate (`lyrics`), și atunci când formatul aprobat e „Mesaj netrimis”;
   - la nivelul 1, versurile sunt în stilul Lumină, jos; la nivelul 2, în stilul, mărimea și poziția alese de fan;
   - **fără** POV, mesaj sau cadrele artistului;
   - eticheta rămâne „Montaj asistat de AI”.
5. **Același motor:** MP4 1080x1920 cu piesa curată, de la începutul fragmentului, **gata de salvat în galerie**.

**Sincronizarea:** fanul filmează un obiect, nu cântă pe buze, deci câteva zecimi de secundă nu se văd. Aplicația trimite `audio_offset_ms`; îl folosim doar dacă proba arată un decalaj vizibil.

### Nivelul 2: invitația din browser

Pentru cine nu are aplicația. Folosește același export de pe server. E obligatorie la predare dacă APK-ul complet nu trece testul de instalare.

1. **Varianta simplă, prima:** încărcarea unui fișier (input cu `capture`). Fanul ascultă fragmentul, filmează cu camera telefonului și trimite fișierul.
2. **Varianta cu cameră în pagină**, doar dacă rămâne timp:
   - kitul pregătește audio pentru căști, cu **3 s de liniște în față**. Piesa pornește chiar la atingerea „Filmează” (singurul mod sigur în browser pe iOS), iar numărătoarea 3-2-1 consumă liniștea;
   - `getUserMedia` + `MediaRecorder`; MP4/H.264 dacă browserul îl suportă, altfel WebM;
   - WebM-ul din MediaRecorder n-are durata în antet: se folosește durata raportată de browser.

Filmarea fanului rămâne pe server și **nu se trimite** la furnizorul AI.

## Detectorul de refren (nivelul 2)

- **Analiza sunetului:**
  - audio PCM mono, 8 kHz, cadre de 10 ms;
  - tempo din autocorelația atacurilor (60–180 BPM, preferință spre 120), apoi bătăile aliniate pe atacuri;
  - curba de energie în 120 de bare, întinsă pentru contrast (piesele masterizate sunt tari peste tot).
- **Nota rândului** = 0,45 energie + 0,35 repetiție (≥ 85% asemănare) + 0,2 dacă e marcat ca refren.
- **Fereastra de 7–15 s** = 0,45 nota rândurilor + 0,2 creșterea la intrare (doar dacă înainte sunt ≥ 4 s de muzică) + 0,35 volum.
- **Ieșirea:** 3 motive în română, cu cifre („energia crește cu 65%”, „se repetă de 4 ori”). AI-ul le primește ca indiciu, iar harta le afișează.

## Nivelul 3 (doar în pitch): videoclipul oficial

**Doar din fișierul furnizat de casa de discuri**, nu descărcat de pe platforme.

- **Potrivirea pe sunet:**
  - un videoclip începe des altfel decât piesa audio;
  - atacurile sunetului (cadre de 20 ms) se corelează pe ±40 s.
- **Cântărețul în cadru:**
  - Apple Vision caută fețele și grupează persoanele după față și haine;
  - cântărețul e cel cu cele mai multe apariții și cu gura în mișcare;
  - decupajul 9:16 îl urmărește plan cu plan.
- **Benzile negre:** `cropdetect`.
- **„Clipul original”:** porțiunea exactă din videoclip, verticală, cu sunetul piesei, deci buzele se potrivesc.
