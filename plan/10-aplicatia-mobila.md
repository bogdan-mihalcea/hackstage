# 10 · Aplicația mobilă

Aplicația Seed pentru telefon se construiește în paralel cu partea web, de la 10:00. **Demo-ul se face în aplicație, implicit pe două telefoane:** unul al artistului, unul al fanului.

- **W** (web și server): Laravel, coada, FFmpeg, AI-ul, API-ul JSON, studioul web.
- **M** (mobil): aplicația React Native, fixture-urile, clientul API, build-urile, telefoanele.

Fișierul pornește de la planul existent, de la regulament și de la consultările cu Astra din 11 decembrie. Unde scrie „verificat în documentație”, Astra a verificat documentația publică în acea zi.
**Nimic de aici nu e măsurat încă pe telefoanele noastre.** De aceea probele telefoanelor sunt prima muncă a lui M (vezi „Probele de la 13:30”).

## Cine deține ce la nivelul 1

Regula: **fiecare ecran are un singur proprietar** până când drumul demo-ului e verde pe telefon. Niciun ecran nu se construiește de două ori înainte.

| Ecran sau flux | Unde | Cine |
|---|---|---|
| Motorul video, coada, AI-ul, API-ul JSON | server | W |
| Piesa demo, încărcată direct din materialele autorizate | server | W |
| Accesul la demo și alegerea rolului | aplicație | M |
| Lotul de 6 clipuri, playerul, timpii lotului, „Generează alt lot” | aplicație | M |
| Corectura în cuvinte, „Ce am înțeles”, versiunile, aprobarea | aplicație | M |
| Kitul de fan: QR-ul | aplicație | M |
| Fanul: scanare, invitație, filmare, trimitere, clipul gata, salvare | aplicație | M |
| Formularul „Piesă nouă” și „Verifică versurile” | studioul web (merge și în browserul telefonului) | W, imediat după ce drumul de pe telefon e verde |

**Ce nu există la nivelul 1:** lotul și corectura în studioul web, kitul în browser, pagina de rezultat. Vin la nivelul 2 (vezi [01-ce-construim.md](01-ce-construim.md)). Excepție: kitul în browser devine obligatoriu la predare dacă APK-ul complet nu trece testul de instalare.

**W e drumul critic, iar serverul rămâne întreg la W.** M îl ajută fără să scrie cod de server:

- construiește pe fixture-uri până apare ruta reală;
- verifică răspunsurile reale față de fixture-uri și îi spune lui W ce diferă;
- testează exportul fanului cu filmări reale, de pe fiecare telefon care are build.

## Stack

| Ce | Alegere | De reținut |
|---|---|---|
| Baza | Expo + React Native + TypeScript | SDK-ul stabil curent. Pe 11 decembrie documentația Expo indica SDK 58, care cere Node 22.13 sau mai nou (verificat în documentație); confirmăm la 10:00. |
| Proiectul | dosarul `mobile/`, în același repository | Creat la 10:00, din șablonul public `create-expo-app` (Art. 5.2). |
| Build-ul | build local de dezvoltare, pe ambele telefoane | Expo Go are și cameră, dar configurarea de permisiuni a Seed (fără microfon) se dovedește doar pe build-ul nostru. |
| Navigarea | Expo Router | Ecrane puține. |
| Camera și scanarea QR | `expo-camera` | Filmare fără sunet și scanare. Fără VisionCamera la nivelul 1. |
| Rezerva de filmare | selectorul video al sistemului (`expo-image-picker`) | Camera sistemului sau un fișier din galerie. |
| Piesa în timpul filmării | `expo-audio` | Redare și cu telefonul pe silențios. |
| Redarea clipurilor | `expo-video` | Trimite antetul de acces. Rezerva: descărcare în cache. |
| Fișiere | `expo-file-system` | Trimiterea filmării (multipart) și descărcarea MP4-ului. |
| Galeria și distribuirea | `expo-media-library`, `expo-sharing` | Salvare cu drept doar de adăugare; foaia nativă de distribuire. |
| Date păstrate pe telefon | `expo-secure-store` | Accesul la demo și cheile de fan. |
| QR-ul afișat | o bibliotecă QR desenată pe SVG | Rezerva: serverul trimite QR-ul ca imagine. |
| Stilurile | StyleSheet și un fișier de culori | Fără NativeWind: un pas de build mai puțin. |
| Fontul | Bricolage Grotesque, cu licența OFL lângă el | Se încarcă înainte de primul ecran. |

- **Toate modulele native intră în primul build**, inclusiv selectorul de sistem. Un modul nativ adăugat mai târziu cere un build nou.
- Numele exacte ale opțiunilor se iau din documentația SDK-ului curent, la eveniment.

**Aplicația nu conține chei.** Cheia Claude rămâne pe server, iar aplicația nu vorbește niciodată cu furnizorul AI. Adresa serverului e în build; parola de acces la demo se tastează pe telefon.

## Contractul și fixture-urile

Contractul dintre W și M e în [03-date-si-fluxuri.md](03-date-si-fluxuri.md), la „API-ul pentru aplicație”. Îl înghețăm împreună până la 10:45.

M scrie la eveniment, din contract, cinci fixture-uri. Le începe la 10:00 și le poate termina după 10:45:

1. un lot randat pe jumătate (unele clipuri gata, altele în coadă);
2. o variantă cu versiunea v2 corectată;
3. o corectură respinsă, cu explicația;
4. un kit aprobat, deschis de fan;
5. un clip de fan privat, întâi în lucru, apoi gata.

- Build-ul de dezvoltare are un comutator „date de probă / server”. Așa ecranele se construiesc înainte ca rutele să existe.
- La fiecare punct de control, un fixture iese și intră ruta reală.
- W folosește aceleași fixture-uri ca model pentru răspunsuri.
- Tipurile TypeScript ale răspunsurilor stau într-un singur fișier din `mobile/`. Fără pachet comun cu web-ul la nivelul 1.

## Accesul și rolurile

- **Prima pornire:** „Cod de acces la demo”, adică utilizatorul și parola de hosting (HTTP Basic), primite în privat. Se păstrează în secure store și pleacă drept antet la fiecare cerere, inclusiv la video și la imagini.
- **Parola și cheia de fan pleacă numai spre serverul configurat în build.** Din QR aplicația ia tokenul doar dacă adresa e a acelui server; orice alt cod e refuzat.
- **Un 401 de la hosting** poate veni ca HTML. Aplicația îl arată ca „Cod de acces greșit”.
- **Rolul:** „Sunt artist” sau „Am un kit”. La demo, modul artist e protejat doar de accesul la demo. Conturile de artist sunt pentru produs.
- **Doi utilizatori de acces:** al echipei și al evaluatorilor. Cu al evaluatorilor, înregistrarea de scenă a piesei nu apare în listă și nu se poate schimba (vezi [03-date-si-fluxuri.md](03-date-si-fluxuri.md)). Telefoanele de scenă folosesc utilizatorul echipei.
- **Cheia de fan:** aplicația o face singură, la întâmplare, înainte de prima cerere către un kit, și o păstrează pe telefon. O trimite în antetul `X-Fan-Key`. Cu ea fanul își vede clipul privat; ține locul sesiunii din browser.
- **Cum a intrat fanul în kit:** aplicația spune serverului dacă a scanat QR-ul, a apăsat „Deschide kitul pe acest telefon” sau a venit dintr-un link. Doar intrările prin QR se numără ca scanări.
- **Permisiuni:** doar camera, plus dreptul de a adăuga în galerie. Fără microfon, fără locație, fără SDK-uri de analiză, fără identificatori de dispozitiv.
- Parola nu apare în build, în repository, în QR sau pe proiector.

## Filmarea fanului

Ecranele sunt descrise în [02-ecrane.md](02-ecrane.md), la kitul fanului. Aici e mecanica.

1. **Pregătirea.** La deschiderea kitului, aplicația descarcă în cache fragmentul aprobat (fără liniște în față) și copia versurilor.
2. **Numărătoarea 3, 2, 1.** Într-o aplicație nativă piesa poate porni fără atingere, deci nu mai e nevoie de cele 3 s de liniște din varianta de browser.
3. **Pornirea.** La zero pornesc împreună filmarea fără sunet și piesa. Aplicația notează poziția piesei în clipa pornirii (`audio_offset_ms`).
4. **Filmarea.** Vertical, 720p, minimum 3 s. Maximul e cel mai mic dintre 8 s și durata fragmentului; la el filmarea se oprește singură. Rândul curent al versurilor apare pe ecran, condus de poziția playerului. Fanul se poate opri cu o atingere.
5. **Trimiterea.** Fișierul pleacă multipart, cu progres și cu `request_id`. Dacă rețeaua cade, aceeași cerere se repetă, cu aceeași cheie și același fișier, fără să apară două clipuri.
6. **Așteptarea.** Aplicația întreabă starea la 2 s, doar cât e în prim-plan. Cererea trimisă rămâne salvată pe telefon. La revenirea din fundal, sau după ce aplicația a fost închisă, o retrimite cu aceeași cheie și primește rezultatul sau starea „în lucru”. La fel face și la corectură, unde răspunsul „în lucru” poate veni fără ID de versiune.
   - O stare `eroare` oprește așteptarea și arată mesajul, cu „Încearcă din nou”.
   - „Încearcă din nou” trimite fișierul păstrat pe telefon, cu o cheie nouă. Fanul nu filmează din nou.
   - Aplicația păstrează filmarea până când clipul e `gata`.
7. **Clipul gata.** Se redă MP4-ul randat de server. „Salvează în galerie” descarcă o dată fișierul și îl adaugă în galerie. „Distribuie” deschide foaia nativă pe același fișier local.

**De ce fără sunet:** în clip intră piesa curată, din studio, deci microfonul nu ne trebuie. Filmarea fără sunet e documentată (verificat în documentație). Că piesa se aude neîntrerupt și că nu apare cererea pentru microfon rămâne de dovedit pe fiecare telefon.

**Sincronizarea:** fanul filmează un obiect, nu cântă pe buze. Un decalaj de câteva zecimi de secundă nu se vede. Aplicația trimite totuși `audio_offset_ms`; serverul îl folosește doar dacă proba arată un decalaj vizibil.

**Mărimea:** 720p și 5 s înseamnă câțiva MB, potrivit pentru date mobile. Trecem la 1080p doar dacă proba arată că trimiterea rămâne rapidă.

**Rezerva, pe telefonul care nu trece proba de captură:** selectorul de sistem. Fanul ascultă fragmentul, apoi filmează cu camera telefonului sau alege un fișier din galerie. Un fișier sub 3 s e respins; unul mai lung decât limita e tăiat de server la primele secunde. Exportul rămâne același.

## Probele de la 13:30

Sunt prima muncă a lui M după build-uri, pe un ecran de probă, înainte de orice ecran frumos. Sunt **trei probe separate**, ca un eșec de upload sau de galerie să nu ne facă să renunțăm la o cameră care merge.

**1. Captura locală** (hotărăște camera, pe fiecare telefon în parte):

- filmează 5 s un obiect în timp ce piesa se aude;
- piesa se aude și cu iPhone-ul pe silențios;
- pe o instalare curată, la captură aplicația cere doar camera, nu și microfonul;
- fișierul filmat nu are pistă de sunet.

**2. Drumul prin server** (se repară, nu schimbă decizia despre cameră):

- trimiterea merge pe date mobile;
- MP4-ul întors se redă drept, nu culcat, cu piesa din studio.

**3. Galeria** (se repară, nu schimbă decizia despre cameră):

- clipul se salvează în galerie, cu dreptul doar de adăugare.

**Plus proba rezervei:** selectorul de sistem, cu un fișier real filmat cu camera telefonului, trecut prin același drum. Rezerva nu se declară funcțională înainte de proba asta.

**Decizia, pentru fiecare telefon:** dacă proba 1 trece, telefonul păstrează camera din aplicație. Dacă nu trece până la 13:30, telefonul acela folosește selectorul de sistem și nu mai pierdem timp cu camera lui.

**Rolurile, tot la 13:30:** telefonul fanului e cel care filmează cel mai bine. Telefonul artistului are nevoie doar de redare, corectură, aprobare și QR.

**Un telefon fără build la 13:30 e „netestat”, nu „picat”.** Împărțirea rolurilor e atunci provizorie și pornește de la telefonul care merge. Telefonul netestat își face toate probele când îi pornește build-ul, iar rolurile se hotărăsc din nou după ele.

**Ce urmează configurația care a trecut cu adevărat:** rolurile de pe scenă, oglindirea, repetițiile și video-ul de rezervă. Notăm pe ce platforme am testat și o spunem în descriere.

## Versurile pe ecran

- **Nivelul 1:** în timpul filmării apare doar rândul curent, centrat, cu fontul Bricolage. E orientativ. Previzualizarea exactă e **MP4-ul randat de server**: artistul aprobă exact ce se exportă, iar fanul vede exact ce salvează.
- **Nivelul 2:** stilurile din kit folosesc chiar sprite-urile PNG desenate de server, plus un manifest cu timpii relativi la clip și pozițiile în cadrul de 1080×1920. Aplicația aplică previzualizării același decupaj ca exportul. Așa nu apare un al treilea loc în care se calculează geometria.
- Cifrele de așezare pentru nivelul 1 (centrul pe înălțime, lățimea maximă, mărimea literei) vin de la server, în răspunsul kitului.
- De testat pe fiecare telefon de scenă: un rând lung în română, cu diacritice.

## Redarea clipurilor

- Playerul trimite antetul de acces. La 12:30 verificăm redarea și derularea (răspuns `206`) pe fiecare telefon cu build, iar pe cel netestat imediat ce îi pornește build-ul.
- **Rezerva:** aplicația descarcă fișierul cu cererea autentificată în cache și îl redă local. Clipurile au câțiva MB.
- O adresă semnată de Laravel nu trece singură de parola de hosting. Când o adresă semnată expiră, aplicația recitește starea și primește alta.
- Lotul are 6 clipuri verticale: pe telefon se văd în formatul în care vor fi publicate. Atingerea unui card deschide clipul pe tot ecranul.
- **Polling:** la 2 s, cât vreo versiune e în coadă sau în randare, chiar dacă piesa e deja `gata`. Se oprește în fundal și reia la revenirea în prim-plan.

## Build-uri și telefoane

- **Build-uri locale**, nu în cloud. Coada gratuită EAS are prioritate mică (verificat în documentație), deci EAS rămâne doar o unealtă de ajutor.
- **Primul build nativ durează.** Pornește la 10:00, pe ambele platforme, în fundal. Rezervăm prima oră pentru semnare și descărcări; e o rezervă de plan, nu o durată măsurată.
- **Dacă o platformă nu e pe telefon la 12:00,** M continuă pe cealaltă și o reia după 13:30.
- **Camera se testează doar pe telefoane.** Simulatorul iOS nu are cameră.
- Ecranele fără cameră se pot construi pe simulator sau pe fixture-uri.

**Legătura telefonului cu Metro, în timpul construcției:**

- Android: prin cablu, cu `adb reverse`.
- iPhone: laptopul intră pe hotspotul telefonului, sau folosim tunelul Expo. Instalarea se face prin cablu, din Xcode.
- Telefoanele intră în rețeaua locației doar cu acordul organizatorului (Art. 5.8). Îl cerem la check-in; dacă îl primim, e varianta cea mai simplă.
- API-ul merge mereu prin linkul public HTTPS, deci aplicația funcționează pe date mobile indiferent de Metro.

## Build-ul pentru demo

Demo-ul **nu** rulează pe build-ul de dezvoltare: fără Metro, acela nu pornește.

- **Sâmbătă după-amiază, după probe:** un build de release al aplicației parțiale, pe fiecare telefon cu build, făcut în fundal. Verifică semnarea și pornirea fără Metro, ca problemele de release să nu apară abia seara. Pe Android, el dovedește și că un APK se instalează.
- **Sâmbătă, după controlul de la 21:30:** build-ul de release complet, pentru telefoanele de scenă și pentru predare. Pe Android, APK semnat cu cheia echipei. Pe iPhone, configurația Release, instalată din Xcode.
- **Testul:** închidem forțat aplicația, oprim Metro, pornim pe date mobile și parcurgem tot drumul.
- **Duminică, 06:00–07:00:** refacem build-urile din commitul înghețat. Păstrăm și ultimele binare care au mers.
- Profilul gratuit Apple expiră după 7 zile (verificat în documentație). Pentru eveniment ajunge.

## Predarea aplicației (Art. 5.5 și 8.4)

Regulamentul nu impune forma prototipului și nu cere instalarea lui pe telefoanele juriului. Cere ca prototipul și repository-ul să rămână accesibile organizatorului pe perioada opțiunii, adică 12 luni.

- **„Gata de scenă” și „gata de predare” sunt două lucruri.** Le notăm separat sâmbătă la 21:30. Demo-ul poate merge pe un iPhone chiar dacă APK-ul nu există, dar atunci predarea are nevoie de altceva.
- **Android e calea durabilă.** Predăm un APK semnat cu cheia de release a echipei, la o adresă HTTPS stabilă, cu instrucțiuni de instalare și suma de control SHA-256. Poate sta pe server, în spatele parolei, sau ca fișier atașat unui release al repository-ului. Nu intră în Git.
- **Dacă Android rămâne blocat sau APK-ul complet nu trece testul de instalare,** prototipul pe care îl pot rula evaluatorii devine invitația din browser, cu încărcarea unui fișier. Ea urcă pe primul loc în tura de noapte a lui W și nu se mai poate tăia. Predăm o adresă de kit pentru evaluatori, pe piesa obișnuită, testată într-un browser curat de la încărcarea fișierului până la descărcarea MP4-ului. Descrierea spune exact ce se poate rula.
- **Cheia de semnare** se generează la eveniment, se păstrează în privat, în două locuri, și nu intră în repository.
- **Parola de acces** se tastează în aplicație și se transmite în privat, ca la web.
- **Testul de predare:** testăm livrabilul ales până la MP4, prin instalare curată sau în browser curat, urmând doar instrucțiunile scrise.
- **iPhone:** nu avem o cale de predare pe 12 luni. Profilul gratuit ține 7 zile, build-urile TestFlight țin cel mult 90 de zile, iar primul build extern trece prin review (verificat în documentație). Predăm codul și pașii de build. Pentru iPhone-urile evaluatorilor ajută invitația din browser, de la nivelul 2. E obligatorie la predare dacă APK-ul complet nu trece testul de instalare.
- Serverul, workerii, materialele autorizate și accesul evaluatorilor rămân în viață tot 12 luni: fără ele, APK-ul nu are cu ce vorbi.
- Video-ul de rezervă arată fluxul din aplicație.
- În descriere declarăm bibliotecile aplicației și licențele lor, inclusiv șablonul Expo (vezi [09-capcane-si-pregatire.md](09-capcane-si-pregatire.md)).

## Nivelurile, pentru aplicație

**Nivelul 1:** accesul, rolul, lotul, corectura, aprobarea, QR-ul, tot fluxul fanului, build-urile de demo.

**Nivelul 2, în ordine:**

1. „Exclude” și „Readu în lot”; comparația v1 / v2 una lângă alta.
2. Stilurile de versuri în kit (Lumină, Pop, Cutie, Clasic, Fără), mutate cu degetul, cu sprite-urile serverului.
3. Contoarele kitului trimise din aplicație (salvări, apăsări pe Distribuie) și butonul „Vezi rezultatul”, care deschide pagina web.

**Nivelul 3, doar în pitch:**

- publicarea în magazinele de aplicații;
- o invitație care se deschide fără instalare. Pe iOS, un App Clip e o variantă de verificat. Pe Android nu promitem asta: Google Play Instant a fost oprit în decembrie 2025 (verificat în documentație);
- conturi de artist și notificare când lotul e gata.

## Ce tăiem în aplicație, în ordine

1. Camera din aplicație, pe telefonul care nu trece proba de captură: rămâne selectorul de sistem (decizia de la 13:30).
2. Rândul de versuri din timpul filmării: versurile rămân în clipul exportat.
3. Tabelul „Compoziția”: rămâne „Ce am înțeles”.
4. Dacă o platformă e blocată de tot, în ordine:
   - rolurile se împart după ce poate fiecare telefon;
   - două telefoane de aceeași platformă, doar dacă al doilea e disponibil și acceptat de organizator;
   - ultima soluție: un singur telefon, cu ambele roluri, prin „Deschide kitul pe acest telefon”. Scanarea reală dispare și o spunem în pitch.

**Ce nu tăiem:** corectura în cuvinte cu „Ce am înțeles”, aprobarea, QR-ul și MP4-ul fanului salvat pe telefon.
