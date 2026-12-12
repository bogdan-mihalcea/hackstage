# 02 · Ecranele

Fiecare ecran are un rol, o listă de elemente și texte propuse. [Schițele fluxului principal](schite.md) arată cum se leagă piesa, aprobarea și invitația pe telefon.
Ordinea e cea a demo-ului. Nivelul (1/2/3) e cel din [01-ce-construim.md](01-ce-construim.md).

**Unde trăiește fiecare ecran la nivelul 1:**

| Ecran | Unde | Cine |
|---|---|---|
| 0. Accesul și rolul | aplicație | M |
| 2. Studioul: piesă nouă · 3. Verifică versurile | studioul web | W |
| 4. Lotul de clipuri · 5. Clipul și corectura · 6. Kitul de fan | aplicație | M |
| 7. Kitul fanului | aplicație | M |
| 1. Prima pagină · 8. Rezultatul · 9. Zidul live | studioul web, nivelul 2 | W |

Niciun ecran nu se construiește de două ori înainte ca drumul de pe telefon să fie verde. Mecanica aplicației e în [10-aplicatia-mobila.md](10-aplicatia-mobila.md).

Reguli comune, pe web și în aplicație:

- **Fundal:** temă de noapte, violet închis.
- **Fonturi:** Bricolage Grotesque pentru titluri și pentru versurile din clip; fontul sistemului în rest.
- **Culori cu sens fix:** lime = artistul și acțiunea principală; violet = tot ce a ales AI-ul („ales de AI”); roz = fanii.
- **Un singur buton plin lime pe ecran.** Restul acțiunilor sunt tonate.
- **Accesibilitate:**
  - ținte de minimum 44 px;
  - contrast verificat;
  - nimic transmis doar prin culoare (insignele au și text);
  - `prefers-reduced-motion` pe web și setarea „Reduce mișcarea” în aplicație;
  - `aria-live` pe cifrele care se schimbă; în aplicație, etichete pentru cititorul de ecran și anunțarea cifrelor care se schimbă.
- **Telefon:** la 390 px lățime nu există scroll orizontal. Studioul web trebuie să meargă și în browserul telefonului.
- **Aplicația:** doar vertical. Textele și culorile sunt aceleași ca pe web.
- **Ce nu scriem nicăieri:** certificări de platformă („TikTok”), postări sau audiență pe care nu le măsurăm.

---

## 0. Aplicația: accesul și rolul (aplicație, nivelul 1)

- **Prima pornire:** „Cod de acces la demo”, cu utilizatorul și parola primite în privat. Se cere o singură dată.
- **Alegerea rolului:**
  - „Sunt artist” (lime, plin): duce la piesele artistului;
  - „Am un kit” (roz, tonat): duce la „Scanează un kit”.
- Sub butoane: „Fără cont · Fiecare clip e marcat «Montaj asistat de AI»”.
- **Piesele:** lista cu titlu, artist și stare („Lot gata”, „Se randează”, „Versurile așteaptă verificarea în studioul web”).

## 1. Prima pagină (web, nivelul 2; la nivelul 1 ajunge un titlu și butonul „Încearcă piesa demo”)

- **Titlul:** „Lansezi o piesă. Primești **clipuri.** **Fanii** fac restul.”
- **Subtitlul:** „Seed găsește cele mai bune 7–15 secunde din piesă și montează clipuri verticale, iar fanii își fac propria versiune dintr-un cod QR. Tu doar aprobi.”
- **Butoane:** „Încearcă piesa demo” (plin) și „Vezi ce iese”. Sub ele: „Fără cont · Fiecare clip e marcat «Montaj asistat de AI»”.
- **În dreapta:** trei telefoane cu clipuri, plus insigna „6 clipuri dintr-o piesă”.
- **Jos:** o bandă de bare de energie. Finalul paginii are sloganul „Seed‑ul nostru, / feed‑ul vostru.”, scris cu cratimă care nu se rupe (U+2011).

## 2. Studioul: piesă nouă (web, nivelul 1)

- **Antetul:** „BACKSTAGE · STUDIOUL ARTISTULUI”, apoi „Din piesă, **clipuri.** Din fani, **distribuție.**”
- **Cei 4 pași, ca pastile colorate:** 1 Tu încarci piesa (lime) → 2 AI-ul alege și montează (violet) → 3 Tu corectezi și aprobi (lime) → 4 Fanii își fac versiunea (roz).
- **Cardul „Piesă demo”:** imaginea, titlul piesei și „Încarcă piesa demo”. Dacă imaginile demo sunt generate cu AI, nota spune asta, iar clipurile poartă eticheta „Conține imagini generate cu AI”. Altfel nota spune „Imagini proprii”.
- **Formularul „Piesă nouă”** (nivelul 1):
  - Titlu și Artist;
  - fișierul audio și fișierul LRC;
  - imaginile (minimum 3), fiecare cu o etichetă scurtă.
- **Nivelul 3:** linkul piesei și sursele automate de imagini.
- **Sub formular:** lista „Piesele tale”, cu stare („Lot gata”). La nivelul 1, o piesă cu lot arată „Continuă în aplicația Seed”.

## 3. Verifică versurile (web, nivelul 1)

- Eticheta „PASUL TĂU”, titlul „Verifică versurile” și explicația, după sursă:
  - **LRC:** „Versuri importate din LRC. Verifică textul și timpii.”
  - **Whisper** (doar dacă transcrierea a rulat efectiv): „Versurile au fost transcrise din piesă. Corectează cuvintele auzite greșit.”
- Plus: „Ascultă un rând, corectează textul și marchează refrenul: de acolo alege AI-ul fragmentele.”
- **Insigne:** „12 rânduri” și „4 în refren”.
- **Lista de rânduri.** Fiecare rând are:
  - butonul ▶ pentru ascultare;
  - timpul;
  - textul editabil;
  - comutatorul Refren/Strofă;
  - butonul de ștergere.
- **„Imaginile”:** grila cu miniaturi și etichete.
- **Jos, fix:** „Urmează: AI-ul alege fragmentele și montează 6 clipuri.” și butonul **„Versurile sunt bune · Continuă”**.
- **După apăsare, la nivelul 1:** pagina arată starea lotului și „Lotul se randează. Continuă în aplicația Seed.” Cardurile lotului apar pe web abia la nivelul 2.

## 4. Piesa: lotul de clipuri (aplicație, nivelul 1; harta e la nivelul 2)

- **Bara de sus:**
  - titlul piesei și artistul;
  - „Lot: N clipuri în M:SS”, cu numărul real de clipuri din lot și timpul măsurat la generare;
  - după aprobare, „Corectat și aprobat în M:SS, după N corecturi”, de la prima cerere de corectură la aprobare;
  - la nivelul 2, butonul „Vezi rezultatul”, care deschide pagina web.
- **Rândul „Sugestii AI”:** „① Vers 0:08–0:16”, „② Refren 0:24–0:38”.
- **Sub el:**
  - insigna „Ales de AI”, sau „Ales de AI simulat” dacă fragmentele au fost alese de rezerva bazată pe reguli. Corectura își spune separat cine a lucrat;
  - „6/6 randate · 0 aprobate”;
  - „Generează alt lot”.

- **Fiecare fragment:** numărul (pătrat violet), „Fragmentul 1”, tipul (VERS/REFREN), intervalul și „De ce: …”.
- **Trei carduri verticale pe fragment, pe un rând:** Scenă POV · Mesaj netrimis · Tranziție pe accent. Fiecare card are:
  - versiunea (v1);
  - posterul clipului; atingerea deschide playerul pe tot ecranul;
  - cipul **„✓ Export 13/13”**, cu explicația la atingere: „13/13 verificări tehnice proprii”. Apare doar dacă toate 13 rulează și trec;
  - butoanele **Aprobă** (tonat) și **Corectează**; **Exclude** vine la nivelul 2.
- **Card aprobat:** contur lime și butonul „Kit de fan și versiuni”.
- **Cât timp se randează:** schelet animat, iar primul clip apare cel mai repede.
- **Piesă fără lot:** „Versurile așteaptă verificarea în studioul web.”

**Nivelul 2, „Harta piesei”** (întâi pe web):

- secțiunile (Strofă/Refren) ca benzi;
- fragmentele AI ca dreptunghiuri violet cu insigna „AI 1”/„AI 2”;
- conturul lime „★ Refrenul detectat · 58%”;
- barele de energie și „Energia piesei · ~120 BPM”;
- caseta „De ce aici”: 3 motive în cifre, de exemplu „energia crește cu 65% față de secundele dinainte”;
- „Versurile”: rândurile cu timpi; fragmentele alese sunt încadrate, iar motivul e scris deasupra.

## 5. Clipul și corectura (aplicație, nivelul 1)

- **Un ecran separat**, cu titlul „Fragmentul 1 · 0:08–0:16”, formatul și săgeata de întoarcere.
- **Pastilele de versiuni:** „v1 · propunerea AI”, „v2 · corectura ta”, „versuri noi”. Punctul de culoare arată autorul.
- **Etichetele spun cine a lucrat cu adevărat**, după ce a notat serverul. Dacă fragmentele sau corectura vin de la rezerva bazată pe reguli, scrie „AI simulat”: „v1 · propunerea AI simulat”, „ales de AI simulat”.
- **Restul ecranului:**
  - playerul, care redă MP4-ul randat de server: ce vezi aici e exact ce se exportă;
  - „Versiunea · v1 · randat în X s”;
  - caseta „De ce acest fragment” („ales de AI”).

- **„Ce am înțeles”:** ce s-a schimbat („✓ Cadrul 1: mașină cu gașca la apus → mulțime la festival”) și „Am păstrat neschimbate 6 elemente” (se poate desfășura).
- **„Compoziția”:** tabelul cadrelor și textelor (Cadrul 1 · … · 3 s · „ales de tine” în lime; restul „ales de AI” în violet).
- **„Corectează v2”:**
  - câmpul cu exemplul „Spune ce vrei să schimbi, ca unui editor. Ex: pune dansul pe plajă la început și mută textul sus”;
  - sugestii-cip venite de la server („Înlocuiește …”, „Mută versurile sus”, „Inversează cadrele 1 și 2”);
  - butonul „Aplică corectura”, care devine „Interpretez corectura…” cât lucrează;
  - nota spune sincer cine lucrează: „Claude traduce cererea în modificări de montaj.” sau „AI simulat: înțelege comenzi simple.”
- **O cerere imposibilă** (de exemplu „schimbă piesa”) primește o explicație, nu o versiune.
- **Jos, fix:** **„Aprobă v2”**. Cipul „✓ Export 13/13” apare lângă el doar dacă toate cele 13 verificări au rulat și au trecut.

## 6. Aprobat: kitul de fan (aplicație, nivelul 1)

- Ecranul „Kitul de fan” conține:
  - „Prompt pentru fani: «Filmează un obiect care îți amintește de piesă.»”;
  - QR-ul mare, pe fundal deschis, ca să se citească ușor de pe alt telefon;
  - „Scanează codul cu aplicația Seed. Nu ai nevoie de cont.” La eveniment scanează colegul, de pe telefonul cu acces la demo;
  - linkul HTTPS și butonul „Copiază linkul”;
  - „Deschide kitul pe acest telefon”, pentru teste și ca rezervă dacă demo-ul rămâne pe un singur telefon.
- **Jos:** „v2 e aprobată”.

## 7. Kitul fanului (aplicație, nivelul 1)

0. **„Scanează un kit”:** camera, cu un chenar pentru cod. După scanare apare invitația.
1. **Invitația:**
   - „CE SĂ FILMEZI” și promptul ca titlu: **„Filmează un obiect care îți amintește de piesă.”**;
   - „Ține telefonul vertical. Între 3 și 8 s: clipul ține cât filmarea ta. Piesa se aude cât filmezi, cu versurile pe ecran; în clip o punem curat, din studio.” Dacă fragmentul e mai scurt de 8 s, limita de sus e durata lui;
   - nota pentru demo: „Filmează numai un obiect, fără persoane în cadru. Filmarea rămâne pe serverul echipei; nu ajunge la AI. Ștergem filmarea și exportul de test de pe server la finalul evenimentului.”;
   - clipul aprobat redat mic, cu nota „Așa sună refrenul și așa apar versurile. **Imaginea va fi filmarea ta.**”;
   - butonul „Filmează cu piesa”.
   - Colegul face demo-ul filmând un obiect, nu publicul.
2. **Camera:**
   - pe tot ecranul, cu ✕ și comutatorul față/spate;
   - sus: „Piesa se aude în timp ce filmezi”;
   - jos: „Dă volumul tare. Piesa pornește după 3, 2, 1.” și butonul roșu de filmare.
3. **Numărătoarea:** 3, 2, 1. Piesa și filmarea pornesc împreună, la zero.
4. **Filmarea:**
   - insigna „● 7 s” și cercul de progres;
   - rândul curent al versurilor pe ecran (orientativ la nivelul 1; exact e clipul exportat);
   - „Atinge ca să te oprești.”
5. **Trimiterea:** „Trimit filmarea…”, cu progres, apoi „Montez clipul…”. Dacă rețeaua cade: „Încearcă din nou”, fără filmare nouă.
6. **„Versurile tale”** (nivelul 2):
   - previzualizarea cu versurile;
   - „Trage de imagine ca să muți versurile.”;
   - stilurile Lumină · Pop · Cutie · Clasic · Fără;
   - mărimile S · M · L;
   - „Refilmează” și **„Montează clipul”**.
7. **„Clipul tău e gata”:**
   - **„MP4 gata.”**;
   - playerul;
   - **„Salvează în galerie”** și „Distribuie”, care deschide foaia nativă. Apăsarea se numără doar ca „apăsare pe Distribuie”, nu ca postare;
   - „Refilmează”;
   - căsuța **„Sunt de acord ca acest clip să apară pe ecranul demo.”**, implicit debifată. Fără @ de rețea socială și fără cont: acordul pentru afișare nu acoperă repostarea sau drepturile asupra piesei.

**Rezerva de la 13:30** (selectorul de sistem, pe telefonul care nu trece proba de captură): pasul 2 devine „Ascultă fragmentul, apoi filmează”, cu butoanele „Deschide camera” și „Alege din galerie”. Pașii 3 și 4 dispar. Invitația spune „Asculți fragmentul, apoi filmezi”, nu „Piesa se aude cât filmezi”. Un fișier sub 3 s e respins, cu mesaj; unul prea lung e tăiat la primele secunde.

**În browser:** la nivelul 1, adresa kitului arată doar „Kitul se deschide în aplicația Seed”. La nivelul 2 apare invitația din browser, cu aceiași pași și cu încărcarea unui fișier (vezi [05-video.md](05-video.md)). E obligatorie la predare dacă APK-ul complet nu trece testul de instalare.

## 8. Rezultatul (web, nivelul 2)

- **Titlul, cu cifre colorate:** „Corectat și aprobat în **X min Y s**, după **N corecturi** în cuvinte. **M clipuri de fan** sunt gata.” Timpul e cel din antetul lotului: de la prima cerere de corectură la aprobare.
- **Rândul de cifre:** „1 din N clipuri aprobate · randare medie X s pe clip · fragmente alese de AI”.
  - Toate cifrele se calculează din date, nu sunt scrise dinainte.
  - „Fragmente alese de AI” devine „fragmente alese de AI simulat” dacă așa a notat serverul pe lot.
  - „P din V versiuni trec cele 13 verificări tehnice proprii” apare doar dacă verificările sunt construite. P sunt versiunile care au trecut toate 13, iar V sunt versiunile verificate. Altfel rândul lipsește.
- **„Seed‑ul nostru, feed‑ul vostru”:** copacul piesa → clipurile aprobate → clipurile fanilor. Afișăm miniatura sau playerul unui clip de fan numai cu acord; altfel apare „Clip privat”.
- **„Drumul prin kit”:** Deschideri de kit → Filmări trimise → Clipuri gata → **Descărcări** (plus **„Apăsări pe Distribuie”**, dacă le măsurăm), cu bare și procente. Pentru fiecare etapă numărăm deschiderile distincte care au atins-o și împărțim la toate deschiderile. Afișăm descărcările și distribuirile numai când le măsurăm. Alături, separat: „din care N scanări”, adică deschideri prin QR. Sub titlu: „Cifre măsurate de kit, nu estimări.” Nu afișăm postări sau audiență.
- **Sus:** „Deschide zidul live” și „Înapoi la lot”.

## 9. Zidul live, pentru ecranul demo (web, nivelul 2)

- **Mesajul:** „Versiunile fanilor · afișate cu acord.” QR-ul rămâne în kitul versiunii aprobate, pentru telefonul colegului.
- **Contorul:** „1 piesă → **N** clipuri de la fani”.
- **Grila clipurilor:** un clip apare **doar după** ce fanul a bifat „Sunt de acord ca acest clip să apară pe ecranul demo.” Celelalte apar ca „Clip păstrat privat”, fără imagine.
- Se reîmprospătează la 2 s și are buton „Ecran complet”.

## 10. Casa de discuri (nivelul 3)

- **Titlul:** „Ce crește din fiecare piesă”.
- **Cifrele:**
  - artiști;
  - clipuri aprobate;
  - clipuri de la fani;
  - deschideri de kit;
  - conversia deschidere → clip;
  - timpul mediu până la primul clip aprobat.
- **Tabel pe fiecare artist:**
  - piesa;
  - refrenul detectat (cu nota);
  - aprobate;
  - fani;
  - deschideri de kit;
  - conversie;
  - linkuri „Lotul” și „Rezultat”.

## 11. Porțiunea aleasă liber (nivelul 3)

- **Pe hartă:**
  - banda de cadre din videoclipul oficial (în produs, doar din fișierul furnizat de casa de discuri);
  - porțiunea trasă cu mouse-ul, cu mânere la capete și eticheta „Porțiunea ta · 0:09–0:18”;
  - comutatorul „Lipește de bătăi”.

- **Previzualizarea:** videoclipul, cu versurile Lumină peste el.
- **Intervalul și detaliile:** intervalul mare, „8 secunde · refren · 3 versuri” și reglajul fin ±0,5 s pe fiecare capăt.
- **Durata:** 15 s · 30 s · 60 s · Liberă.
- **Lista versurilor** din porțiune.
- **„Ce facem din ea”:** „Clipul original” și/sau „Montajele Seed”.
- **Butonul:** „Fă clipuri din porțiunea aleasă”.
