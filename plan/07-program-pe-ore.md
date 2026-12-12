# 07 · Programul pe ore

**Construcție non-stop: sâmbătă, 12 decembrie, ora 10:00 → duminică, 13 decembrie, ora 10:00. Locația rămâne deschisă peste noapte.**
Dacă vrem să lucrăm acasă, întrebăm organizatorul. Dreptul de a ieși din sală nu înseamnă automat permisiunea de a lucra din alt loc.

Două piste, în paralel de la 10:00:

- **W** (web și server): Laravel, coada, FFmpeg, AI-ul, API-ul JSON, studioul web;
- **M** (mobil): aplicația React Native, fixture-urile, build-urile, telefoanele (vezi [10-aplicatia-mobila.md](10-aplicatia-mobila.md)).

Asistenții AI de cod lucrează cu amândoi, în repository-ul inițializat la startul evenimentului.

**Regula de aur:** la fiecare punct de control, ori merge **în aplicație, pe telefon**, ori tăiem din scop. Nu „mai încercăm puțin”.

**W e drumul critic.** Tot ce arată aplicația vine de la server, iar serverul rămâne întreg la W. De aceea:

- W construiește întâi varianta simplă care merge cap-coadă și abia apoi o îmbunătățește;
- M construiește pe fixture-uri până apare ruta reală;
- M îl ajută pe W fără să scrie cod de server: testează cu filmări reale și verifică răspunsurile față de fixture-uri.

**Patru decizii au ceas:** camera și rolurile telefoanelor la 13:30, primul clip făcut din LRC la 15:30, lotul la 16:30, corectura cu AI la 18:30.

---

## Sâmbătă, 12 decembrie

### 08:00–09:30 · Check-in; 09:30–10:00 · Deschidere

- Venim amândoi cu actele de identitate și codul QR de acces al echipei. Fiecare verifică dinainte că a confirmat regulamentul prin linkul individual. La check-in semnăm acordul aplicabil (Anexa 1 pentru participanții majori).
- Dacă un telefon de test a lipsit din lista comunicată la confirmare, cerem acceptul explicit al organizatorului înainte de a-l folosi. Folosim date mobile; pentru Wi-Fi-ul locației cerem acordul separat.
- Întrebăm organizatorul trei lucruri:
  - dacă telefoanele pot intra în rețeaua locației (Art. 5.8), pentru legătura cu laptopul în timpul construcției;
  - dacă la demo putem lega laptopul la proiector prin HDMI;
  - cum ajunge sunetul în sală.

### 10:00–10:45 · Scheletul și contractul

**Împreună, primele 20 de minute:** înghețăm contractul din [03](03-date-si-fluxuri.md): rutele, câmpurile, stările, adresele media, accesul.

| W | M |
|---|---|
| Repository nou; Laravel + Inertia + Vue + Tailwind; baza de date; **link HTTPS stabil, cu parolă**, pe hostingul pe care îl vom preda; ruta `/api/ping`; piesa, LRC-ul și imaginile autorizate urcate pe server; licența fontului | În același repository, dosarul `mobile/`: proiect Expo din șablonul public, cu **toate modulele native** din [10](10-aplicatia-mobila.md), inclusiv selectorul video al sistemului; camera configurată fără microfon; **pornește imediat build-urile locale** pe iPhone și pe Android (merg în fundal); începe cele 5 fixture-uri |

- Un tunel de pe laptop e acceptabil doar ca ajutor de construcție.
- Pentru identitate folosim numele „Seed” în text sau desenăm logo-ul și iconița aplicației în intervalul de construcție.
- ✅ **Control 10:45:** linkul HTTPS cu parolă răspunde în browserul telefonului, pe date mobile. Contractul e înghețat. Build-urile rulează.
- Workerii cozii și fixture-urile se pot termina după 10:45.

### 10:45–13:30 · Primul clip și probele telefoanelor

| W | M |
|---|---|
| Motorul video: un plan scris de mână → MP4 1080x1920 cu cadrele, fragmentul audio (loudnorm), poster; servirea video cu `Range`, în spatele parolei. Apoi ruta de probă: primește o filmare de pe telefon → MP4 normalizat cu fragmentul piesei (rotație, HDR → SDR, cadență, fără sunetul camerei) | Aplicația pe ambele telefoane. Cele trei probe din [10](10-aplicatia-mobila.md), pe rând: captura locală, apoi drumul prin server, apoi salvarea în galerie. Proba selectorului de sistem, cu un fișier real. Redarea unui MP4 de pe server, cu antetul de acces și cu derulare. Între timp, ecranul lotului pe fixture-uri |

- ✅ **Control 12:00 (build-urile):** aplicația pornește pe ambele telefoane și afișează răspunsul de la `/api/ping`, trecând de parolă. Dacă o platformă nu e pe telefon, M continuă pe cealaltă și o reia după 13:30. Telefonul fără build se notează **„netestat”**, nu „picat”.
- ✅ **Control 12:30:** un plan scris de mână se randează pe server și **se redă în aplicație**, pe fiecare telefon care are build. Putem arăta clipul echipei de evaluare intermediară când trece pe la noi.
- ✅ **Decizie la 13:30, pentru fiecare telefon în parte:**
  - dacă proba de captură trece pe acel telefon, el păstrează **camera din aplicație**;
  - dacă nu, acel telefon trece la **selectorul de sistem** („asculți, apoi filmezi”) și nu mai pierdem timp cu camera lui;
  - o problemă de upload, de orientare, de HDR sau de galerie se repară. Ea **nu** schimbă decizia despre cameră;
  - un telefon „netestat” își face probele când îi pornește build-ul. Până atunci nu hotărâm nimic pentru el.
- ✅ **Tot la 13:30 împărțim rolurile.** Telefonul fanului e cel care filmează cel mai bine. Telefonul artistului are nevoie doar de redare, corectură, aprobare și QR. Dacă un telefon e încă „netestat”, împărțirea e provizorie și pornește de la telefonul care merge.

### 13:30–16:30 · Lotul

**W, în ordinea asta** (întâi varianta simplă, cap-coadă):

1. tabelele (vezi [03](03-date-si-fluxuri.md)), parserul LRC, piesa demo încărcată direct (`/songs/demo`);
2. fragmentele alese după reguli, din secțiunile marcate. E „AI simulat”, rezerva de care avem oricum nevoie;
3. planul POV și randarea lui, cu versuri pe rând și cu eticheta AI vizibilă; rutele `songs`, `lot`, `generate`;
4. alegerea fragmentelor cu Claude (schema din [06](06-ai.md));
5. formatele Tranziție și Mesaj; potrivirea la 7–15 s pentru ambele fragmente;
6. versurile Lumină pe cuvânt, accentul, metadatele.

**M:**

- accesul la demo și alegerea rolului; lista pieselor; ecranul lotului (carduri, stări, schelet); playerul vertical pe tot ecranul; polling; timpii lotului;
- trecerea de la fixture-uri la rutele reale, pe măsură ce apar; M îi spune lui W ce diferă față de fixture-uri;
- în fundal: un build de release al aplicației parțiale, pe fiecare telefon cu build. Verifică semnarea și pornirea fără Metro, ca problemele de release să nu apară abia seara. Pe Android, el dovedește și că un APK se instalează.

- ✅ **Control 15:30:** un clip POV făcut din LRC apare prin `lot` și se redă în aplicație.
  - Dacă nu, W rămâne pe varianta simplă: fragmente după reguli și versuri pe rând. Alegerea cu Claude și versurile pe cuvânt se amână.
- ✅ **Control 16:30:** lotul se vede și se redă în aplicație.
- ✂️ **La 16:30 W începe corectura, orice ar fi.** Ce n-a intrat rămâne tăiat sau trece în tura de noapte: al doilea fragment, un format, alegerea cu Claude, versurile pe cuvânt. Aplicația spune cinstit ce a rulat („Ales de AI simulat”).

### 16:30–18:30 · Corectura și aprobarea

| W | M |
|---|---|
| Corectura: cererea → operații → validare → versiune nouă; `changes` (schimbat / păstrat / respins); cipurile de sugestii; cererile repetate (`request_id`); aprobarea → tokenul versiunii; rutele `correct` și `approve`; corecturile și clipurile fanilor pe coada `priority` | Ecranul clipului: playerul, pastilele de versiuni, „De ce acest fragment”, „Ce am înțeles”, „Compoziția”, câmpul de corectură cu cipuri, „Aprobă”; ecranul kitului, cu QR-ul și „Deschide kitul pe acest telefon” |

- ✅ **Control 18:30:** în aplicație, „Înlocuiește X din primul cadru cu Y. Păstrează restul.” → v2 randată → aprobată → QR pe ecran.
- ✂️ Dacă la 18:30 corectura cu AI nu e stabilă, demo-ul merge pe „AI simulat”, afișat ca atare. Versiunile și „Ce am înțeles” rămân reale.

### 18:30–20:30 · Kitul fanului: prima traversare

| W | M |
|---|---|
| Kitul pe server: `open` (cu cheia de fan; întoarce fragmentul audio și copia versurilor), `fan-clips`, starea, accesul privat la clip, acordul. RenderFanClip refolosește normalizarea de la proba de la 13:30. Pagina scurtă `/k/{token}` din browser | Modul fan: „Scanează un kit”, invitația, captura (ecranul de probă, refolosit), trimiterea, „Clipul tău e gata”, salvarea în galerie |

- ✅ **Control 20:30 · prima traversare**, pe două telefoane, pe date mobile: lot → corectură → aprobare → QR → scanare → filmare sau fișier din galerie → MP4 salvat. Poate fi urâtă. Trebuie să fie completă. Dacă un telefon e încă „netestat”, traversarea se face în configurația care merge în acel moment.

### 20:30–21:30 · Reparații și a doua traversare

- Reparăm ce a scos la iveală prima traversare.
- **M:** numărătoarea, rândul curent pe ecran, progresul și reluarea trimiterii, „Distribuie”, bifa de acord.
- **W:** testul de acces (telefonul B nu vede clipul privat al telefonului A), stările finale la eșec.
- ✅ **Control 21:30 · a doua traversare**, după reparații, cu captura hotărâtă la 13:30, pe date mobile.
- ✂️ Dacă o platformă e blocată de tot, în ordine:
  1. rolurile se împart după ce poate fiecare telefon (vezi 13:30);
  2. două telefoane de aceeași platformă, doar dacă al doilea e disponibil și acceptat de organizator;
  3. ultima soluție: un singur telefon, cu ambele roluri. QR-ul rămâne pe ecran, kitul se deschide cu „Deschide kitul pe acest telefon”, iar în pitch spunem că scanarea e înlocuită.
- **La 21:30 notăm două lucruri, separat:**
  - **gata de scenă:** ce telefoane și ce configurație au trecut a doua traversare. Repetițiile, oglindirea și video-ul de rezervă urmează configurația asta;
  - **gata de predare:** dacă instalarea pe Android a fost dovedită (APK-ul de release al aplicației parțiale, de după-amiază, s-a instalat și a pornit). APK-ul complet se face abia după 21:30 și se notează separat când e gata.
- Dacă Android e blocat, APK-ul nu poate fi predat. La fel dacă APK-ul complet nu trece testul de instalare curată până la începutul turei lui W. Atunci invitația din browser, cu încărcarea unui fișier, devine prima sarcină de noapte a lui W: ea e prototipul pe care îl pot rula evaluatorii.

### 21:30–23:00 · Stabilizare, build-urile de demo și repetiția

- Teste pe telefoane:
  - piesa se aude și cu iPhone-ul pe silențios;
  - la captură aplicația cere doar camera; la salvare poate cere dreptul de a adăuga în galerie;
  - textul e în zona sigură;
  - culorile HDR sunt corecte, iar clipul fanului stă drept;
  - salvarea în galerie merge pe telefonul fanului.
- **M:** build-ul de release complet, pe telefoanele de scenă, plus APK-ul complet, dacă Android permite. Îl testăm cu Metro oprit, pe date mobile, după închiderea forțată a aplicației.
- **Împreună:** prima repetiție cu cabluri, în configurația notată „gata de scenă”, cu o singură sursă de sunet.
  - Implicit: iPhone-ul în QuickTime, Android-ul în scrcpy.
  - Pe un singur telefon: o singură fereastră oglindită și butonul „Deschide kitul pe acest telefon”, repetat ca atare.
- **22:45: punct intern de salvare.** Push la tot. Lucrul **nu** se oprește aici.

## Noaptea, 23:00–06:00 · Restul nivelului 1, apoi nivelul 2, pe ture

Lucrăm cu somn pe ture: unul dormește, celălalt lucrează, cu predare la 2:30. **W lucrează prima tură, M a doua**, ca rutele și sprite-urile să existe când ajunge M la ele. Fiecare tură de lucru are 3½ ore: realist intră primul punct și încă unul. Funcțiile noi intră doar peste un drum verde în aplicație. Push după fiecare funcție terminată.

**W, în ordine:**

1. Studioul web: formularul „Piesă nouă” și ecranul „Verifică versurile” (partea web a nivelului 1). Dacă APK-ul complet nu a trecut testul de instalare curată până la începutul turei, întâi invitația din browser, pregătită și verificată pentru evaluatori (vezi 21:30).
2. Protecția înregistrării de scenă: doi utilizatori de hosting și semnul `is_stage` (vezi [03](03-date-si-fluxuri.md)). E scurtă și trebuie să existe înainte de predare.
3. Ce a rămas amânat la 16:30: alegerea cu Claude, versurile pe cuvânt, formatul sau fragmentul lipsă.
4. Opțional: cele 13 verificări tehnice ale exportului. Cipul apare doar dacă toate rulează și trec.
5. Invitația din browser, cu încărcarea unui fișier (nivelul 2). Kitul devine testabil fără aplicație, inclusiv pe iPhone-urile evaluatorilor.
6. Pagina de rezultat; lotul și corectura în studioul web; harta piesei; zidul live.

**M, în ordine:**

1. Reparațiile găsite la repetiție; build-urile de demo refăcute.
2. „Exclude” și „Readu în lot”, doar dacă rutele lor există; comparația v1 / v2.
3. Stilurile de versuri în kit, doar dacă W a livrat manifestul de sprite-uri.

## Duminică, 13 decembrie

### 06:00–09:00 · Îngheț de funcții, build-urile finale și rezerva

- Doar reparații, nicio funcție nouă.
- **Build-urile finale**, din commitul înghețat, pentru telefoanele de scenă și pentru predare. Păstrăm și binarele de aseară care au mers.
- **Predarea pentru evaluatori**, după testul APK-ului complet pe o instalare curată:
  - dacă testul trece: APK-ul semnat ajunge la adresa stabilă, cu suma de control și instrucțiunile. Îl instalăm pe curat, urmând doar instrucțiunile;
  - dacă testul nu trece sau Android e blocat: în locul lui pregătim o adresă de kit pentru evaluatori, pe piesa obișnuită. O testăm într-un browser curat, de la încărcarea fișierului până la descărcarea MP4-ului.
- **07:30 · Trei repetiții complete, cronometrate, cu oglindirea pornită**, în configurația notată „gata de scenă”. Fiecare cuprinde corectura, aprobarea, deschiderea kitului (prin scanare sau prin butonul de pe același telefon), filmarea, trimiterea, randarea și salvarea.
  - Deschidem cu generare live **numai dacă** toate trei, făcute cu generare live, încap în 2:45.
  - Altfel rămâne deschiderea pe lotul generat mai devreme.
  - Notăm, pentru corectură și pentru clipul fanului, **momentul cel mai târziu** la care trecem pe înregistrare și secvența de reluare din video-ul de rezervă. Minutul exact îl verificăm după ce înregistrăm video-ul (vezi [08](08-demo-si-pitch.md)).
- **Video-ul de rezervă:** înregistrăm ecranele telefoanelor de scenă parcurgând tot fluxul, pe piesa proprie.
- **Lotul de scenă se generează ultimul**, după ultima repetiție, după video-ul de rezervă și după testul de instalare pe curat. Toate acestea lasă corecturi și versiuni în lotul pe care lucrează.
  - Stă pe o înregistrare separată a aceleiași piese, făcută doar pentru pitch. Repetițiile, verificarea de la 09:00 și evaluatorii folosesc cealaltă înregistrare.
  - Înregistrarea de scenă e marcată `is_stage`: nu apare în listele evaluatorilor și se poate schimba doar cu utilizatorul echipei.
  - Verificăm cu utilizatorul evaluatorilor că piesa obișnuită se poate edita, iar cea de scenă nu se vede și nu se poate schimba.
  - Verificăm că POV-ul ales se redă, e la v1 și are zero corecturi.
  - După aceea nu mai atingem înregistrarea de scenă până la pitch.
  - **La 10:45 o verificăm din nou.** Dacă s-a schimbat ceva, generăm un lot nou pe ea, verificăm din nou POV-ul și spunem în pitch „generat azi, la eveniment”.
- **Prezentarea de o pagină** (W): Art. 5.5 pomenește și un link de prezentare, deci o facem oricum.
- **Descrierea proiectului** (vezi [09](09-capcane-si-pregatire.md)): bibliotecile și licențele, inclusiv cele din aplicație, materialele, uneltele AI și ce a făcut fiecare. Notăm pe ce platforme am testat.

### 09:00–10:00 · Verificare și predare (ora Bucureștiului)

- Rulăm fluxul cronometrat pe date mobile (rețeaua locației doar cu acordul organizatorului), pe înregistrarea obișnuită a piesei, nu pe cea de scenă.
- Verificăm accesul cu datele pe care le va primi evaluatorul: studioul web într-un browser curat, video-ul de rezervă și, după caz:
  - dacă APK-ul complet a trecut testul: APK-ul instalat pe curat și drumul din aplicație până la MP4-ul salvat;
  - altfel: adresa de kit pentru evaluatori, din browser, până la MP4-ul descărcat.
- Dacă repo-ul e privat, acordăm acces de citire juriului și organizatorului, la conturile comunicate.
- Descrierea spune exact ce pot rula evaluatorii.
- **09:45 — ținta echipei:** completăm câmpurile cerute de organizator și trimitem linkurile către prototip (studioul web, plus APK-ul sau adresa de kit pentru evaluatori), repository, video și prezentare. Verificăm fiecare link. Transmitem în privat datele de acces ale evaluatorilor.
- **10:00 — termenul oficial de predare.** Până la această oră linkurile trebuie să fie deja trimise și accesibile. Proiectele predate după termen nu intră în jurizare (art. 5.5).

### 10:00–11:00 · Finalizarea selecției și anunțarea echipelor

### De la 11:00 · Demo live, până la ultima prezentare

- Regulamentul dă **maximum 4 minute** de prezentare și cel mult **3 minute de întrebări**. Împărțirea în 1 minut de context și 3 minute de demo e a noastră (vezi [08](08-demo-si-pitch.md)).
- Înainte să urcăm: telefoanele de scenă au build-ul de demo, sunt pe date mobile, încărcate, cu accesul introdus. Aplicația artistului e deschisă pe înregistrarea de scenă.

---

## Ce tăiem, în ordine, dacă rămânem în urmă

1. Zidul live, harta piesei, lotul și corectura în studioul web.
2. Stilurile de versuri în kit (rămâne doar Lumină).
3. Pagina de rezultat (cifrele rămân în antetul lotului din aplicație).
4. Invitația din browser. **Nu se taie dacă APK-ul complet nu trece testul de instalare:** atunci ea e prototipul de predare.
5. Transcrierea (rămâne LRC-ul).
6. Cipul „Export 13/13” (nu-l afișăm dacă verificările nu rulează toate).
7. Versurile pe cuvânt (rămân pe rând).
8. Alegerea fragmentelor cu Claude (rămâne „AI simulat”, afișat ca atare; corectura folosește modul validat la 18:30).
9. Formularul „Piesă nouă” și verificarea versurilor pe web. Rămâne piesa demo încărcată direct și o spunem în pitch.
10. Al doilea fragment (rămân 3 clipuri).
11. Camera din aplicație, pe telefonul care nu trece proba (rămâne selectorul de sistem; decizia se ia oricum la 13:30).
12. Al doilea telefon (ultima soluție: ambele roluri pe unul singur).

**Ce nu tăiem niciodată:** corectura în cuvinte cu „Ce am înțeles”, aprobarea, QR-ul și MP4-ul fanului salvat pe telefon. Ăsta e produsul.
