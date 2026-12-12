# Textele aplicației Seed

Lista copywriterului (consult Astra, 12 dec.), pe checkout-ul `68c05b9`. Rândurile **SHARED** se schimbă doar împreună cu W. Secțiunea 4 e pentru server, secțiunea 5 sunt întrebări de produs pentru M.

## 1. Vocea Seed, în cinci rânduri

1. **Vorbește cineva care știe montaj.** „Se randează” → „Se montează”.
2. **Îi vorbește artistului care își știe piesa și fanului care are telefonul în mână.** „Am un kit” → „Scanează codul QR”.
3. **Spune direct ce poți face.** Evită limbajul de software. „Prompt pentru fani” → „Invitația pentru fani”.
4. **Spune ce s-a întâmplat, cu precizie.** Evită promisiunile. „Lot gata” → „Vezi clipurile”, când lotul există, dar unele clipuri încă se montează.
5. **Te ajută să continui.** Evită reproșurile și explicațiile tehnice. „Cod de acces greșit” → „Verifică numele de utilizator și parola.”

## 2. Glosar

| Folosim | Evităm | Motiv |
|---|---|---|
| piesă | melodie, cântec, track | Așa vorbește artistul despre ce lansează. |
| clip | video, videoclip, export | Rezultatul pe care îl vezi și îl salvezi. |
| lot | batch, set, colecție | Termen stabil în produs. Îl folosim doar cu artistul. |
| fragment | secvență, porțiune, hook | Partea din piesă aleasă pentru clip. |
| cadru | imagine, secvență, shot | Unitatea pe care artistul o poate schimba. |
| versiune | variantă, revizie, iterație | v1 și v2 sunt versiuni ale aceluiași clip. |
| format | șablon, template, stil | Deosebește cele trei tipuri de montaj. |
| corectură | feedback, comandă, instrucțiune | Cuvântul folosit în tot fluxul artistului. |
| Corectează → Aplică corectura | Editează, Trimite, Aplică modificările | Prima acțiune deschide panoul, a doua trimite cererea. |
| Aprobă → Aprobat | Confirmă, Acceptă, Publică | Aprobarea produce un kit. Nu publică nimic. |
| Se montează → Gata | Se randează, procesare finalizată | Spune ce se întâmplă cu clipul. |
| kit de fan | pachet, fan kit, campanie | Denumirea funcției pentru artist. |
| invitație | kit, prompt, provocare | Ce primește și deschide fanul. |
| filmare | material, fișier video, conținut | Ce înregistrează fanul înainte de montaj. |
| clipul tău | rezultatul tău, exportul tău | Ce primește fanul după montaj. |
| piesa din studio | audio curat, sunet original | Distinge înregistrarea de studio de sunetul telefonului. |
| Încearcă din nou | Reîncearcă, Reia, Retry | Același buton pentru aceeași operațiune repetată. |
| Filmează din nou | Refilmează, Reia captura | Cere explicit o filmare nouă. |
| Configurări | Setări, Setările | Numele aplicației Apple în română. |
| Poze | galerie, Galerie, album foto | Numele aplicației Apple în română. |
| Înapoi | Înapoi la…, săgeată scrisă manual | Revenire în navigarea nativă. |
| Gata | Finalizează, Închide și continuă | Încheierea fluxului. |
| Renunță | Anulează, Abandonează | Părăsirea unei acțiuni neterminate în Seed. |
| Continuă | Permite camera | Deschide dialogul de permisiune al sistemului. |
| Distribuie | Postează, Publică, Trimite pe… | Deschide opțiunile de partajare ale telefonului. |

### Terminologia iOS verificată

Apple folosește **Configurări**, **Cameră**, **Poze** și **Înapoi** în documentația românească. „Setări” și „galerie” sunt cele mai vizibile abateri din aplicație. [Accesul la cameră](https://support.apple.com/ro-ro/guide/iphone/iph168c4bbd5/27/ios/27) · [Aplicația Poze și butonul Înapoi](https://support.apple.com/ro-ro/guide/iphone/iph3d267610/27/ios/27)

Apple folosește și „Gata”, iar în unele contexte „OK”. Pentru partajare, termenul nativ este „Partajați”. Recomand să păstrăm **Distribuie** în Seed, pentru naturalețe și consecvență cu pitch-ul. [Marcaj pe iPhone](https://support.apple.com/ro-ro/119875) · [Partajarea în Poze](https://support.apple.com/ro-ro/108314)

Dialogurile iOS pot folosi „Permiteți” și „Nu permiteți”. Înaintea dialogului, Apple recomandă explicit un buton de tip „Continuă”. Seed păstrează adresarea la singular în propriile texte. [Permisiunile în română](https://support.apple.com/ro-ro/102229) · [Apple Human Interface Guidelines — Privacy](https://developer.apple.com/design/human-interface-guidelines/privacy)

**Atenție pentru build.** Proiectul iOS generat declară acum `en` și `Base` în [project.pbxproj:182](../../app/ios/Seed.xcodeproj/project.pbxproj:182). Merită declarată și localizarea `ro` în configurația persistentă Expo și verificată după build. Altfel, unele controale native pot rămâne în engleză. [Cum stabilește iOS limba aplicației](https://developer.apple.com/library/archive/qa/qa1828/_index.html)

## 3. Textele aplicației, ecran cu ecran

Inventarul corespunde checkout-ului `68c05b9`. Am inclus și adaptările necesare pentru navigarea nativă și panoul de corectură, conform [deciziilor de design](../../plan/status-app.md:60).

**Convenții pentru implementare**

- `keep` înseamnă că textul actual rămâne identic.
- **SHARED** marchează formulările care trebuie convenite și cu W înaintea unei schimbări comune. Propunerile pentru termenii comuni nu se aplică unilateral.
- **VO** este textul pentru `accessibilityLabel` sau anunțul VoiceOver. Pentru textele simple fără indicație suplimentară, VO citește integral textul nou.
- `{v}` este numărul versiunii selectate, `{p}` poziția fragmentului, `{n}` numărul măsurat, `{min}` și `{max}` limitele primite de la kit.
- În exemplele de mai jos, `·` desparte informații afișate pe același rând. Un rând nou în celulă reprezintă un paragraf sau un element separat.
- Titlurile barelor native au cel mult 15 caractere. Nu repetăm același titlu în conținut și în bară.

**Formele numerice**, comune tuturor ecranelor

| Valoare | Singular | Plural | De la 20 |
|---|---|---|---|
| Clipuri | 1 clip | {n} clipuri | {n} de clipuri |
| Aprobări | 1 aprobat | {n} aprobate | {n} aprobate |
| Corecturi | o corectură | {n} corecturi | {n} de corecturi |
| Elemente | un element | {n} elemente | {n} de elemente |
| Secunde, VO | o secundă | {n} secunde | {n} de secunde |
| Minute, VO | un minut | {n} minute | {n} de minute |

Pentru substantive, `0 clipuri`, `19 clipuri`, `20 de clipuri`, `100 de clipuri`, `101 clipuri`, `120 de clipuri`. Regula se aplică după ultimele două cifre. Pentru numerele terminate în 01–19, după prima sută, omiterea lui „de” rămâne corectă. [Îndrumar de gramatică](https://www.limbaromana.md/numere/d12.pdf#page=240)

Duratele vizibile folosesc `0:08–0:16`, `1:04`, `2,5 s`, cu virgulă la zecimale și spațiu inseparabil înainte de `s`. VO citește duratele în cuvinte.

### 3.1. Alegerea rolului (eliminată)

La pornire, Seed deschide [aplicația partenerului](#315-aplicația-partenerului).

| Unde | Text actual | Text nou | Notă |
|---|---|---|---|
| `index` · titlu | Seed | Se elimină | |
| `index` · slogan | Seed‑ul nostru, feed‑ul vostru. | Se elimină | |
| `index` · buton artist | Vezi piesele tale | Se elimină | Ecranele sunt accesibile din Setări demo. |
| `index` · VO artist | Vezi piesele tale și clipurile lor. | Se elimină | |
| `index` · buton fan | Aplicația partenerului | Se elimină | Campaniile apar direct la pornire. |
| `index` · VO fan | Deschide simularea aplicației unui partener, cu campaniile ei. | Se elimină | |
| `index` · explicație | Demo: ecranele fanului stau într-o altă aplicație.<br>Fiecare clip arată cum a fost folosit AI-ul. | Se elimină | |

### 3.2. Accesul la demo

[acces.tsx](../../app/src/app/acces.tsx) · [http.ts](../../app/src/api/http.ts) · [api/index.ts](../../app/src/api/index.ts)

La prima pornire, acesta este primul ecran efectiv. Cele două câmpuri cer un nume de utilizator și o parolă. „Cod” îi face pe oameni să caute un singur șir de cifre.

| Unde | Text actual | Text nou | Notă |
|---|---|---|---|
| `acces` · titlu | Cod de acces la demo | Acces la demo | SHARED · Corespunde celor două câmpuri. |
| `acces` · explicație | Utilizatorul și parola primite în privat. Se cer o singură dată. | Introdu datele primite în privat. Le păstrăm pe acest telefon. | Explică de ce le introduci o singură dată. |
| `acces` · etichetă alegere server | Lipsește | Server | |
| `acces` · opțiuni server | Lipsesc | Principal / Rezervă | VoiceOver anunță opțiunea selectată. |
| `acces` · explicație server | Lipsește | Fiecare server are datele lui de acces. | |
| `acces` · continuare cu date păstrate | Lipsește | Folosește accesul salvat | Apare când serverul ales are acces salvat și câmpurile sunt goale. |
| `acces` · eroare la schimbarea serverului | Lipsește | Nu am putut schimba serverul. Încearcă din nou. | |
| `acces` · etichetă utilizator | Utilizator | Nume de utilizator | |
| `acces` · placeholder utilizator | Utilizator | Se elimină | Repetă eticheta câmpului. |
| `acces` · VO utilizator | Utilizator | Numele de utilizator pentru demo. | |
| `acces` · etichetă parolă | Parolă | keep | |
| `acces` · placeholder parolă | Parolă | Se elimină | Repetă eticheta câmpului. |
| `acces` · VO parolă | Parolă | Parola pentru demo. | |
| `acces` · câmpuri incomplete | Introdu utilizatorul și parola. | Completează numele de utilizator și parola. | |
| `acces` · trimitere | Continuă | Intră în demo | |
| `acces` · VO trimitere | Implicit | Intră în demo cu datele introduse. | |
| `acces` · trimitere în curs | Continuă, dezactivat | Verific accesul… | |
| `acces` · DEV | Date de probă / Server · {sursă} | Folosește serverul / Folosește datele de probă | Aceleași texte ca în Setări demo. |
| `acces` · acces respins, inclusiv revenirea automată | Cod de acces greșit | Acces refuzat. Verifică numele de utilizator și parola. | SHARED · Mesaj vizibil pentru 401. |
| `http` · `ACCESS_ERROR` | Cod de acces greșit | Acces refuzat. Verifică numele de utilizator și parola. | Păstrează tipul erorii în cod. |
| `http` · `NETWORK_ERROR` | Nu ajung la server. Verifică rețeaua și încearcă din nou. | Nu mă pot conecta. Verifică internetul și încearcă din nou. | |
| `http` · răspuns HTTP fără mesaj, ambele cereri | Serverul a răspuns cu o eroare ({status}). | Serverul nu a putut răspunde. Încearcă din nou. | Codul HTTP rămâne în diagnostic. |
| `http` și `api/index` · răspuns invalid | Răspunsul serverului nu este valid. | Nu pot citi răspunsul serverului. Încearcă din nou. | |
| Toate ecranele · eroare generică | Serverul a răspuns cu o eroare. | Ceva nu a mers. Încearcă din nou. | Ultima rezervă, după erorile specifice. |
| `http` · cale API nevalidă | Invalid API path. | Nu pot deschide această pagină. Revino la ecranul anterior. | Localizează la afișare. |
| `http` · adresă API nepermisă | API requests must use the configured origin. | Nu mă pot conecta la Seed. Redeschide aplicația. | Fără detalii de infrastructură. |
| `http` · adresă media nepermisă | Media URLs must use the configured origin. | Nu pot deschide fișierul. Redeschide clipul. | |
| `http` · fișier nepotrivit | The upload file name must match its local file name. | Nu pot trimite filmarea. Alege-o din nou. | |
| `http` · fișier dispărut | Filmarea nu mai este pe telefon. | Nu mai găsesc filmarea pe telefon. Alege altă filmare. | Nu afișa mesajul de rețea aici. |
| `api/index` · anulare simulată | Upload cancelled. | Trimiterea s-a oprit. Încearcă din nou. | Ascuns la renunțarea intenționată. |
| `acces` · eroare la păstrarea datelor | {mesaj tehnic} | Nu am putut păstra datele pe telefon. Încearcă din nou. | |
| Toate ecranele · mesaj primit de la API | {message} | keep | Mesaje românești furnizate de W. |

**Regulă comună pentru erori.** Nu afișa direct `Error.message` pentru excepții native, de stocare sau programare. Aplicația are deja câteva mesaje în engleză care pot ajunge astfel pe ecran. Mesajele API destinate utilizatorului rămân intacte.

### 3.3. Piesele artistului

[artist/index.tsx](../../app/src/app/artist/index.tsx)

| Unde | Text actual | Text nou | Notă |
|---|---|---|---|
| `artist/index` · titlu nativ | Piesele tale | keep | Titlu mare pe listă. |
| Bară · revenire | Lipsește | Înapoi | Control nativ. |
| Bară · VO revenire | Lipsește | Înapoi la ecranul de start. | |
| Listă · încărcare | Se încarcă piesele… | Încarc piesele… | |
| Card · titlu | {titlu} | keep | |
| Card · artist | {artist} | keep | |
| `statusLabel` · `nou` | Piesă nouă | keep | |
| `statusLabel` · `pregatire` | Se randează | În pregătire | Pregătirea piesei precedă montajul. |
| `statusLabel` · `analiza` | Se randează | În analiză | Fragmentele sunt încă în curs de alegere. |
| `statusLabel` · `versuri` | Versurile așteaptă verificarea în studioul web | Verifică versurile | Stare scurtă, cu explicația dedesubt. |
| Card · explicație `versuri` | Inclusă în stare | Deschide piesa în studioul web. | |
| `statusLabel` · `gata` | Lot gata | Vezi clipurile | SHARED · Lotul poate conține clipuri încă în lucru. |
| `statusLabel` · `eroare` | Eroare | Pregătire oprită | |
| Card · explicație `eroare` | Lipsește | Verifică piesa în studioul web. | |
| Card · `is_stage` | Copie de scenă | Pentru scenă | SHARED · Distinge înregistrarea rezervată echipei. |
| Card activ · VO | {titlu}, {artist}, {stare} | Deschide clipurile pentru piesa „{titlu}” de {artist}. | Adaugă „Pentru scenă” când se aplică. |
| Card inactiv · VO | {titlu}, {artist}, {stare} | Piesa „{titlu}” de {artist}. {stare}. {explicație} | Omite explicația absentă. |
| Listă goală | Nicio piesă încă. | Nu ai încă nicio piesă.<br>Încarcă prima piesă în studioul web. | |
| Eroare listă | {mesaj} | {mesaj} | Folosește erorile comune. |
| Eroare listă · buton | Reîncearcă | Încearcă din nou | |
| Eroare listă · VO | Implicit | Încearcă din nou încărcarea pieselor. | |

### 3.4. Lotul de clipuri

[artist/[songId]/index.tsx](<../../app/src/app/artist/[songId]/index.tsx>) · [format.ts](../../app/src/lib/format.ts)

Aici artistul trebuie să poată răspunde imediat la două întrebări. Câte clipuri poate vedea și care merită deschis?

| Unde | Text actual | Text nou | Notă |
|---|---|---|---|
| Bară · titlu nativ | Lipsește | Clipuri | |
| Bară · revenire | ‹ Înapoi | Înapoi | Control nativ. |
| Bară · VO revenire | Înapoi la piese | keep | |
| Antet · piesă | {titlu} | keep | |
| Antet · artist | {artist} | keep | |
| Încărcare | Se încarcă lotul… | Încarc lotul… | |
| Eroare inițială | {mesaj} | {mesaj} | Erorile comune. |
| Eroare inițială · buton | Reîncearcă | Încearcă din nou | |
| Eroare inițială · VO | Implicit | Încearcă din nou încărcarea clipurilor. | |
| Antet · montaj în curs | Lot: se randează · {gata}/{total} randate | Se montează clipurile… | Numărul apare deja în contor. |
| Antet · lot finalizat integral | Lot: {n} clipuri în {durată} | {numărClipuri} în {durată} | SHARED · Numai valori măsurate. |
| Antet · lot finalizat cu erori | Lot: {n} clipuri în {durată} | Lot de {numărClipuri} · {durată} | Nu sugerează că toate au reușit. |
| Antet · fără durată validă | Lot: {n} clipuri | Lot de {numărClipuri} | |
| Antet · corectură și aprobare | Corectat și aprobat în {durată}, după {corecturi} | Corectat și aprobat în {durată} · {corecturi} | SHARED · Păstrează ambele măsurători. |
| Antet · VO timp lot | Implicit | Am montat {numărClipuri} în {duratăRostită}. | Numai când toate sunt gata. |
| Antet · VO timp corectură | Implicit | Ai aprobat clipul după {corecturi}, în {duratăRostită}. | |
| Fără lot | Versurile așteaptă verificarea în studioul web. | Verifică versurile în studioul web ca să poți vedea clipurile aici. | Doar când aceasta este cauza. |
| Fără rezultate, altă stare | Același mesaj despre versuri | Clipurile nu sunt încă disponibile. Revino la piesă mai târziu. | Nu presupune că lipsesc versurile. |
| Secțiune · fragmente | Sugestii AI | Fragmente alese | Evită atribuirea înaintea etichetei de autor. |
| Fragment sugerat | ① Vers {interval} / ② Refren {interval} | {p} · {tip} · {interval} | Numărul devine element vizual separat. |
| Fragment sugerat · VO | Implicit | Fragmentul {p}, {tip}, de la {începutRostit} la {sfârșitRostit}. | |
| `format.kindLabel` | Vers / Refren | keep | SHARED · Conform datelor reale ale fragmentului. |
| Autor lot · `claude` | Ales de AI | Claude | SHARED · Identifică exact cine a ales fragmentele. |
| Autor lot · `simulat` | Ales de AI simulat | AI simulat | SHARED · Elimină acordul gramatical ambiguu. |
| Autor lot · VO | Implicit | Fragmente alese de Claude. / Fragmente alese după reguli, cu AI simulat. | |
| Contor | {gata}/{total} randate · {n} aprobat/aprobate | {gata}/{total} gata · {aprobări} | |
| Contor · VO și anunț dinamic | {gata}/{total} randate · {aprobări} | {gata} din {total} clipuri sunt gata. {aprobări}. | Singular separat când e un singur clip. |
| Acțiune secundară | Generează alt lot | keep | SHARED · Loturile anterioare rămân disponibile. |
| Acțiune în curs | Se generează lotul… | Pregătesc alt lot… | |
| VO generare | {label} | Generează un alt lot de clipuri pentru această piesă. | |
| Conexiune întreruptă | Nu ajung la server | Nu pot actualiza lotul. Verifică internetul. | Datele vechi rămân vizibile. |
| Fragment · titlu | Fragmentul {p} | keep | |
| Fragment · tip și timp | VERS · {interval} / REFREN · {interval} | Vers · {interval} / Refren · {interval} | Fără majuscule forțate. |
| Fragment · motiv | De ce: {reason} | {reason} | Motivul este deja o propoziție. |
| Card · versiune | v{v} | keep | |
| Card · aprobare | Aprobat | keep | |
| Card · în așteptare | În coadă | În așteptare | |
| Card · montaj | Se randează | Se montează | |
| Card · imagine indisponibilă | Previzualizare clip | Se elimină | Acțiunea rămâne vizibilă pe card. |
| Card · deschidere | Deschide clipul | keep | Poate deveni etichetă VO pe cardul integral. |
| Card · rezumat VO | {format}, fragmentul {p}, v{v}, randat / eroare / se randează | {format}, fragmentul {p}, versiunea {v}. {stareRostită}. | Include „Aprobat” când se aplică. |
| Card · VO deschidere | {format}, fragmentul {p}, v{v}, randat | Deschide clipul „{format}”, fragmentul {p}, versiunea {v}. | |
| Card · eroare de montaj | {version.message} | keep | Text de server. |
| Card · verificări | ✓ Export 13/13 | Export 13/13 | SHARED · Bifa devine simbol SF separat. |
| Card · VO verificări | Implicit | Clipul a trecut toate cele 13 verificări tehnice ale Seed. | Exclusiv pentru 13 din 13. |
| Card aprobat · buton | Kit de fan și versiuni | Vezi versiunile | Deschide ecranul clipului, unde se află kitul. |
| Card aprobat · VO | Kit de fan și versiuni, {format}, fragmentul {p} | Vezi versiunile și kitul pentru „{format}”, fragmentul {p}. | |
| Card · aprobă | Aprobă / Se aprobă… | Se elimină de pe card | Decizie de design deja aprobată. |
| Card · VO aprobă | Aprobă {format}, fragmentul {p}, v{v} | Se elimină de pe card | Acțiunea rămâne în ecranul clipului. |
| Card · corectură | Corectează | Se elimină de pe card | Decizie de design deja aprobată. |
| Card · VO corectură | Corectează {format}, fragmentul {p} | Se elimină de pe card | |
| Card cu eroare · VO corectură | Deschide corectura pentru {format}, fragmentul {p} | Deschide clipul „{format}” ca să ceri o corectură. | Cardul cu eroare trebuie să rămână accesibil. |
| `formatLabel` · `pov` | Scenă POV | POV | SHARED · Formatul e recognoscibil direct după abreviere. |
| `formatLabel` · `mesaj` | Mesaj netrimis | keep | SHARED · Denumire clară, familiară din conversații. |
| `formatLabel` · `tranzitie` | Tranziție pe accent | Tăietură pe accent | SHARED · Descrie exact schimbarea bruscă dintre cele două cadre. |

Pentru `{stareRostită}` folosim „Clipul e în așteptare”, „Clipul se montează”, „Clipul e gata”, „Clipul e aprobat” sau „Montajul a eșuat”.

Pentru formate, recomandarea prioritară este **POV**. Aș păstra „Tranziție pe accent” dacă W preferă termenul mai accesibil publicului. În ambele cazuri, identificatorii API rămân neschimbați.

### 3.5. Clipul și corectura

[artist/[songId]/clip/[variantId].tsx](<../../app/src/app/artist/[songId]/clip/[variantId].tsx>) · [ClipPlayer.tsx](../../app/src/components/ClipPlayer.tsx)

Acesta este centrul produsului. Artistul trebuie să simtă că poate cere o schimbare exact cum i-ar scrie omului care îi montează clipul.

| Unde | Text actual | Text nou | Notă |
|---|---|---|---|
| Bară · titlu nativ | Lipsește | Clip | Formatul rămâne în conținut. |
| Bară · revenire | ‹ Înapoi la lot | Înapoi | Control nativ. |
| Bară · VO revenire | Înapoi la lot | keep | |
| Verificare acces | Verific codul de acces… | Verific accesul… | |
| Încărcare | Se încarcă lotul… | Încarc clipul… | |
| Eroare inițială | {mesaj} | {mesaj} | Erorile comune. |
| Eroare inițială · buton | Reîncearcă | Încearcă din nou | |
| Eroare inițială · VO | Implicit | Încearcă din nou încărcarea clipului. | |
| Clip absent | Clipul nu mai există în acest lot. | Clipul nu mai e în lot. Alege alt clip. | |
| Clip absent · buton | Înapoi la lot | keep | |
| Antet · fragment | Fragmentul {p} · {interval} | keep | |
| Antet · format | {format} | keep | Folosește denumirile comune aprobate. |
| Antet · VO | Implicit | {format}, fragmentul {p}, de la {începutRostit} la {sfârșitRostit}. | |
| Secțiune | Versiuni | keep | |
| Versiune inițială · Claude | v{v} · propunerea AI | v{v} · Claude | SHARED · Identifică sursa fără formularea greoaie. |
| Versiune inițială · simulată | v{v} · propunerea AI simulat | v{v} · AI simulat | SHARED · Păstrează explicit simularea. |
| Versiune artist | v{v} · corectura ta | keep | |
| Versiune cu versuri actualizate | Lipsește | v{v} · versuri noi | SHARED · Numai dacă serverul o identifică explicit. |
| Selector versiune · VO | Alege versiunea v{v} · {autor} | Vezi versiunea {v}, propusă de Claude. / Vezi versiunea {v}, propusă de AI simulat. / Vezi versiunea {v}, cu corectura ta. | Starea selectată rămâne nativă. |
| `ClipPlayer` · fără URL | Previzualizarea apare când clipul e pe server. | Clipul nu e încă disponibil. | Lipsa adresei poate avea mai multe cauze. |
| `ClipPlayer` · montaj activ, fără URL | Același mesaj | Se montează clipul… | Folosește starea reală. |
| `ClipPlayer` · încărcare | Se încarcă previzualizarea… | Încarc clipul… | |
| `ClipPlayer` · eroare | Clipul nu s-a putut încărca. / {eroare nativă} | Nu pot reda clipul. Încearcă din nou. | Înlocuiește mesajele native brute. |
| `ClipPlayer` · reluare | Reîncearcă | Încearcă din nou | |
| `ClipPlayer` · VO reluare | Reîncearcă încărcarea clipului | Încearcă din nou redarea clipului. | |
| `ClipPlayer` · VO player | Previzualizarea clipului | Clipul „{format}”, versiunea {v}. | Pentru artist. |
| Sub player · structură | Versiunea · v{v} · {stare} | v{v} · {stare} | |
| Sub player · așteptare | În coadă | În așteptare | |
| Sub player · în lucru | Se randează | Se montează | |
| Sub player · gata | randat | Gata | |
| Sub player · gata, cu timp | randat în {secunde} s | Montat în {secunde} s | Zecimală cu virgulă. |
| Sub player · eroare | {version.message} | keep | Mesaj primit de la server. |
| Sub player · VO | Implicit | Versiunea {v}. {stareRostită}. | Duratele se citesc în cuvinte. |
| Explicație fragment · titlu | De ce acest fragment | De ce tocmai aici? | O întrebare firească despre piesă. |
| Explicație fragment · autor | ales de AI / ales de AI simulat | Claude / AI simulat | SHARED · Aceeași atribuire ca în lot. |
| Explicație fragment · text | {fragment.reason} | keep | |
| Rezultat corectură · titlu | Ce am înțeles | keep | SHARED · Este replica distinctivă a produsului. |
| Rezultat · rezumat | {changes.summary} | keep | |
| Rezultat · modificări | ✓ {item} | {item} | Bifa rămâne simbol vizual separat. |
| Modificare · VO | Schimbare: {item} | Am schimbat {itemRostit}. | Citește săgeata ca „cu”. |
| Elemente păstrate · singular | Am păstrat neschimbate 1 element | Am păstrat un element | |
| Elemente păstrate · plural | Am păstrat neschimbate {n} elemente | Am păstrat {numărElemente} | |
| Elemente păstrate · zero | Am păstrat neschimbate 0 elemente | Se elimină | Nu există nimic de desfășurat. |
| Elemente păstrate · VO închis | Arată {n} elemente păstrate neschimbate | Arată ce a rămas neschimbat. {numărElemente}. | |
| Elemente păstrate · VO deschis | Ascunde {n} elemente păstrate neschimbate | Ascunde lista elementelor păstrate. | |
| Listă elemente păstrate | · {item} | keep | |
| Corectură parțială · titlu | Nu s-a putut aplica | Ce nu am putut schimba | |
| Corectură parțială · motive | · {item} | keep | |
| Corectură · atribuire reușită | Interpretat de AI simulat. / Interpretat de Claude. | Cerere interpretată de {interpret}. | Acord gramatical corect. |
| Interpret · `simulat` | AI simulat | keep | SHARED · În demo trebuie să fie evidentă simularea. |
| Interpret · `claude` | Claude | keep | SHARED · Numele real al modelului care a interpretat cererea. |
| Explicație pentru simulare | AI simulat: înțelege comenzi simple. | AI simulat folosește reguli simple pentru corecturi. | SHARED · Explică ce înseamnă eticheta. |
| Secțiune montaj | Compoziția | Montajul | Termenul folosit de artist. |
| Subtitlu | Cadre | keep | |
| Rând cadru | Cadrul {n} · {descriere} · {durată} s | keep | |
| Subtitlu | Texte | keep | |
| Rând text | Text · «{text}» · {poziție} | „{text}” · {poziție} | „Texte” există deja deasupra. |
| Autor cadru sau text | ales de tine | Tu | Etichetă scurtă. |
| Autor cadru sau text | ales de AI | Seed | `chosen_by` nu indică modelul exact. |
| Rând cadru · VO | Cadrul {n}, {descriere}, {durată}, ales de tine / de AI | Cadrul {n}, {descriere}, {duratăRostită}. {autorRostit} | |
| Rând text · VO | Text: {text}, {poziție}, ales de tine / de AI | Textul „{text}” apare {poziție}. {autorRostit} | |
| Deschidere panou corectură | Formular afișat direct | Corectează | Acțiune în bara de jos. |
| Deschidere panou · VO | Lipsește | Cere o corectură pentru versiunea {v}. | |
| Panou · titlu nativ | Corectează v{v+1} | Corectură | Nu anticipa numărul noii versiuni. |
| Panou · închidere | Lipsește | Renunță | Închide panoul fără a trimite. |
| Panou · VO închidere | Lipsește | Renunță la corectură și revino la clip. | |
| Panou · întrebare | Corectează v{v+1} | Ce vrei să schimbi la v{v}? | Arată versiunea pe care lucrează artistul. |
| Câmp · placeholder | Spune ce vrei să schimbi, ca unui editor. Ex: pune dansul pe plajă la început și mută textul sus | Mută versurile sus. | Exemplu scurt, fără imagini inventate. |
| Câmp · VO | Instrucțiunea pentru corectura v{v+1} | Scrie ce vrei să schimbi la versiunea {v}. | |
| Sub câmp · sugestii | Sugestii | Poți încerca | |
| Sugestie · text | {suggestion} | keep | |
| Sugestie · VO | Completează instrucțiunea: {suggestion} | Completează cererea cu „{suggestion}”. | |
| Panou · acțiune | Aplică corectura | keep | |
| Panou · VO acțiune | Implicit | Aplică această corectură versiunii {v}. | |
| Panou · în curs | Interpretez corectura… | Citesc cererea… | Evită impresia că montajul e deja făcut. |
| Panou · explicație înaintea trimiterii | Claude traduce cererea în modificări de montaj. / AI simulat: înțelege comenzi simple. | Corectura se salvează într-o versiune nouă. Păstrezi și v{v}. | Autorul real se afișează după răspuns. |
| Cerere respinsă · titlu | Cererea nu a produs o versiune nouă | Clipul a rămas la fel | |
| Cerere respinsă · rezumat | {rejection.summary} | keep | |
| Cerere respinsă · motive | · {reason} | keep | |
| Cerere respinsă · îndrumare | Lipsește | Încearcă o altă corectură. | |
| Cerere respinsă · autor | Interpretat de {interpret}. | Cerere interpretată de {interpret}. | Folosește `rejection.mode`. |
| Rezultat lipsă | Serverul nu a întors rezultatul corecturii. | Nu am primit răspunsul la corectură. Încearcă din nou. | |
| Cerere nesalvată | {eroare stocare} | Nu am putut păstra corectura pe telefon. Încearcă din nou. | |
| Cerere în așteptare · reluare | Încearcă din nou | keep | |
| Cerere în așteptare · VO | Implicit | Trimite din nou aceeași corectură. | |
| Versiune indisponibilă | Versiunea clipului nu este disponibilă. | Versiunea nu e disponibilă. Alege altă versiune. | Dacă există alternative. |
| Versiune indisponibilă, fără alternative | Același mesaj | Clipul nu e disponibil. Revino la lot. | |
| Actualizare întreruptă | Nu ajung la server. Ultimele date rămân afișate. | Nu pot actualiza clipul. Verifică internetul. | |
| Bară de jos · aprobare | Aprobă v{v} | keep | |
| Bară de jos · VO aprobare | Implicit | Aprobă versiunea {v} și creează kitul de fan. | |
| Bară de jos · în curs | Se aprobă… | keep | |
| Bară de jos · aprobat | v{v} e aprobată | v{v} · Aprobată | |
| Bară de jos · VO aprobat | Implicit | Ai aprobat versiunea {v}. | Anunț la schimbarea stării. |
| Bară de jos · eroare aprobare | {approvalError} | {mesaj} | Afișează mesajul complet, fără trunchiere. |
| Bară de jos · kit | Kit de fan | Vezi kitul | |
| Bară de jos · VO kit | Implicit | Vezi kitul de fan pentru versiunea aprobată. | |
| Bară de jos · verificări | ✓ Export 13/13 | Export 13/13 | SHARED · Aceeași condiție ca în lot. |
| Bară de jos · VO verificări | 13 din 13 verificări tehnice trecute | Clipul a trecut toate cele 13 verificări tehnice ale Seed. | |

Pentru `{autorRostit}` folosim „Ai ales acest cadru.” / „Seed a ales acest cadru.” și echivalentele pentru text.

**Două detalii importante pentru implementare**

- `batch.ai_mode` spune cine a ales fragmentele. `changes.mode` și `rejection.mode` spun cine a interpretat corectura. Înainte de răspuns, nu știm dacă intervine rezerva. Explicația despre simulare apare numai când rezultatul confirmă asta.
- La corectarea unei versiuni vechi, `selectedVersion.number + 1` poate desemna o versiune deja existentă. Întrebarea „Ce vrei să schimbi la v{v}?” rezolvă problema fără să schimbe contractul.

### 3.6. Kitul artistului

[artist/[songId]/kit/[variantId].tsx](<../../app/src/app/artist/[songId]/kit/[variantId].tsx>) · [KitQr.tsx](../../app/src/components/KitQr.tsx)

| Unde | Text actual | Text nou | Notă |
|---|---|---|---|
| Bară · titlu | Kitul de fan | keep | SHARED · Termen familiar după aprobare. |
| Bară · revenire | ‹ Înapoi | Înapoi | Control nativ. |
| Bară · VO | Înapoi | Înapoi la clip. | |
| Încărcare | Se încarcă lotul… | Încarc kitul… | |
| Eroare | {mesaj} | {mesaj} | Erorile comune. |
| Eroare · buton | Reîncearcă | Încearcă din nou | |
| Eroare · VO | Implicit | Încearcă din nou încărcarea kitului. | |
| Nicio versiune aprobată | Aprobă o versiune ca să apară kitul de fan. | Aprobă o versiune ca să primești kitul de fan. | |
| Versiune aprobată, kit absent | Același mesaj | Kitul nu e încă disponibil. Redeschide clipul. | Nu cere încă o aprobare. |
| Stare goală · buton | Înapoi | Înapoi la clip | |
| Invitație · etichetă | Prompt pentru fani: | Invitația pentru fani | SHARED · Elimină jargonul AI. |
| Invitație · text | «{fan_prompt}» | „{fan_prompt}” | Ghilimele românești. |
| `KitQr` · VO | Cod QR al kitului de fan | Cod QR pentru invitația fanilor la piesa „{titlu}”. | |
| Sub QR | Scanează codul cu aplicația Seed. Nu ai nevoie de cont. | Scanează codul în Seed.<br>Nu ai nevoie de cont. | SHARED · Text adresat celui care vede QR-ul. |
| Link | {linkHTTPS} | keep | Fără parametrul rezervat scanării. |
| Link · VO | Link HTTPS pentru kitul de fan | Linkul invitației pentru fani. | Valoarea rămâne selectabilă. |
| Copiere | Copiază linkul | keep | SHARED · Acțiune familiară. |
| Copiere · VO | Implicit | Copiază linkul invitației pentru fani. | |
| Copiere reușită | Link copiat | keep | |
| Copiere reușită · anunț VO | Link copiat | Am copiat linkul invitației. | |
| Copiere eșuată | Nu am putut copia linkul. Selectează linkul de mai sus. | Nu am putut copia linkul. Ține apăsat pe el și alege „Copiați”. | „Copiați” este comanda nativă. |
| Deschidere locală | Deschide kitul pe acest telefon | Deschide kitul aici | SHARED · Păstrează alternativa de demo pe un telefon. |
| Deschidere locală · VO | Implicit | Deschide invitația pe acest telefon, fără scanare. | |
| Versiune aprobată | v{v} e aprobată | v{v} · Aprobată | Aceeași stare ca pe clip. |
| Versiune aprobată · VO | Implicit | Ai aprobat versiunea {v}. | |

### 3.7. Scanarea codului de către fan

[fan/index.tsx](../../app/src/app/fan/index.tsx) · [app.json](../../app/app.json)

| Unde | Text actual | Text nou | Notă |
|---|---|---|---|
| Bară · titlu | Scanează un kit | Scanează codul | SHARED · Obiectul scanării este codul. |
| Bară · revenire | ‹ Înapoi | Înapoi | Control nativ. |
| Bară · VO | Înapoi la roluri | Înapoi la ecranul de start. | |
| Verificare acces | Verific codul de acces… | Verific accesul… | |
| Înaintea permisiunii | Seed are nevoie de cameră ca să scaneze codul kitului. | Seed folosește camera ca să scanezi codul QR. | |
| Înaintea permisiunii · buton | Permite camera | Continuă | Alegerea efectivă aparține dialogului iOS. |
| Înaintea permisiunii · VO | Implicit | Continuă la cererea de acces la cameră. | |
| Acces refuzat | Camera e oprită pentru Seed. O poți porni din Setări. | Seed nu are acces la cameră. Îl poți activa în Configurări. | |
| Acces refuzat · buton | Deschide Setările | Deschide Configurări | |
| Acces refuzat · VO | Implicit | Deschide Configurări pentru a permite accesul Seed la cameră. | |
| Cameră indisponibilă | Camera nu e disponibilă pe acest dispozitiv. | Camera nu e disponibilă. Scanează codul de pe alt telefon cu Seed. | Selectorul de link este doar în DEV. |
| Indicație vizor | Îndreaptă camera spre codul QR al kitului. | Ține codul QR în chenar. | |
| Cod nerecunoscut | Codul acesta nu e un kit Seed. | Codul nu e de la Seed. Scanează codul primit de la artist. | |
| DEV · placeholder | Lipește linkul kitului | Lipește linkul invitației | |
| DEV · VO câmp | Lipește linkul kitului | Lipește aici linkul invitației Seed. | |
| DEV · deschidere | Deschide | Deschide invitația | |
| DEV · VO deschidere | Implicit | Deschide invitația din linkul introdus. | |
| DEV · link nevalid | Codul acesta nu e un kit Seed. | Linkul nu e valid. Verifică dacă l-ai copiat integral. | Separat de eroarea de scanare. |
| `app.json` · `expo-camera.cameraPermission` | Seed folosește camera ca să filmezi clipul tău și să scanezi codul QR al unui kit. | Seed folosește camera ca să scanezi codul QR și să filmezi un obiect pentru clipul tău. | Dialogul nativ acoperă ambele utilizări. |
| `app.json` · `expo-image-picker.cameraPermission` | Seed folosește camera ca să filmezi clipul tău și să scanezi codul QR al unui kit. | Seed folosește camera ca să scanezi codul QR și să filmezi un obiect pentru clipul tău. | Identic în ambele configurări. |

### 3.8. Invitația fanului

[fan/kit/[token].tsx](<../../app/src/app/fan/kit/[token].tsx>) · [kit-session.ts](../../app/src/fan/kit-session.ts)

Acesta este ecranul unde merită cea mai mare intervenție editorială. Aș pune întâi piesa și invitația, apoi durata și indicațiile de filmare. Informațiile despre date, salvare și acord rămân vizibile înainte de filmare.

| Unde | Text actual | Text nou | Notă |
|---|---|---|---|
| Bară · titlu nativ | Lipsește | Invitație | |
| Bară · revenire | ‹ Înapoi | Înapoi | Control nativ. |
| Bară · VO din scanner | Înapoi | Înapoi la scanarea codului. | |
| Bară · VO din kitul artistului | Înapoi | Înapoi la kitul de fan. | |
| Verificare acces | Verific codul de acces… | Verific accesul… | |
| Încărcare | Deschid kitul… | Deschid invitația… | |
| Eroare | {kitState.message} | {mesaj} | Păstrează explicația serverului. |
| Eroare · buton | Reîncearcă | Încearcă din nou | |
| Eroare · VO | Implicit | Încearcă din nou deschiderea invitației. | |
| Antet · piesă și artist | {titlu} · {artist} | keep | Mutat deasupra invitației. |
| Antet · etichetă | CE SĂ FILMEZI | Se elimină | Invitația însăși începe cu „Filmează”. |
| Antet · invitație | {fan_prompt} | keep | Titlul principal, primit de la server. |
| Regula despre subiect | Filmează numai un obiect, fără persoane în cadru. | Doar un obiect. Fără oameni în cadru. | Mutat imediat sub invitație. |
| Cameră · orientare și limite | Ține telefonul vertical. Între {min} și {max} s: clipul ține cât filmarea ta. | Ține telefonul vertical. Filmează între {min} și {max} s.<br>Clipul ține cât filmarea ta. | Limite dinamice, inclusiv fragmentele scurte. |
| Cameră · muzică și versuri | Piesa se aude cât filmezi, cu versurile pe ecran; în clip o punem curat, din studio. | Cât filmezi, auzi piesa și vezi versurile.<br>În clip se aude înregistrarea din studio. | |
| Selector · orientare și limite | Ține telefonul vertical. Între {min} și {max} s: clipul ține cât filmarea ta. | Alege o filmare verticală de {min}–{max} s.<br>Clipul ține cât filmarea, cel mult {max} s. | Selectorul acceptă și filme mai lungi. |
| Selector · muzică | Asculți fragmentul, apoi filmezi; în clip punem piesa curat, din studio. | Ascultă fragmentul, apoi alege filmarea.<br>În clip se aude înregistrarea din studio. | Camera sistemului este acum dezactivată. |
| Selector cu camera sistemului activă · muzică | Același text | Ascultă fragmentul, apoi filmează.<br>În clip se aude înregistrarea din studio. | Numai dacă se activează camera sistemului. |
| Exemplu · explicație | Așa sună refrenul și așa apar versurile. Imaginea va fi filmarea ta. | Ascultă fragmentul.<br>În clipul tău, versurile apar peste filmarea ta. | Exemplul poate fi vers sau „Mesaj netrimis”. |
| Exemplu · VO player | Previzualizarea clipului | Clipul aprobat de artist pentru piesa „{titlu}”. | |
| Exemplu · etichetă AI standard | Montaj asistat de AI | keep | SHARED · Formulare clară, deja prezentă în export. |
| Exemplu · etichetă imagini AI | Conține imagini generate cu AI | keep | SHARED · Spune explicit ce a fost generat. |
| Nota despre date · titlu | Lipsește | Ce se întâmplă cu filmarea | Separă informația de indicațiile camerei. |
| Nota · server și AI | Filmarea rămâne pe serverul echipei; nu ajunge la AI. | Filmarea rămâne pe serverul echipei. Nu o trimitem la AI. | SHARED · Păstrează ambele angajamente. |
| Nota · dezvăluire | Lipsește | Mai multe / Mai puține | Starea extinsă este anunțată de VoiceOver. |
| Nota · ștergere | Ștergem filmarea și exportul de test de pe server la finalul evenimentului. | La finalul evenimentului, ștergem de pe server filmarea și clipul de test. | SHARED · „Clipul de test” este exportul. |
| Nota · salvare | Lipsește înainte de filmare | Pentru salvare, Seed cere doar permisiunea de a adăuga clipul în Poze. | Explică accesul limitat înaintea filmării. |
| Nota · acord | Lipsește înainte de filmare | Acordul privește doar afișarea clipului pe ecranul demo. E opțional, iar căsuța e debifată la început. | Nu condiționează filmarea sau salvarea. |
| Buton · cameră | Filmează cu piesa | keep | SHARED · Explică avantajul camerei Seed. |
| Buton · VO cameră | Implicit | Deschide camera și filmează în timp ce asculți piesa. | |
| Buton · selector | Ascultă și filmează | Alege o filmare | Acțiunea disponibilă în configurația curentă. |
| Buton · VO selector | Implicit | Ascultă fragmentul și alege o filmare din Poze. | |
| Buton · selector cu camera activă | Ascultă și filmează | keep | Numai când ambele acțiuni sunt disponibile. |

**Cum ar trebui să se citească invitația completă, pentru camera din Seed**

> {titlu} · {artist}
>
> **Filmează un obiect care îți amintește de piesă.**
>
> Doar un obiect. Fără oameni în cadru.
>
> Ține telefonul vertical. Filmează între {min} și {max} s. Clipul ține cât filmarea ta.
>
> Cât filmezi, auzi piesa și vezi versurile. În clip se aude înregistrarea din studio.
>
> **Ce se întâmplă cu filmarea**
>
> Filmarea rămâne pe serverul echipei. Nu o trimitem la AI. La finalul evenimentului, ștergem de pe server filmarea și clipul de test.
>
> Pentru salvare, Seed cere doar permisiunea de a adăuga clipul în Poze.
>
> Acordul privește doar afișarea clipului pe ecranul demo. E opțional, iar căsuța e debifată la început.
>
> **Filmează cu piesa**

Exemplul video își păstrează eticheta AI vizibilă. Nu aș ascunde informațiile despre date și acord într-un panou închis implicit.

### 3.9. Filmarea prin selectorul de sistem

[filmare.tsx](<../../app/src/app/fan/kit/[token]/filmare.tsx>)

În checkout-ul actual, `SYSTEM_CAMERA_BUTTON = false`. Ecranul trebuie să funcționeze editorial și când fanul poate alege doar un clip deja filmat.

| Unde | Text actual | Text nou | Notă |
|---|---|---|---|
| Bară · titlu nativ | Lipsește | Filmare | |
| Bară · ieșire | ✕ Renunță | Renunță | Simbolul devine control nativ. |
| Bară · VO ieșire | Renunță și revino la invitație | keep | |
| Antet · etichetă | KITUL FANULUI | Se elimină | Titlul barei stabilește deja contextul. |
| Titlu · selector actual | Ascultă fragmentul, apoi filmează | Ascultă piesa și alege o filmare | |
| Titlu · camera sistemului activă | Ascultă fragmentul, apoi filmează | keep | Când camera este activată. |
| Etichetă invitație | CE SĂ FILMEZI | Se elimină | |
| Invitație | {fan_prompt} | keep | |
| Audio · redare | Ascultă fragmentul | keep | |
| Audio · VO redare | Ascultă fragmentul | Ascultă fragmentul din piesa „{titlu}”. | |
| Audio · pauză | Pauză fragmentul | Pauză | „Pauză” este substantiv. |
| Audio · VO pauză | Pauză fragmentul | Pune pe pauză redarea fragmentului. | |
| Audio · indisponibil | Fragmentul se aude când kitul vine de pe server. | Fragmentul audio nu e disponibil. Poți alege filmarea. | Elimină detaliile despre sursa de date. |
| Audio · eroare | Nu am putut pregăti redarea fragmentului. | Nu pot reda fragmentul. Redeschide invitația sau alege filmarea. | |
| Indicații | Alege o filmare verticală de {min}–{max} s. | Alege o filmare verticală. Dacă are peste {max} s, alegi partea pe care o păstrezi.<br>Doar un obiect, fără oameni în cadru. | |
| Buton principal | Alege din galerie | Alege din Poze | SHARED · Denumirea iOS. |
| Buton principal · VO | Implicit | Alege o filmare din aplicația Poze. | |
| Deschidere selector | Deschid galeria… | Deschid Poze… | |
| Camera sistemului · buton | Deschide camera | keep | Doar când este activat. |
| Camera sistemului · VO | Implicit | Deschide camera telefonului ca să filmezi un obiect. | |
| Durată necunoscută | Nu am putut citi durata filmării. Alege alt fișier. | Nu pot verifica durata. Alege altă filmare. | |
| Filmare prea scurtă | Filmarea are sub {min} s. Alege una de cel puțin {min} s. | Filmarea e prea scurtă. Alege una de cel puțin {min} s. | |
| Filmare prea lungă | Filmarea e mai lungă de {max} s. Păstrăm primele {max} s. | Filmarea e mai lungă. Folosim primele {max} s. | Informare, nu eroare. |
| Previzualizare · titlu | Lipsește | Potrivește filmarea cu piesa | |
| Previzualizare · VO filmare | Lipsește | Filmarea aleasă | |
| Previzualizare · VO încărcare | Lipsește | Pregătesc redarea… | |
| Previzualizare · indicație | Lipsește | Așa se aude fragmentul peste filmarea ta. Sunetul filmării nu se folosește. | |
| Previzualizare · audio indisponibil | Lipsește | Nu pot reda fragmentul acum. Poți trimite filmarea. | Înlocuiește indicația. |
| Previzualizare · filmare indisponibilă | Lipsește | Nu pot reda filmarea. Poți alege alta. | |
| Previzualizare · VO redare și pauză | Lipsesc | Redă filmarea · Pauză | |
| Previzualizare · buton principal | Lipsește | Trimite filmarea | |
| Previzualizare · VO trimitere | Lipsește | Trimite filmarea pentru montaj. | |
| Previzualizare · buton secundar | Lipsește | Alege altă parte | |
| Previzualizare · VO alegere | Lipsește | Alege din nou filmarea sau altă parte din ea. | |
| Selector · eroare nativă | {error.message} | Nu pot deschide Poze. Încearcă din nou. | |
| Camera sistemului · eroare nativă | {error.message} | Nu pot deschide camera. Alege o filmare din Poze. | |
| Filmare · eroare de stocare | {error.message} | Nu pot pregăti filmarea. Alege-o din nou. | |
| Acces sau kit în curs de verificare | Indicator fără text | Verific invitația… | Și pentru VO. |

### 3.10. Camera Seed

[camera.tsx](<../../app/src/app/fan/kit/[token]/camera.tsx>) · [kit-audio.ts](../../app/src/fan/kit-audio.ts) · [lyrics.ts](../../app/src/fan/lyrics.ts)

În timpul filmării, textul trebuie să lase loc imaginii și versurilor. Instrucțiunile de pregătire dispar după apăsarea butonului de înregistrare.

| Unde | Text actual | Text nou | Notă |
|---|---|---|---|
| Titlu rută | Lipsește | Cameră | Ascuns pe vizorul integral. |
| Verificare kit | Verific accesul la kit… | Verific invitația… | |
| Verificare permisiune | Verific permisiunea camerei… | Verific accesul la cameră… | |
| Cameră indisponibilă | Camera nu e disponibilă pe acest dispozitiv. | Camera nu e disponibilă. Alege o filmare din Poze. | |
| Cameră indisponibilă · buton | Alege din galerie | Alege din Poze | |
| Cameră indisponibilă · VO | Implicit | Alege o filmare din aplicația Poze. | |
| Înaintea permisiunii | Seed are nevoie de cameră ca să filmezi clipul. | Seed folosește camera ca să filmezi un obiect pentru clipul tău. | |
| Înaintea permisiunii · buton | Permite camera | Continuă | |
| Înaintea permisiunii · VO | Implicit | Continuă la cererea de acces la cameră. | |
| Acces refuzat | Camera e oprită pentru Seed. O poți porni din Setări. | Seed nu are acces la cameră. Îl poți activa în Configurări. | Același mesaj ca la scanare. |
| Acces refuzat · buton | Deschide Setările | Deschide Configurări | |
| Acces refuzat · VO | Implicit | Deschide Configurări pentru a permite accesul Seed la cameră. | |
| Permisiune · închidere VO | Înapoi la invitație | keep | |
| Pregătire audio | Pregătesc piesa… | keep | |
| Pregătire fișier | Pregătesc filmarea… | keep | |
| `camera` și `kit-audio` · eroare pregătire | Nu am putut pregăti piesa. Încearcă din nou. | Nu pot încărca piesa. Încearcă din nou. | |
| `kit-audio` · acces respins | Cod de acces greșit | Acces refuzat. Verifică numele de utilizator și parola. | Mesaj comun 401. |
| Pregătire · reluare | Reîncearcă | Încearcă din nou | |
| Pregătire · VO reluare | Implicit | Încearcă din nou încărcarea piesei. | |
| Vizor · închidere | ✕ | Simbol SF de închidere | Fără caracter textual. |
| Vizor · VO închidere, înaintea filmării | Înapoi la invitație | Închide camera și revino la invitație. | |
| Vizor · VO închidere, filmare activă | Înapoi la invitație | Renunță la filmare și revino la invitație. | Filmarea curentă se pierde. |
| Vizor · mesaj sus | Piesa se aude în timp ce filmezi | Auzi piesa cât filmezi | |
| Vizor · schimbare cameră | ↻ | Simbol SF de schimbare a camerei | |
| Vizor · VO cameră spate activă | Schimbă camera | Folosește camera frontală. | Numește destinația. |
| Vizor · VO cameră frontală activă | Schimbă camera | Folosește camera din spate. | |
| Înainte de filmare · indicație | Dă volumul tare. Piesa pornește după 3, 2, 1. | Ridică volumul. Piesa și filmarea pornesc după 3, 2, 1. | |
| Înainte de filmare · durată | Lipsește pe vizor | {min}–{max} s · Fără oameni în cadru | Reamintește limita și regula esențială. |
| Buton de filmare · VO | Începe filmarea | Începe numărătoarea și filmează pe piesă. | |
| Numărătoare | {n} | keep | 3, 2, 1. |
| Numărătoare · VO | {n} | keep | Anunță fiecare cifră o singură dată. |
| Cronometru | ● {n} s | {n} s | Indicatorul roșu devine element vizual separat. |
| Cronometru · VO | Implicit | Durata filmării, {secundeRostite}. | Nu întrerupe versurile la fiecare actualizare. |
| Versul curent | {lyric.text} | keep | Text artistic original. |
| Oprire · indicație înainte de limită | Atinge ca să te oprești. | Filmează cel puțin {min} s. | Până se atinge durata minimă. |
| Oprire · indicație după limită | Atinge ca să te oprești. | Atinge pentru a opri filmarea. | |
| Oprire · VO | Oprește filmarea | keep | |
| Înregistrare eșuată | Nu am putut porni filmarea. Încearcă din nou. | Filmarea nu a pornit. Încearcă din nou. | |
| Audio eșuat | Nu am putut porni piesa. Încearcă din nou. | Piesa nu a pornit. Încearcă din nou. | |
| Fișier nesalvat | Nu am putut salva filmarea. Încearcă din nou. | Filmarea nu s-a salvat. Filmează din nou. | Este necesară o captură nouă. |
| Durată insuficientă | Filmarea are sub {min} s. Mai filmează o dată. | Filmarea e prea scurtă. Filmează cel puțin {min} s. | |
| Pregătire eșuată | Nu am putut pregăti filmarea. Încearcă din nou. | Nu am putut păstra filmarea. Filmează din nou. | Fișierul temporar este șters. |

### 3.11. Trimiterea filmării și așteptarea

[filmare.tsx](<../../app/src/app/fan/kit/[token]/filmare.tsx:476>) · [pending-clip.ts](../../app/src/fan/pending-clip.ts)

Aici contează mai ales să distingem între o conexiune întreruptă, un montaj eșuat și pierderea efectivă a filmării. În primele două cazuri, fanul nu trebuie să creadă că trebuie să filmeze din nou.

| Unde | Text actual | Text nou | Notă |
|---|---|---|---|
| Bară · titlu | Lipsește | Clipul tău | |
| Bară · ieșire | ✕ Renunță | Renunță | |
| Bară · VO | Renunță și revino la invitație | Renunță la clip și revino la invitație. | Renunțarea șterge copia locală temporară. |
| Trimitere | Trimit filmarea… | keep | |
| Progres | {procent}% | keep | Progres real al transferului. |
| Progres · VO | Valoare numerică | Trimiterea filmării, {procent} la sută. | |
| Montaj | Montez clipul… | keep | |
| Filmare scurtată | Filmarea e mai lungă de {max} s. Păstrăm primele {max} s. | Filmarea e mai lungă. Folosim primele {max} s. | Aceeași informare ca la alegerea fișierului. |
| Rețea, filmare păstrată | Nu ajung la server. Filmarea rămâne pe telefon. | S-a întrerupt conexiunea. Filmarea e pe telefon.<br>Verifică internetul și încearcă din nou. | |
| Rețea · reluare | Încearcă din nou | keep | |
| Rețea · VO, fără ID | Implicit | Încearcă din nou trimiterea aceleiași filmări. | |
| Rețea · VO, cu ID | Implicit | Verifică din nou dacă e gata clipul. | |
| Filmare refuzată | {errorMessage} | {mesajServer} | Păstrează motivul concret al refuzului. |
| Filmare refuzată · rezervă | {eroare tehnică} | Nu pot folosi filmarea. Alege alta. | |
| Filmare refuzată · buton | Alege altă filmare | keep | |
| Filmare refuzată · VO | Implicit | Alege o altă filmare pentru acest clip. | |
| Montaj eșuat | {response.message} | keep | Mesaj de server. |
| Montaj eșuat · explicație locală | Inclusă uneori în mesajul serverului | Filmarea e pe telefon. Poți încerca din nou. | Numai dacă există copia locală. |
| Montaj eșuat · reluare | Încearcă din nou | keep | |
| Montaj eșuat · VO | Implicit | Încearcă din nou montajul cu aceeași filmare. | |
| Cerere locală dispărută | Cererea salvată nu mai există pe telefon. | Nu mai găsesc filmarea. Alege altă filmare. | |
| Fișier local dispărut | Filmarea salvată nu mai există pe telefon. | Nu mai găsesc filmarea. Alege altă filmare. | |
| `pending-clip` · identitate | Invalid pending fan clip identity. | Nu pot continua cu această invitație. Deschide-o din nou. | |
| `pending-clip` · fișier nelocal | The selected video must be a local file. | Filmarea nu e disponibilă pe telefon. Alege o altă filmare. | |
| `pending-clip` · cerere existentă | A pending fan clip already exists for this kit. | Ai deja o filmare în lucru. Redeschide invitația. | |
| `pending-clip` · înregistrare nevalidă | Invalid pending fan clip record. | Nu pot pregăti filmarea. Alege-o din nou. | |
| `pending-clip` · identificator clip | Invalid fan clip id. | Nu pot găsi clipul. Redeschide invitația. | |
| `pending-clip` · identificator cerere | Invalid fan clip request id. | Nu pot relua montajul. Redeschide invitația. | |
| Curățarea fișierului temporar | {eroare nativă} | Nu pot schimba filmarea acum. Încearcă din nou. | |

În [http.ts:157](../../app/src/api/http.ts:157), lipsa fișierului local este tratată ca eroare de rețea. În consecință, ecranul poate spune exact contrariul realității, „Filmarea rămâne pe telefon”. Aici trebuie diferențiată cauza la afișare.

### 3.12. Clipul fanului, salvarea și acordul

[fan/clip/[id].tsx](<../../app/src/app/fan/clip/[id].tsx>) · [clip-file.ts](../../app/src/fan/clip-file.ts) · [app.json](../../app/app.json)

| Unde | Text actual | Text nou | Notă |
|---|---|---|---|
| Bară · titlu nativ | Lipsește | Clipul tău | |
| Bară · încheiere | ‹ Gata | Gata | Fără săgeată de revenire. |
| Bară · VO | Gata | Încheie și revino. | Revine la ecranul de campanii. |
| Verificare acces | Verific codul de acces… | Verific accesul… | |
| Încărcare stare | Se încarcă clipul… | Verific clipul… | |
| Montaj în curs | Montez clipul… | keep | |
| Descărcare MP4 | Se încarcă clipul… | Descarc clipul… | Distinct de salvarea în Poze. |
| `Heading` · titlu | Clipul tău e gata | keep | SHARED · Numai după ce fișierul este disponibil. |
| `Heading` · în timpul descărcării | Clipul tău e gata. | Descarc clipul… | Nu anunța succesul înaintea fișierului local. |
| `ClipPlayer` · VO | Previzualizarea clipului | Clipul tău pe piesa „{titlu}”, în format MP4. | Fără titlu disponibil, „Clipul tău în format MP4.” |
| Etichetă montaj | Montaj asistat de AI | keep | SHARED · Vizibilă și pe clipul fanului. |
| Etichetă imagini generate | Conține imagini generate cu AI | keep | SHARED · Numai pentru conținutul corespunzător. |
| Avertisment | {response.warning} | keep | Furnizat de server. |
| Clip indisponibil | Clipul nu este disponibil. | Nu pot deschide clipul. Încearcă din nou. | |
| `clip-file` și ecran · descărcare eșuată | Nu am putut descărca clipul. Încearcă din nou. | keep | |
| `clip-file` · acces respins | Cod de acces greșit | Acces refuzat. Verifică numele de utilizator și parola. | Același mesaj de acces. |
| Eroare · reluare | Reîncearcă | Încearcă din nou | |
| Eroare · VO reluare | Implicit | Încearcă din nou descărcarea clipului. | |
| Eroare definitivă · acțiune | Refilmează | Filmează din nou | Când filmarea inițială nu mai poate fi folosită. |
| Buton principal | Salvează în galerie | Salvează în Poze | SHARED · Folosește numele aplicației iOS. |
| Buton principal · VO | Implicit | Salvează clipul în aplicația Poze. | |
| Salvare în curs | Se salvează… | Salvez clipul… | |
| Salvare reușită | Salvat în galerie ✓ | Salvat în Poze | Bifa rămâne simbol SF separat. |
| Salvare reușită · VO | Implicit | Clipul a fost salvat în Poze. | Anunț o singură dată. |
| `app.json` · `savePhotosPermission` | Seed salvează clipul tău în galerie. | Seed cere doar permisiunea de a adăuga clipul tău în Poze. | Acces exclusiv pentru adăugare. |
| Acces Poze refuzat | Seed nu are voie să adauge în galerie. Poți porni accesul din Setări. | Seed nu poate salva clipul în Poze. Permite adăugarea în Configurări. | |
| Acces Poze refuzat · buton | Deschide Setările | Deschide Configurări | |
| Acces Poze refuzat · VO | Implicit | Deschide Configurări pentru a permite adăugarea clipului în Poze. | |
| Salvare eșuată | Nu am putut salva clipul. Încearcă din nou. | keep | |
| Partajare | Distribuie | keep | SHARED · Deschide opțiunile native de partajare. |
| Partajare · VO | Implicit | Deschide opțiunile de partajare a clipului. | |
| Partajare indisponibilă | Distribuirea nu e disponibilă pe acest dispozitiv. | Nu pot deschide opțiunile de partajare. Încearcă din nou. | |
| Filmare nouă · cameră | Refilmează | Filmează din nou | |
| Filmare nouă · VO cameră | Implicit | Filmează din nou pe aceeași piesă. | |
| Filmare nouă · selector | Refilmează | Alege altă filmare | Respectă configurația telefonului. |
| Filmare nouă · VO selector | Implicit | Alege o altă filmare pentru aceeași piesă. | |
| Filmare nouă · fără token | Refilmează | Scanează codul QR | Acțiunea reală deschide scannerul. |
| Acord · etichetă | Lipsește | Opțional | Separată de salvare și distribuire. |
| Acord · căsuță | Sunt de acord ca acest clip să apară pe ecranul demo. | Sunt de acord ca acest clip să fie afișat doar pe ecranul demo. | SHARED · Limitează explicit scopul acordului. |
| Acord · VO | Implicit | Acord opțional pentru afișarea acestui clip doar pe ecranul demo. | Starea bifată este anunțată nativ. |
| Acord · eroare | Nu am putut salva acordul. Încearcă din nou. | Nu am putut salva alegerea ta. Încearcă din nou. | Acoperă inclusiv retragerea acordului. |

Apelul actual `requestPermissionsAsync(true)` corespunde intenției de acces doar pentru adăugare. Apple distinge explicit această permisiune de accesul la citirea bibliotecii. [PHAccessLevel.addOnly](https://developer.apple.com/documentation/photos/phaccesslevel/addonly)

**Ordinea recomandată pe ecranul final**

> **Clipul tău e gata**  
>
> [Clipul]
>
> Montaj asistat de AI
>
> **Salvează în Poze**  
> Distribuie  
> Filmează din nou
>
> **Opțional**  
> ☐ Sunt de acord ca acest clip să fie afișat doar pe ecranul demo.

Căsuța rămâne debifată la crearea unui clip nou. Salvarea și distribuirea funcționează independent de acord. După închiderea meniului de partajare nu afișăm „Distribuit” sau „Publicat”.

La eticheta AI a rezultatului, există o diferență de verificat cu W. Ecranul citește acum eticheta kitului artistului, iar [planul video](../../plan/05-video.md:118) precizează că MP4-ul fanului folosește „Montaj asistat de AI”. Eticheta de lângă player trebuie să coincidă cu cea din MP4-ul fanului.

### 3.13. Reguli comune de accesibilitate

[Button.tsx](../../app/src/components/Button.tsx) · [Screen.tsx](../../app/src/components/Screen.tsx) · [ClipPlayer.tsx](../../app/src/components/ClipPlayer.tsx)

| Unde | Text actual | Text nou | Notă |
|---|---|---|---|
| `Button` · etichetă accesibilă | Textul vizibil, implicit | Eticheta VO specifică din tabelul ecranului | Componenta trebuie să accepte `accessibilityLabel`. |
| `Screen` · titlu accesibil | Lipsește | Titlul nativ al ecranului | Evită citirea dublă a antetului. |
| Timp · `0:08–0:16` | Citire automată | De la secunda 8 la secunda 16. | Exemplu de interval. |
| Durată · `1:04` | Citire automată | Un minut și 4 secunde. | |
| Versiune · `v{v}` | v{v} | Versiunea {v}. | |
| Numărătoare · `①` | Caracter Unicode | Fragmentul 1. | |
| Modificare · `X → Y` | Citire automată | Am înlocuit {X} cu {Y}. | Când structura schimbării este cunoscută. |
| Indicator succes · `✓` | Citire automată | Se elimină din VO | Textul exprimă deja succesul. |
| Indicator înregistrare · `●` | Citire automată | Se elimină din VO | |
| Control nativ cu stare | Etichetă și stare repetată | Eticheta acțiunii, plus starea nativă | Pentru selectat, bifat, dezactivat și extins. |
| Eroare | {mesaj} | {mesaj} | Anunță o singură dată mesajul complet. |
| Etichete AI | {ai_label} | keep | SHARED · Etichetele rămân și vizibile, și accesibile. |

### 3.14. Concurs

[Invitație](<../../app/src/app/fan/kit/[token].tsx>) · [Rezultatul clipului](<../../app/src/app/fan/clip/[id].tsx>) · [Concurs](<../../app/src/app/fan/clip/[id]/concurs.tsx>)

| Unde | Text actual | Text nou | Notă |
|---|---|---|---|
| Invitație · card | Lipsește | `{partner_name} · Concurs`<br>`{title}`<br>`Premiu: {reward}`<br>`{rules}`<br>`Până pe {date}` | Data locală, de exemplu „13 dec., 10:00”. |
| Invitație · înscrieri închise | Lipsește | Înscrierile s-au închis. | |
| Rezultat · card fără înscriere | Lipsește | Intră în concurs<br>`Premiu: {reward}` | Apare numai când există o campanie deschisă. |
| Rezultat · buton fără înscriere | Lipsește | Intră în concurs | VO: „Intră în concurs și înscrie postarea ta de pe TikTok.” |
| Rezultat · card înscris | Lipsește | Ești în concurs<br>`{code}`<br>Vezi înscrierea | VO: „Vezi înscrierea ta la concurs.” |
| Rezultat · campanie închisă | Lipsește | Înscrierile s-au închis. | Fără buton. |
| Concurs · titlu nativ | Lipsește | Concurs | Bara nativă, cu revenire standard. |
| Concurs · antet | Lipsește | `{partner_name} · {title}`<br>`Premiu: {reward}`<br>`{rules}`<br>`Până pe {date}` | Omit când kitul nu mai este în memorie. |
| Pasul 1 | Lipsește | Postează clipul pe TikTok | Se marchează cu bifă după înscriere. |
| Pasul 1 · partajare | Lipsește | Postează pe TikTok → Pregătesc clipul… | VO: „Deschide foaia de partajare ca să postezi clipul pe TikTok.” |
| Pasul 1 · explicație | Salvează clipul în Poze, apoi postează-l pe TikTok cu `{hashtag}`. | Alege TikTok în foaia de partajare și lipește hashtagul în descriere.<br>Alege TikTok în foaia de partajare. | A doua variantă apare când campania nu are hashtag. |
| Pasul 1 · eroare de partajare | Lipsește | Nu pot deschide partajarea. Salvează clipul în Poze și postează-l din TikTok. | |
| Pasul 1 · copiere | Lipsește | Copiază `{hashtag}` → Copiat | VO: „Copiază hashtagul `{hashtag}` în clipboard.” / „Hashtagul `{hashtag}` a fost copiat.”; anunț: „`{hashtag}` a fost copiat.” |
| Pasul 2 | Înscrie postarea | Conectează TikTok | Se marchează cu bifă după conectare. |
| Pasul 2 · acord | — | Seed citește doar numele contului și cifrele postării înscrise (vizualizări, like-uri, comentarii, distribuiri). | Textul exact al acordului din plan/03. |
| Pasul 2 · ștergere | — | La finalul evenimentului ștergem contul conectat și înscrierea. | |
| Pasul 2 · buton | Conectează TikTok → Conectez TikTok… | Conectează TikTok → Deschid TikTok… | VO: „Conectează contul tău TikTok pentru a înscrie o postare la concurs.” / „Deschid TikTok ca să conectezi contul tău.” |
| Pasul 2 · conectat | Cont TikTok conectat | Cont conectat: `{display_name}` | |
| Pasul 2 · deconectare | Lipsește | Deconectează contul → Deconectez… | VO: „Deconectează contul TikTok `{display_name}`.” |
| Pasul 2 · confirmare deconectare | Lipsește | Deconectezi contul TikTok?<br>Seed nu mai citește postările contului `{display_name}`. Poți conecta alt cont.<br>Deconectează · Renunță | |
| Pasul 2 · eroare la deconectare | Lipsește | Nu am putut deconecta contul. Încearcă din nou. | |
| Pasul 2 · eroare | — | `{message}` | Mesajul de conectare sau mesajul 409 din listă ori la înscriere. |
| Pasul 3 | Conectează TikTok | Alege postarea | Se marchează cu bifă după înscriere. |
| Pasul 3 · fără cont | — | Conectează întâi contul TikTok. | |
| Listă · încărcare | — | Caut postările tale… | |
| Listă · postare | — | `{title}` / Fără descriere | Titlul are cel mult două rânduri. |
| Listă · detalii | — | `{data și ora}` · `{durata} s` · `{n} vizualizare/vizualizări` | De exemplu „12 dec., 15:20 · 8 s · 128 de vizualizări”. Părțile lipsă se omit. |
| Listă · sugestie | — | Probabil clipul tău | Postarea sugerată pornește selectată. |
| Listă · fără postări | — | Nu găsesc postări pe contul tău. Postează clipul pe TikTok, apoi actualizează lista. | |
| Listă · eroare | — | `{message}` / Nu pot citi postările acum. Încearcă din nou. | Se afișează mesajul serverului când există. |
| Listă · reluare | — | Încearcă din nou | VO: „Încearcă din nou să încarci postările tale de pe TikTok.” |
| Listă · actualizare | — | Actualizează lista | VO: „Actualizează lista postărilor tale de pe TikTok.” |
| Listă · notă | — | Postarea ta, cu numele contului, ajunge la organizatorul concursului. | |
| Rezervă · deschidere | — | Postarea nu apare? Lipește linkul | VO: „Lipește linkul postării de pe TikTok dacă nu apare în listă.” |
| Rezervă · câmp | Lipește linkul postării | Lipește linkul postării | VO: „Linkul postării tale de pe TikTok.” |
| Rezervă · notă | — | Postarea trebuie să fie de pe contul conectat. | |
| Rezervă · validare | Lipește linkul complet al postării. | Lipește linkul complet al postării. | La trimiterea unui link incomplet sau fără HTTPS. |
| Înscriere · buton | Înscrie postarea → Înscriu postarea… | Înscrie postarea → Înscriu postarea… | VO: „Înscrie postarea ta de pe TikTok la concurs.” / „Înscriu postarea ta de pe TikTok.” |
| Înscriere · eroare | — | `{message}` / Ceva nu a mers. Încearcă din nou. | Mesajul serverului apare deasupra butonului. |
| Înscriere · cod | Lipsește | Codul tău de concurs<br>`{code}`<br>Arată codul ca să ridici premiul. | VO: „Codul tău de concurs: `{code}`”. |
| Înscriere · stări | Lipsește | Înscriere trimisă · Postare verificată · Înscriere respinsă · Ai câștigat | Afișate și anunțate prin VoiceOver în funcție de `status`. |
| Înscriere · postare | Lipsește | `{author}`<br>`{title}` | Valorile serverului se afișează ca primite. Titlul are cel mult două rânduri. |
| Cifre · titlu | Lipsește | Cifre din TikTok | |
| Cifre · nemăsurate | Lipsește | Vizualizări: nemăsurate | Apare când cifrele lipsesc. |
| Cifre · valori măsurate | Lipsește | `{n}`<br>Vizualizări · Like-uri · Comentarii · Distribuiri | Câte o valoare și o etichetă în fiecare dintre cele patru casete. |
| Cifre · momentul citirii | Lipsește | Citite din TikTok la `{HH:MM}` | Ora locală a telefonului. |
| Cifre · probă | Lipsește | Date de probă | Apare lângă cifrele de probă din listă și din înscriere. |
| Cifre · actualizare | Lipsește | Actualizează cifrele | VO: „Actualizează cifrele postării înscrise de pe TikTok.” |
| Concurs · acces | Lipsește | Verific accesul… | |
| Concurs · încărcare | Lipsește | Încarc înscrierea… | |
| Concurs · eroare / reluare | Lipsește | `{message}` / Ceva nu a mers. Încearcă din nou. · Încearcă din nou | Mesajele API se afișează ca primite. |
| Concurs · VO reluare | Lipsește | — | „Încearcă din nou încărcarea înscrierii și a cifrelor TikTok.” |
| Concurs · cod invalid | Lipsește | Nu pot deschide înscrierea. Încearcă din nou. | ID invalid. |
| Concurs · stare în lucru | Lipsește | Clipul nu e încă gata. Încearcă din nou. | |
| Concurs · actualizare accesibilă | Lipsește | Cifrele înscrierii au fost actualizate. | Anunț VoiceOver după o citire nouă. |
| Concurs · conectare accesibilă | Lipsește | Cont TikTok conectat. | Anunț VoiceOver după conectare. |

### 3.15. Aplicația partenerului

[index.tsx](../../app/src/app/index.tsx)

| Unde | Text actual | Text nou | Notă |
|---|---|---|---|
| Bară · titlu | Lipsește | `{partner_name}` / Festival | „Festival” apare cât se încarcă lista, când e goală sau când apare o eroare. |
| Bară · VO buton setări | Lipsește | Setări demo | Buton cu simbolul `gearshape`. |
| Etichetă | Lipsește | Simulare · aplicația unui partener | Identifică ecranul ca simulare. |
| Titlu | Lipsește | Campanii cu premii | |
| Card · piesă | Lipsește | `{artist} · {title}` | Titlul piesei vine din kit. |
| Card · titlu | Lipsește | `{title}` | Titlul campaniei. |
| Card · premiu | Lipsește | `Premiu: {reward}` | |
| Card · termen | Lipsește | `Până pe {date}` | Același format ca în invitație. |
| Card · acțiune | Lipsește | Fă-ți clipul | Deschide direct invitația. |
| Card · VO acțiune | Lipsește | Fă-ți clipul pentru campania `{title}`. | Titlul campaniei. |
| Card · campanie încheiată | Lipsește | Înscrierile s-au încheiat. | |
| Verificare acces | Lipsește | Verific accesul… | |
| Încărcare | Lipsește | Încarc campaniile… | |
| Listă goală | Lipsește | Nicio campanie deschisă acum.<br>Dacă ai un cod QR, scanează-l. | |
| Eroare | Lipsește | `{mesaj}` | Se aplică erorile comune. |
| Eroare · 404 | Lipsește | Nu pot încărca campaniile acum. Încearcă din nou. | Tunel oprit sau server fără rută; nu se arată lista goală. |
| Reluare | Lipsește | Încearcă din nou | |
| Scanare | Lipsește | Scanează un cod QR | Deschide scanerul. |
| Subsol | Lipsește | Clipurile se fac cu Seed, în aplicația partenerului. | |

### 3.16. Setări demo

[setari.tsx](../../app/src/app/setari.tsx) · [_layout.tsx](../../app/src/app/_layout.tsx)

Serverul ales și starea conexiunii sunt vizibile în toate build-urile. Comutatorul pentru datele de probă apare doar în dezvoltare.

| Unde | Text actual | Text nou | Notă |
|---|---|---|---|
| Bară · titlu | Lipsește | Setări demo | |
| Verificare acces | Lipsește | Verific accesul… | |
| Verificare conexiune | Verific conexiunea… | keep | Mutat de pe ecranul de pornire. |
| Conexiune reușită | Conectat · {server} · {ora} | keep | Numele serverului ales și ora locală a telefonului. |
| Date locale | Date de probă | keep | |
| Eroare conexiune | {mesaj} | keep | Se aplică erorile comune. |
| Reluare | Încearcă din nou | keep | |
| VO reluare | Încearcă din nou conectarea la server. | keep | |
| Configurare | Server și acces | keep | Deschide ecranul de acces. |
| Comutator DEV | Folosește serverul / Folosește datele de probă | keep | Numește acțiunea disponibilă. |
| VO comutator DEV | Folosește datele de pe server. / Folosește datele de probă. | keep | |
| Rând artist | Lipsește | Ecranele artistului (rezervă) | Deschide „Piesele tale”. |
| VO rând artist | Lipsește | Deschide ecranele artistului, păstrate ca rezervă. | |
| Explicație artist | Lipsește | Partea artistului se folosește din studioul web. | |

## 4. Texte de server recomandate pentru W

Exemplele provin din [lot-half-rendered.json](../../app/src/fixtures/lot-half-rendered.json), [lot-corrected-v2.json](../../app/src/fixtures/lot-corrected-v2.json), [correct-rejected.json](../../app/src/fixtures/correct-rejected.json) și [fan-clip-error.json](../../app/src/fixtures/fan-clip-error.json). Sunt propuneri pentru sursa textelor. Aplicația continuă să afișeze valorile primite.

| Câmp | Text actual | Propunere |
|---|---|---|
| `fragment.reason`, primul fragment | Refrenul începe aici, iar energia piesei urcă. | Versul începe cu „Toată gașca-n mașină”. E o imagine bună pentru primul cadru. |
| `fragment.reason`, al doilea fragment | Aici revine refrenul și se potrivește un cadru de tranziție. | Aici revine refrenul. Poți schimba cadrul chiar la intrare. |
| `changes.summary` | Am schimbat primul cadru conform corecturii. | Am schimbat primul cadru. |
| `changes.changed` | Cadrul 1: fereastra la apus → cana de pe birou | În primul cadru, am înlocuit fereastra la apus cu cana de pe birou. |
| `changes.kept` | Tăieturile și ritmul montajului | Ritmul și momentele în care se schimbă cadrele |
| `rejected.summary` | Corectura nu poate schimba piesa. | Piesa rămâne aceeași. |
| `rejected.reasons` | Poți modifica montajul și textul, dar nu poți înlocui piesa. | Poți schimba imaginile, ordinea cadrelor sau poziția versurilor. |
| `version.message` | Nu am putut exporta clipul. Încearcă din nou. | Nu am putut monta această versiune. Încearcă o altă corectură. |
| `fanClip.message` | Nu am putut monta clipul. Filmarea rămâne pe telefon pentru o nouă încercare. | Nu am putut monta clipul. Încearcă din nou. |
| `plan.texts`, exemplu POV | POV: mai ținem drumul încă puțin | POV: încă o tură cu mașina, până se termină piesa |

Prima explicație din fixture numește refrenul pentru un fragment marcat `vers`. Trebuie corectată și coerența datelor. Exemplul pentru `reason` se folosește numai cu versul respectiv. Nu menționăm creșteri de energie dacă analiza nu a rulat.

Aș păstra exact invitația din [kit-open.json](../../app/src/fixtures/kit-open.json), **„Filmează un obiect care îți amintește de piesă.”** Are o idee, o acțiune și suficient loc pentru ceva personal.

## 5. Întrebări de produs pentru M

1. **La apăsarea „Aprobă”, deschidem direct kitul?** Recomand da. În prezent artistul mai trebuie să apese „Vezi kitul”.
2. **„Gata” poate închide un clip nesalvat fără avertisment?** Recomand o confirmare discretă dacă fanul nu l-a salvat în Poze.
3. **Păstrăm camera frontală la demo?** Recomand doar camera din spate cât timp cerem exclusiv filmarea unui obiect.
4. **Păstrăm „Lot” în interfața artistului?** Recomand să rămână în acțiunea „Generează alt lot” și în măsurători. Pentru navigare este suficient „Clipuri”.
5. **Acceptăm „POV” ca nume de format comun cu W?** Este singura redenumire de format pe care aș prioritiza-o înainte de demo.

Am lucrat exclusiv în regim de consultanță. Nu am modificat fișiere și nu am făcut commit. Textele au fost verificate față de cod, contract și documentația Apple, dar încadrarea efectivă pe telefon, Dynamic Type și pronunția VoiceOver rămân de verificat după implementare.
