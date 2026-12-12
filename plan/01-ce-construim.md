# 01 · Ce construim

## Pe o pagină

**Seed:** artistul sau casa de discuri încarcă o piesă. Seed importă versurile sincronizate pe cuvânt, alege 2 fragmente bune și randează 6 clipuri verticale (3 formate × 2 fragmente). Artistul cere corecturi în cuvintele lui, de exemplu „înlocuiește cadrul din primul plan cu …”. Fiecare corectură devine o versiune nouă, iar originalul rămâne. Clipul aprobat devine un **kit de fan**: fanul scanează QR-ul, se filmează pe piesă și primește un **MP4 salvat pe telefon**.

**Două fețe, un singur server:**

- **studioul web**, unde se încarcă piesa și se verifică versurile;
- **aplicația Seed pentru telefon** (React Native), unde artistul vede lotul, corectează și aprobă, iar fanul scanează, filmează și își salvează clipul.

Cele două se construiesc în paralel, de la 10:00: un coleg pe web și server (**W**), celălalt pe aplicație (**M**). **Demo-ul se face în aplicație, implicit pe două telefoane** (vezi [10-aplicatia-mobila.md](10-aplicatia-mobila.md)).

**Direcția reală (hotărâtă sâmbătă, ~15:15): campanii cu premii, măsurate prin TikTok.** Dintr-o piesă, AI-ul face automat clipuri în stil TikTok, pe care artistul le corectează în cuvinte și le aprobă (provocarea „Jackpot”: conținut automat pentru artiști). Clipul aprobat devine un kit cu care orice fan își face propriul clip, cu sunetul din studio. Un partener (festivalul, casa de discuri sau un brand) pune un premiu peste kit. Fanul își postează clipul pe TikTok, își conectează contul o dată și își înscrie postarea, iar Seed citește vizualizările și like-urile reale prin API-ul TikTok. Câștigă clipurile cele mai văzute. În produs, campania stă pe pagina artistului din aplicația festivalului; exemplul din pitch e o aplicație ca a NIBIRU, pomenită doar verbal (vezi [08](08-demo-si-pitch.md)). Cine plătește: casa de discuri (abonament pe artist), festivalul sau brandul (pe campanie); fanul nu plătește.

Slogan: **„Seed‑ul nostru, feed‑ul vostru.”**

Culorile au sens fix în toată aplicația: **lime = artistul**, **violet = AI-ul**, **roz = fanii**.

**Demo-ul pe care îl păstrăm:** 2 fragmente × 3 formate → artistul cere o corectură în cuvintele lui → aprobă versiunea → celălalt coleg scanează QR-ul cu aplicația, filmează și salvează MP4-ul. Nu avem nevoie de participanți externi, de postări reale sau de feedback de la public.

## Drumul demo-ului (ce trebuie să meargă cap-coadă)

Pașii 3–8 se fac în aplicație, pe telefon.

1. Piesa ajunge pe server (fișier audio + LRC) împreună cu imaginile: piesa demo se încarcă direct, iar formularul web vine imediat după ce drumul de pe telefon e verde.
2. Verifici versurile în studioul web: asculți pe rând, corectezi textul și timpii, marchezi refrenul.
3. AI-ul alege 2 fragmente și spune de ce.
4. Apar 6 clipuri, primul în câteva secunde.
5. Corectezi un clip în cuvinte și vezi ce a înțeles AI-ul.
6. Aprobi și apare QR-ul.
7. Fanul (colegul) scanează cu aplicația, filmează 3–8 s un obiect, cu piesa auzindu-se, și salvează MP4-ul în galerie.
8. În antetul lotului: „Lot: N clipuri în M:SS”, cu numărul real de clipuri, și „Corectat și aprobat în M:SS, după N corecturi”.

În pitch deschidem pe un lot generat mai devreme, la eveniment, și o spunem. Live rămân pașii 5–7 (vezi [08-demo-si-pitch.md](08-demo-si-pitch.md)).

## Niveluri de scop

Ordinea de construcție urmează nivelurile. Treci la nivelul următor doar când cel curent merge pe telefon.

### Nivelul 1: demo-ul (obligatoriu)

Întâi drumul de pe telefon, apoi partea web a nivelului 1.

| Funcție | Unde | Varianta minimă care ajunge |
|---|---|---|
| Piesa demo | server (W) | Fișier audio + LRC-ul furnizat pentru această piesă (avem dreptul să afișăm versurile în clipurile exportate), încărcate direct din materialele autorizate. |
| Imaginile | server (W) | Proprii sau fictive (minimum 3). |
| Versurile | server (W) | Importate din LRC. |
| Alegerea fragmentelor | server (W) | AI-ul alege ID-uri de rânduri; codul calculează timpii (7–15 s). Rezerva după reguli, din secțiunile marcate, se construiește prima și e afișată ca „AI simulat”. |
| Cele 3 formate | server (W) | POV, Mesaj netrimis, Tranziție pe accent (vezi [05-video.md](05-video.md)). |
| Randarea | server (W) | Un singur apel FFmpeg pe clip; versuri „Lumină”, întâi pe rând, apoi pe cuvânt; eticheta AI; coadă cu prioritate pentru primul clip, pentru corecturi și pentru clipurile fanilor. |
| API-ul pentru aplicație | server (W) | Rutele JSON din [03-date-si-fluxuri.md](03-date-si-fluxuri.md). |
| Lotul | aplicație (M) | 6 clipuri cu stări, player vertical pe tot ecranul, timpii lotului, „Generează alt lot”. |
| Corectura | aplicație (M) + server (W) | Text liber → operații pe plan → versiune nouă; panoul „Ce am înțeles”. |
| Aprobarea și kitul | aplicație (M) + server (W) | Aprobarea dă un token. QR-ul apare în aplicație și poartă `/k/{token}?e=qr`, iar „Copiază linkul” oferă `/k/{token}`. |
| Clipul fanului | aplicație (M) + server (W) | Scanare în aplicație, camera aplicației fără sunet (sau selectorul de sistem, pe telefonul care nu trece proba), numărătoare de 3 s, piesa se aude, rândul curent pe ecran, montaj pe server, salvare în galerie. |
| Eticheta AI | server (W) | Vizibilă pe imagine; în metadate, ca măsură suplimentară. |
| Build-urile de demo | aplicație (M) | Build de release pe telefoanele de scenă și APK semnat pentru predare. Dacă APK-ul complet nu trece testul de instalare, predarea se face cu invitația din browser. |
| Invitația din browser | server + web (M) | `/k/{token}`: fanul fără aplicație ascultă, încarcă filmarea, își descarcă clipul. E și prototipul de predare (fără APK) și forma în care kitul intră în aplicația unui partener. Urcată din nivelul 2. |
| Campania cu premii | server + web + aplicație (M) | Premiul peste kit; înscrierea cu linkul postării, verificat prin oEmbed, și codul de concurs; „Conectează TikTok” cu vizualizările reale (sandbox, conturile echipei); pagina organizatorului cu clasamentul după vizualizări și drumul prin kit (vezi [03](03-date-si-fluxuri.md)). |
| Formularul „Piesă nouă” | studioul web (W) | Titlu, artist, audio, LRC, imagini. Vine după ce drumul de pe telefon e verde. |
| Verificarea versurilor | studioul web (W) | Text, timpi, Refren/Strofă, ascultare pe rând. Vine după ce drumul de pe telefon e verde. |

### Nivelul 2: ce face demo-ul memorabil (doar dacă nivelul 1 e stabil)

- **Invitația din browser**, cu încărcarea unui fișier: kitul devine testabil fără aplicație, inclusiv pe iPhone-urile evaluatorilor. E obligatorie la predare dacă APK-ul complet nu trece testul de instalare.
- **Pagina de rezultat** (web) cu timpii lotului și ai corecturii („corectat și aprobat în …”) și drumul prin kit: Deschideri de kit → Filmări trimise → Clipuri gata → Descărcări (plus „Apăsări pe Distribuie”, dacă le măsurăm). Scanările, adică deschiderile prin QR, apar separat.
- **Stilurile de versuri** în kit (Lumină, Pop, Cutie, Clasic, Fără), mutate cu degetul, în aplicație.
- **Lotul și corectura în studioul web**, peste aceleași acțiuni ca aplicația.
- **Harta piesei**: energia piesei, refrenul detectat și caseta „De ce aici”.
- **Zidul live** pentru ecranul demo: arată numai clipurile cu acord de afișare. Pe zid nu afișăm o invitație la upload pentru public.
- **„Exclude” și „Readu în lot”** în aplicație.
- **Transcrierea cu Whisper**, pentru piesa proprie, dacă n-avem LRC.

### Nivelul 3: doar în pitch, ca „următorul pas”

- **Aplicația în magazine**, conturi de artist și o invitație care se deschide fără instalare (vezi [10-aplicatia-mobila.md](10-aplicatia-mobila.md)).
- **Integrare viitoare, pentru surse autorizate:** linkul piesei (YouTube / Spotify → audio) și căutarea versurilor în LRCLIB. Un link public sau accesul la versuri printr-un API nu dă drept de descărcare, montaj sau redistribuire.
- Filmări din videoclipul oficial, doar din fișierul furnizat de casa de discuri, cu artistul urmărit în cadru.
- Porțiunea aleasă liber de casa de discuri și formatul „Clipul original”.
- Separarea vocii și alinierea fină pe voce pentru rap rapid.
- Pagina casei de discuri și pachetul de postare.

## Ce nu intră în demo

- **Versuri traduse:** păstrăm versurile în limba piesei.
- **Subtitrări cinetice:** folosim stilul Lumină, cu text centrat, fără cuvinte care sar sau efecte de neon.
- **Intro video generat cu AI în care apare artistul:** nu generăm asemănarea unei persoane reale.

## Ținte și măsurători

**Ținte pentru demo** (le verificăm la eveniment, pe date mobile, și prezentăm valorile măsurate):

| Ce | Țintă |
|---|---|
| Randarea unui clip de 7–15 s | câteva secunde |
| Lotul de 6 clipuri | sub un minut după ce AI-ul a ales fragmentele |
| O corectură, de la cerere la versiunea aprobată | în jur de un minut |
| Clipul fanului, de la trimiterea filmării la MP4-ul gata | sub un minut |
| O repetiție completă a demo-ului, cu oglindire | sub 2:45 |
| Exportul (opțional) | 13/13 verificări tehnice proprii, numai dacă toate 13 chiar rulează și trec |
