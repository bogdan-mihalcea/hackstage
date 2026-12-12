# 09 · Pregătirea, predarea și capcanele

## Până pe 11 decembrie

**O singură piesă, pentru demo, predare și video-ul de rezervă:**
- [ ] Alegem piesa și notăm titlul, sursa și titularii pentru compoziție, text, înregistrare, interpretare, eventualele sample-uri și imagini. Preferăm materiale integral proprii; păstrăm permisiunile pentru orice contribuție a altcuiva.
- [ ] Pentru materiale licențiate, verificăm montajul, sincronizarea, exportul, accesul la demo după eveniment și dreptul organizatorului și al partenerilor de a transmite și publica înregistrarea pitch-ului și a demo-ului în condițiile art. 8.1 și 11.7. Dacă permisiunea nu acoperă aceste utilizări, înlocuim materialul înainte de prima randare.
- [ ] Folosim un LRC autorizat, cu timpi pe rând și, dacă există, pe cuvânt. Îl declarăm ca set de date al demo-ului; dacă trebuie produs special pentru concurs, îl sincronizăm în intervalul de construcție. Verificăm dreptul de afișare a versurilor în MP4.
- [ ] 7–10 imagini proprii sau fictive, 5–10 s fiecare, cu etichete scurte în română. Fără oameni recognoscibili fără acordul lor. Dacă sunt generate cu AI, clipurile poartă „Conține imagini generate cu AI”.
- [ ] Aceeași regulă ca la LRC, pentru imagini și filmări: folosim materiale autorizate care existau deja. Ce trebuie făcut special pentru Seed se face după 10:00 (Art. 5.2). Dacă avem dubii, întrebăm organizatorul.
- [ ] Luăm fontul Bricolage Grotesque împreună cu fișierul de licență OFL și notificarea de copyright din distribuție. Le includem lângă font în repo.

**Conturi și unelte (nu cod):**
- [ ] **Hosting cu HTTPS și link stabil**, care poate rămâne accesibil 12 luni. Aplicația vorbește cu serverul doar prin HTTPS, iar camera din browser îl cere și ea.
- [ ] Cheia Claude API, cu buget mic setat, pe contul echipei.
- [ ] Pe laptopuri: PHP 8.4+, Composer, Node 22.13 sau mai nou (cerut de Expo SDK 58), MySQL, FFmpeg 6.1+ și `ffprobe`, Python 3.11 + `uv`.
- [ ] Doar pentru nivelul 2: modelul Whisper large-v3-turbo, descărcat dinainte.
- [ ] Telefoanele de test: un iPhone și un Android, declarate la confirmarea echipei, încărcate, cu căști și cu date mobile.
- [x] **Dosarul de lucru:** repository-ul privat e creat, doar cu planul în `plan/`. Dosarele `web/` și `app/` se creează de la 10:00.

**În seara de 11 decembrie, pentru aplicația mobilă (unelte și conturi, nu cod):**
- [ ] Xcode cu platforma iOS, uneltele din linia de comandă și CocoaPods. Apple ID-ul e adăugat în Xcode; echipa personală gratuită ajunge pentru telefonul nostru.
- [ ] iPhone-ul: Developer Mode pornit, laptopul marcat „de încredere”, cablu de date.
- [ ] Android Studio cu SDK-ul și JDK-ul cerute de versiunea curentă de React Native. Pe telefon, depanarea prin USB e pornită și `adb devices` îl vede.
- [ ] Verificăm lanțul de unelte pe un exemplu neatins al furnizorului (șablonul public Expo), pe ambele telefoane. Îl ștergem după și **nu** îl folosim la eveniment.
- [ ] **Nimic specific Seed înainte de 10:00:** nici proiect, nici fixture-uri, nici configurări (Art. 5.2). Dacă avem dubii despre ce e permis, întrebăm organizatorul.
- [ ] Oglindirea pe laptop, prin cablu: QuickTime pentru iPhone, `scrcpy` pentru Android. Adaptorul HDMI al laptopului e în geantă.
- [ ] Laptopul se poate lega la hotspotul unui telefon: e legătura cu Metro care nu trece prin rețeaua locației.
- [ ] Opțional: cont Expo și EAS CLI. Nu stau pe drumul critic.

## Decizii de luat înainte

1. **Unde rulează serverul?** Pentru predare ne trebuie un link stabil, deci un **VPS Linux cu HTTPS**. Pe el nu există Apple Vision sau MLX, dar nivelul 1 nu are nevoie de ele (Whisper merge cu faster-whisper, la nivelul 2). Mac-ul cu tunel poate ajuta doar la construcție.
2. **Ce piesă?** Una singură, cu drepturi clare (vezi mai sus).
3. **Cine e „artistul” și cine e „fanul”** în demo. Care telefon e al fiecăruia rămâne o presupunere până sâmbătă la 13:30, când hotărăsc probele.
4. **Lucrul peste noapte:** locația e deschisă non-stop. Dacă vrem să lucrăm acasă, întrebăm organizatorul.
5. **Cine e W și cine e M.** Hotărât: un coleg pe web și server, celălalt pe aplicația mobilă (vezi [10-aplicatia-mobila.md](10-aplicatia-mobila.md)).
6. **Serverul rămâne întreg la W.** Dacă W rămâne în urmă, tăiem din scop la orele din [07](07-program-pe-ore.md) (15:30 și 16:30), nu mutăm cod de server la M. M ajută cu teste pe filmări reale și cu verificarea răspunsurilor.
7. **Cum ajunge telefonul la Metro:** cablu pe Android, hotspot sau tunel pe iPhone, ori rețeaua locației, dacă primim acordul.
8. **Avem un al treilea telefon?** Doar dacă e disponibil și acceptat de organizator. E rezerva pentru cazul în care o platformă rămâne blocată.

## Predarea (Art. 5.2–5.5, 5.7, 8.4, 9.1–9.4)

**Ce rămâne accesibil:**
- Repository-ul, prototipul și materialele predate rămân accesibile organizatorului cel puțin **12 luni**, pe perioada opțiunii.
- Link stabil; tunelul de pe laptop nu e un link de predare.
- Dacă repository-ul e privat: acces de citire pentru **juriu și organizator**, la conturile comunicate, până la predare. Verificăm accesul dintr-un cont care nu e al nostru.
- Păstrăm în privat accesul evaluatorilor la toate funcțiile prototipului, inclusiv kitul de fan. Nu afișăm parola pe proiector și nu o punem în repo.

**Aplicația mobilă, la predare** (detalii în [10-aplicatia-mobila.md](10-aplicatia-mobila.md)):
- Regulamentul nu impune forma prototipului și nu cere instalarea lui pe telefoanele juriului.
- Predăm un **APK de Android semnat**, la o adresă HTTPS stabilă, cu instrucțiuni de instalare și suma de control. Îl testăm pe o instalare curată, urmând doar instrucțiunile.
- Dacă Android rămâne blocat, predăm în locul lui o adresă de kit din browser, testată de la încărcarea fișierului până la descărcarea MP4-ului.
- Hostingul are doi utilizatori: al echipei și al evaluatorilor. Evaluatorii nu văd și nu pot schimba înregistrarea de scenă a piesei.
- Pentru iPhone predăm codul și pașii de build. Nu avem o cale de instalare care să țină 12 luni.
- Parola de acces se tastează în aplicație și se transmite în privat, ca la web.
- Serverul rămâne în viață 12 luni: fără el, APK-ul nu are cu ce vorbi.

**Ce nu punem în pachetul persistent:**
- Cheia de semnare a aplicației. O păstrăm în privat, în două locuri.
- Materiale sau accese confidențiale primite de la organizator sau parteneri.
- MP4-uri, postere, capturi și înregistrări care includ materiale rezervate evenimentului.
- Dacă le folosim în sală, le ținem separat de repo și de demo-ul predat.
- La final, ștergem de pe server și de pe dispozitive datele, materialele și accesele furnizate, dacă organizatorul nu indică altfel. Nu reutilizăm ulterior conținutul derivat.
- La finalul evenimentului ștergem de pe server uploadurile fanului și exporturile temporare, inclusiv posterele lor. Păstrăm separat înregistrarea demo predată, realizată de echipă cu materialele autorizate.

**Ce declarăm în descriere:**
- bibliotecile și componentele publice / open-source, cu licențele lor, de pe server, din studioul web și din aplicație, inclusiv șablonul Expo din care pornește proiectul mobil;
- materialele și seturile de date (piesa, versurile, imaginile, cu sursa);
- modelele și uneltele AI, cu ce a generat sau a asistat fiecare;
- dacă împărțirea rămâne cea planificată: Opus — coordonare; Fable și Astra — consultare; DeepSeek și Sol — generarea codului. **Actualizăm după ce s-a întâmplat efectiv.**
- Folosim conturile echipei; doar cei doi membri contribuie direct ca persoane.

**Ce spunem despre drepturi:**
- Seed rămâne proprietatea echipei și poate fi comercializat, cu respectarea drepturilor asupra materialelor terților.
- Organizatorul are, indiferent de clasament, o opțiune de **12 luni** pentru o licență **neexclusivă, exclusiv pentru uz intern**, asupra proiectului, inclusiv cod, prompturi și infrastructură.
- Prețul e **1.000 € brut pe proiect**, datorat dacă se exercită opțiunea. Cele 12 luni sunt perioada în care se poate exercita opțiunea, nu durata licenței.

## Capcanele cunoscute

**Video și FFmpeg**
- FFmpeg poate să nu aibă libass. Textele se desenează ca PNG (GD), la scară dublă, apoi se micșorează.
- Filtrele cu virgule în expresie (de exemplu `aevalsrc`) cer expresia între apostrofuri.
- Pentru redare pe iOS, serverul de fișiere trebuie să răspundă la `Range`; altfel video-ul nu pornește.
- `+faststart` la fiecare MP4, altfel telefonul așteaptă tot fișierul.

**Aplicația mobilă**
- **Primul build nativ durează.** Pornește la 10:00, pe ambele platforme, în fundal.
- **Un modul nativ adăugat mai târziu cere un build nou.** Toate modulele, inclusiv selectorul de sistem, intră în primul build.
- **Problemele de release apar la release.** De aceea facem un build de release al aplicației parțiale încă de sâmbătă după-amiază.
- **Simulatorul iOS nu are cameră.** Camera se testează doar pe telefoane.
- **Telefonul nu ajunge la Metro fără o rețea comună cu laptopul.** Android: cablu și `adb reverse`. iPhone: hotspot sau tunel. API-ul merge mereu prin linkul public.
- **Demo-ul nu se face pe build-ul de dezvoltare.** Fără Metro, acela nu pornește. Build-ul de release se testează cu Metro oprit.
- **iPhone pe silențios:** fără setarea de redare în modul silențios, piesa nu se aude.
- **Microfonul:** filmăm fără sunet. Pe o instalare curată verificăm că la captură aplicația cere doar camera. La salvare poate cere dreptul de a adăuga în galerie.
- **Playerul și parola de hosting:** antetul de acces trebuie să ajungă și la cererile `Range`. Altfel descărcăm clipul în cache și îl redăm local.
- **O adresă semnată nu trece de parola de hosting.**
- **Rotația:** telefonul filmează „culcat” și notează rotația în metadate. Se aplică o singură dată, altfel clipul iese culcat sau întors.
- **Rețeaua mobilă repetă cereri:** corectura și trimiterea filmării poartă `request_id`.
- **Fontul** se încarcă înainte de primul ecran, altfel textul sare.
- **Profilul gratuit Apple ține 7 zile**, iar un build TestFlight 90 de zile. Niciunul nu e o predare pe 12 luni.
- **Cheia de semnare pierdută** înseamnă un APK care nu mai poate fi actualizat cu aceeași semnătură. Două copii, în privat.
- **Coada:** un worker ascultă doar `priority`, ca o corectură sau un clip de fan să nu aștepte în spatele lotului.
- **`retry_after` sub timpul workerului** face coada să reia un job care încă rulează. Îl ținem peste, cu marjă, iar un job eșuat lasă starea `eroare`.
- **Un 401 de la hosting vine ca HTML**, nu ca JSON. Aplicația îl arată ca „Cod de acces greșit”, nu ca eroare de server.
- **Parola pleacă doar spre serverul nostru.** Un QR cu altă adresă e refuzat.

**Telefonul și filmarea**
- **iPhone filmează HDR** (HLG/PQ), mai ales din camera sistemului: convertim în SDR, altfel culorile ies spălate. Fără filtrul `zscale`, conversia nu merge: avertizăm.
- **Rețeaua:** testăm pe date mobile. Conectăm telefoanele la rețeaua locației numai cu acordul organizatorului; declararea telefoanelor ca echipamente nu ține loc de acord pentru conectare.

**Camera din browser (invitația de nivelul 2)**
- **Audio pe iOS** pornește în browser doar din atingerea utilizatorului. Piesa pentru căști are 3 s de liniște în față și pornește chiar la atingerea „Filmează”, iar numărătoarea consumă liniștea.
- **WebM din MediaRecorder** nu are durata în antet: folosim durata raportată de browser.
- MediaRecorder: întâi încercăm MP4/H.264, apoi WebM.
- Camera din browser cere HTTPS chiar și în rețeaua locală.

**Versuri**
- Whisper pe mixul întreg greșește rap-ul rapid și intră în buclă pe final. Vezi regulile din [04-versuri.md](04-versuri.md).
- Planul unui clip păstrează o copie a versurilor. Dacă se schimbă versurile piesei, refacem versurile în planuri.
- Un vers tăiat de marginea fragmentului arată doar cuvintele care se aud în clip.
- Din JSON, 0.0 revine ca 0: timpii se compară ca numere, nu strict.

**Laravel și front-end**
- Un client HTTP refolosit poate păstra setările cererii anterioare: construiește unul nou la fiecare apel.
- După pagini noi: rebuild Vite. Un build vechi dă eroare pe paginile noi.
- Padding-ul în procente se calculează din lățimea părintelui.

**Design și texte**
- Verificăm lizibilitatea subtitrărilor Lumină pe un cadru real de pe telefon.
- Un singur buton plin pe ecran. Pe pagina cu 6 carduri, „Aprobă” e tonat.
- Fără „TikTok 13/13”, „gata de postat”, „distribuite” sau „transcrise” când nu e adevărat (vezi [02-ecrane.md](02-ecrane.md)).

## Lista de verificare înainte de predare

- [ ] Fluxul complet merge **în aplicație**, în configurația notată „gata de scenă” (ideal un iPhone și un Android), pe date mobile, cu build-urile de demo și cu Metro oprit. Am notat pe ce platforme am testat.
- [ ] Lotul de scenă e generat ultimul, pe înregistrarea făcută pentru pitch. POV-ul ales se redă, e la v1 și are zero corecturi.
- [ ] Cu utilizatorul evaluatorilor, piesa obișnuită se poate edita, iar înregistrarea de scenă nu se vede și nu se poate schimba. O verificăm din nou la 10:45.
- [ ] Momentele-limită pentru trecerea pe înregistrare sunt notate, cu secvența de reluare și minutul verificat din video-ul de rezervă.
- [ ] Fiecare clip are eticheta AI vizibilă, plus metadatele.
- [ ] Opțional: exportul trece 13/13 verificări tehnice proprii. Dacă verificările nu rulează toate, cipul nu apare și nu pomenim cifra.
- [ ] Cu aceeași parolă de acces, un telefon nu poate vedea clipul privat filmat pe celălalt.
- [ ] Clipurile de rezervă sunt prerandate și marcate. Video-ul de rezervă, pe piesa proprie, arată fluxul din aplicație, în configurația de scenă, și e pe două dispozitive.
- [ ] Descrierea numește piesa și sursele (inclusiv LRC), bibliotecile și licențele de pe server, din web și din aplicație, plus modelele AI pentru dezvoltare și pentru montaj, cu contribuția efectivă a fiecăruia.
- [ ] Linkul stabil și repository-ul sunt accesibile dintr-un cont străin; accesul de citire e dat juriului și organizatorului.
- [ ] APK-ul semnat e la adresa stabilă, cu suma de control și instrucțiuni. Instalarea pe curat a fost testată. Dacă APK-ul complet nu a trecut testul, invitația din browser e testată în locul lui, până la MP4-ul descărcat, iar descrierea spune exact ce pot rula evaluatorii.
- [ ] Cheia de semnare e salvată în privat, în două locuri, și nu e în repo.
- [ ] Prezentarea de o pagină există și linkul ei a fost verificat.
- [ ] Oglindirea prin cablu a fost repetată în configurația de scenă. Cablurile și adaptorul HDMI sunt la îndemână.
- [ ] Am trimis linkurile prin canalul indicat de organizator. Ținta echipei: duminică la **09:45**; termenul oficial: **13 decembrie, ora 10:00 (București)**.
- [ ] Nimic confidențial sau rezervat evenimentului în repo ori în demo-ul predat.
- [ ] Telefoanele încărcate, volumul tare, căștile la îndemână.
