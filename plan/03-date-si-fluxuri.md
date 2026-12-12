# 03 · Date, stări și fluxuri

## Stack

| Ce | Alegere | De reținut |
|---|---|---|
| Backend | Laravel 13, coada în baza de date | 2 workeri: unul doar pe `priority`, al doilea pe `priority,default`; timpii de expirare sunt la „Joburile” |
| Studioul web | Inertia + Vue 3 + TypeScript, Tailwind 4 | SSR opțional; pagini puține |
| Aplicația mobilă | React Native cu Expo + TypeScript, în dosarul `app/` | Același repository; demo-ul se face în ea (vezi [10](10-aplicatia-mobila.md)) |
| API pentru aplicație | Rute JSON sub `/api`, în Laravel | Subțiri, peste aceleași acțiuni și joburi ca paginile Inertia; le scrie W |
| Baza de date | MySQL (SQLite merge la nevoie) | |
| Video | FFmpeg 6.1+ | Poate să nu aibă libass: versurile se desenează ca PNG-uri |
| Imagini pentru texte | GD din PHP, la scară dublă | Fontul Bricolage Grotesque, adus ca fișier (licență OFL, declarată) |
| AI text | Claude (cheie API); rezervă: un „AI simulat” cu reguli | Demo-ul merge și fără rețea spre AI; interfața spune care a rulat |
| Telefon | Aplicația vorbește doar cu serverul, prin HTTPS | **Link stabil pe hosting cu HTTPS**, folosit și la predare; un tunel de pe laptop doar în timpul construcției. Camera din browser (invitația de nivelul 2) cere și ea HTTPS |

## Tabelele (minimul pentru nivelul 1 și 2)

**songs**
- `title`, `artist`, `audio_path`, `duration`;
- `lyrics` (JSON, vezi mai jos), `lyrics_source` (`lrc` | `whisper`), ca ecranul de verificare să spună corect de unde vin versurile;
- `status`, `prep_step`, `error`;
- `hook` (JSON, detectorul de refren; nivelul 2);
- `batch_id`: lotul curent;
- `is_demo`: piesa demo obișnuită, pe care lucrează repetițiile și evaluatorii;
- `is_stage`: copia echipei, făcută doar pentru pitch (vezi „Acces la demonstrație”).

**batches** (loturile)
- `song_id`, `number`;
- `ai_mode` (cine a ales fragmentele: claude / simulat);
- `started_at`, `first_clip_ready_at`, `ready_at`: timpii lotului, măsurați la generare.
- „Generează alt lot” face un lot nou. Loturile vechi și kiturile lor rămân valabile.

**footages** (imaginile încărcate)
- `song_id`, `label` (ce se vede, în română: „cana de pe birou”);
- `path`, `thumb_path`, `duration`, `width`, `height`;
- `hdr`, `warning`;
- `origin` (`upload` | `ai_image`): un `ai_image` schimbă eticheta clipului în „Conține imagini generate cu AI”.

**fragments**
- `batch_id`, `song_id`, `position`, `author` (`ai` | `label`);
- `kind` (`vers` | `refren`), `start`, `end`, `line_ids` (JSON);
- `reason` (de ce l-a ales AI-ul), `fan_prompt` (invitația pentru fani).

**variants**
- `song_id`, `fragment_id`, `format` (`pov` | `mesaj` | `tranzitie`);
- `status` (`propus` | `aprobat` | `exclus`), `approved_version_id`;
- `kit_scans` (doar deschiderile prin QR), `kit_downloads`;
- `kit_share_taps` (apăsări pe Distribuie, **nu** postări).

**versions**
- `variant_id`, `number`, `parent_id`;
- `plan` (JSON, contractul central), `instruction` (corectura în cuvinte), `changes` (JSON);
- `render_status` (`in_coada` | `randare` | `gata` | `eroare`), `output_path`, `poster_path`, `render_ms`;
- `checks` (opțional: cele 13 verificări tehnice proprii ale exportului, cu rezultatul fiecăreia; gol dacă verificările nu sunt construite), `error`, `approved_at`;
- `kit_token` (10 caractere, unic): se emite la aprobare și rămâne legat de **această** versiune. Dacă artistul aprobă altă versiune, apare un token nou, iar cel vechi deschide în continuare versiunea lui.

**fan_clips**
- `variant_id`, `version_id`;
- `kit_open_id`: deschiderea de kit din care vine clipul (ține locul sesiunii);
- `upload_path`, `options` (JSON: stil, mărime, poziția versurilor);
- `source` (`camera` | `fisier`), `client_duration_ms`, `audio_offset_ms`: ce trimite aplicația odată cu filmarea;
- `output_path`, `poster_path`, `status` (`in_coada` | `randare` | `gata` | `eroare`), `error`, `warning`, `render_ms`;
- `display_consent_at`: bifa „Sunt de acord ca acest clip să apară pe ecranul demo”, implicit goală.
- Fără @ de rețea socială și fără cont.

**kit_opens** (deschiderile de kit)
- `version_id`, `key_hash`, `source` (`aplicatie` | `browser`), `entry` (`qr` | `buton` | `link`).
- Cheia de fan o face aplicația, la întâmplare, înainte de prima cerere, și o păstrează pe telefon. Serverul ține doar hash-ul, unic pe versiune.
- O cheie nouă numără o **deschidere de kit**. Aceeași cheie trimisă din nou nu mai numără una, deci un răspuns pierdut nu strică nimic.
- **„Scanări” sunt doar deschiderile cu `entry` = `qr`.** Butonul „Deschide kitul pe acest telefon” și linkul copiat se numără ca deschideri, nu ca scanări.
- Nu păstrăm identificatori de dispozitiv.

**api_requests** (cererile repetabile)
- `key` (unic; e `request_id`-ul trimis de aplicație), `route`, `body_hash`, `status` (`in_lucru` | `gata`), `response` (JSON).
- Rândul se rezervă înainte de apelul AI sau de job (vezi „Cererile repetate”).

**Acces la demonstrație:** protejăm instanța HTTPS cu parolă la nivel de hosting (HTTP Basic), inclusiv rutele `/api`, rutele kitului, uploadurile și fișierele media. Nu creăm conturi Seed pentru fani. Pe telefoanele de demo, accesul se tastează o dată în aplicație, înainte de pitch; parola nu apare în QR, pe proiector, în repo sau în build. La predare comunicăm accesul în privat juriului și organizatorului, astfel încât să poată repeta inclusiv filmarea și exportul.

**Doi utilizatori de hosting:** unul al echipei și unul al evaluatorilor. Serverul știe cine a făcut cererea din numele de utilizator.

- **Înregistrarea de scenă** (`is_stage`) nu apare în listele evaluatorilor, nici în aplicație, nici pe web.
- Lotul, corecturile și aprobările ei se pot schimba doar cu utilizatorul echipei.
- **Test:** cu utilizatorul evaluatorilor, piesa obișnuită se poate edita, iar cea de scenă nu se vede și nu se poate schimba.

## Versurile piesei (`songs.lyrics`)

O listă de rânduri. Fiecare rând are:

- `id`: stabil, de forma `L1`, `L2`…;
- `start`, `end`: în secunde;
- `text`;
- `section`: `refren` | `strofa` | …;
- `words`: opțional, lista de perechi [cuvânt, secunda la care începe];
- `fixed_from`: opțional, textul dinainte de corectura AI.

Regulă: `end` = minimul dintre începutul rândului următor și ultimul cuvânt + 1,2 s (dar cel puțin start + 0,5 s). Astfel un vers nu rămâne pe ecran peste instrumental.

## Stările piesei

`nou` → `pregatire` (pași: `import` → `transcriere` doar fără LRC → `refren`) → **`versuri`** (artistul verifică) → `analiza` (AI-ul alege) → `gata` (lotul există; clipurile se randează în fundal). La orice eroare: `eroare` + mesajul.

La nivelul 1, pasul `refren` citește secțiunile marcate în LRC sau în studio. Detectorul de energie e la nivelul 2 și e opțional.

Interfața urmărește starea cu polling la 1–2 s cât piesa e în lucru.

## Planul de montaj: contractul central

AI-ul **nu** scrie timpi și nici comenzi FFmpeg. Alege conținutul (ce cadre, ce texte), iar codul calculează timpii. Planul e singurul lucru pe care îl citește motorul video, deci corectura modifică doar planul.

Exemplu de plan (un clip POV de 8 s, după corectura artistului):

```json
{
  "format": "pov",
  "fragment": { "start": 8, "end": 16 },
  "duration": 8,
  "accent": null,
  "ai_label": "Montaj asistat de AI",
  "shots": [
    { "id": "c1", "footage_id": 118, "label": "cana de pe birou",     "in": 1, "start": 0,   "duration": 3,   "chosen_by": "artist" },
    { "id": "c2", "footage_id": 114, "label": "fereastra la apus",    "in": 1, "start": 3,   "duration": 2.5, "chosen_by": "ai" },
    { "id": "c3", "footage_id": 116, "label": "luminițe pe perete",   "in": 1, "start": 5.5, "duration": 2.5, "chosen_by": "ai" }
  ],
  "texts": [
    { "id": "t1", "role": "pov",  "text": "POV: am plecat fără să spunem cuiva", "start": 0, "end": 3, "position": "sus", "chosen_by": "ai" },
    { "id": "t2", "role": "vers", "text": "Toată gașca-n mașină, geamurile jos", "line_id": "L2", "start": 0, "end": 4, "position": "jos", "chosen_by": "ai",
      "words": [["Toată", 0.0], ["gașca-n", 0.4], ["mașină,", 0.9], ["geamurile", 1.6], ["jos", 2.3]] }
  ]
}
```

- `in`: de unde începe cadrul în filmare.
- `start`: momentul din clip.
- La exportul fanului folosim fragmentul audio și versurile versiunii aprobate; toată imaginea este filmarea fanului (vezi [05](05-video.md)).
- `chosen_by`: colorează „ales de tine” (lime) și „ales de AI” (violet).
- Timpii din `words` sunt mutați în timpul clipului.
- **Versurile din plan sunt o copie.** Dacă versurile piesei se schimbă după ce există clipuri, planurile primesc versiuni noi cu versurile de acum (eticheta „versuri noi”). Altfel clipurile rămân cu textul vechi.
- **`lyrics`** (nu apare în exemplul de mai sus): copia rândurilor fragmentului, cu timpi relativi la clip și cu `words`. E prezentă în orice plan, și atunci când formatul nu arată versuri, cum e „Mesaj netrimis”. Din ea își ia kitul versurile, deci un kit deschis nu se schimbă dacă piesa e editată mai târziu.

`changes` pe o versiune:
- `author` (`ai` | `artist`), `mode`, `summary`;
- `mode` spune cine a interpretat corectura (claude / simulat). E separat de `ai_mode` al lotului, care spune cine a ales fragmentele;
- `changed`: de exemplu „Cadrul 1: fereastra la apus → cana de pe birou”;
- `kept`: ce a rămas neatins, de exemplu „Tăieturile și ritmul montajului”;
- `rejected`: ce nu s-a putut, cu motivul.

## API-ul pentru aplicație: contractul dintre W și M

Îl înghețăm împreună până la 10:45. După aceea, orice schimbare se anunță și intră în același commit cu fixture-ul ei.

**Accesul:**

- Hostingul cere HTTP Basic peste HTTPS, pe tot: `/api`, pagini și fișiere media.
- Cererile fanului poartă în plus antetul `X-Fan-Key`.
- Aplicația trimite parola și cheia **numai** originii configurate în build. Din QR ia tokenul doar dacă adresa e a serverului Seed cunoscut; altfel refuză codul.
- Un 401 de la hosting poate veni ca HTML, nu ca JSON. Aplicația îl arată ca „Cod de acces greșit”.
- Starea, acordul, MP4-ul, posterul și descărcarea unui clip de fan privat se dau doar cheii care l-a creat, inclusiv la cererile `Range`.
- Adresele media ale fanului sunt semnate și temporare. Când una expiră, aplicația recitește starea și primește alta. Semnătura nu ține locul parolei de hosting: playerul trimite și antetul de acces.
- **Test de acceptare:** cu aceeași parolă de hosting, telefonul B nu poate vedea clipul privat al telefonului A.

**Reguli:**

- Rutele stau sub `/api`, fără cookie-uri și fără CSRF. Paginile web își păstrează sesiunea și CSRF-ul.
- Rutele JSON sunt subțiri: cheamă aceleași acțiuni și joburi ca paginile Inertia. Nu există o a doua logică.
- ID-urile sunt stabile. Timpii sunt în secunde. Versurile kitului au timpii relativi la începutul fragmentului. Datele calendaristice sunt în ISO 8601.
- Adresele media sunt absolute, pe HTTPS, și rămân `null` până când fișierul există.
- Versiunile și clipurile fanilor au aceleași stări: `in_coada`, `randare`, `gata`, `eroare`. Ultimele două sunt finale, iar `eroare` vine cu un `message`.
- Piesa `gata` înseamnă că lotul există; fiecare MP4 are starea lui.
- Erorile vin cu un `message` în română, gata de afișat. O corectură respinsă nu e eroare: vine cu `rejected`.
- Cine a lucrat se spune separat: `ai_mode` pe lot (alegerea fragmentelor) și `changes.mode` pe fiecare versiune (corectura).
- **Polling:** la 2 s, cât vreo versiune sau vreun clip de fan e `in_coada` sau `randare`, chiar dacă piesa e deja `gata`. Se oprește când aplicația trece în fundal și reia, cu o recitire, la revenirea în prim-plan.

**Cererile repetate** (rețeaua mobilă repetă cereri):

- `generate`, `correct` și `fan-clips` poartă `request_id`, un UUID făcut de aplicație. Serverul rezervă cererea în `api_requests` înainte de AI sau de job.
- Aceeași cheie cu același conținut întoarce același rezultat, inclusiv o respingere. Aceeași cheie cu alt conținut întoarce 409.
- **Cât cererea e încă în lucru,** aceeași cheie întoarce „în lucru” și `request_id`. ID-ul lotului, al versiunii sau al clipului vine doar dacă există deja: la o corectură, cât AI-ul încă decide, nu există nicio versiune.
- Aplicația păstrează cererea pe telefon și o retrimite cu aceeași cheie până primește ID-ul sau respingerea.
- **După o întrerupere** (aplicație închisă, rețea căzută), aplicația retrimite cererea cu aceeași cheie și primește fie rezultatul, fie starea „în lucru”.
- `generate`: un răspuns pierdut și retrimis întoarce același `batch_id`, chiar dacă lotul s-a terminat între timp. Un lot nou, cerut intenționat, are o cheie nouă.
- `fan-clips` deosebește două reluări:
  - **reluarea trimiterii** (rețeaua a căzut): aceeași cheie, același fișier, un singur clip;
  - **„Încearcă din nou” după o randare eșuată** (starea `eroare`): cheie nouă, cu fișierul păstrat pe telefon. Fanul nu filmează din nou.
- `open` se poate repeta datorită cheii de fan făcute de aplicație.

**Rutele de nivel 1:**

| Metodă | Cale | Ce face |
|---|---|---|
| GET | `/api/ping` | Răspuns scurt, pentru controlul de la 12:00 |
| GET | `/api/songs` | Piesele, cu stare. `is_demo` identifică piesa demo obișnuită, iar `is_stage` copia echipei, pe care evaluatorii nu o primesc în listă |
| GET | `/api/songs/{id}/lot` | Lotul curent: tot ce arată ecranul lotului (vezi mai jos) |
| POST | `/api/songs/{id}/generate` | „Generează alt lot”, cu `request_id` → `batch_id` |
| POST | `/api/variants/{id}/correct` | `instruction`, `base_version_id`, `request_id` → versiune nouă, în coadă, sau `rejected` cu explicația |
| POST | `/api/variants/{id}/approve` | `version_id` spus explicit, deja randată → kitul acelei versiuni (`token`, `url`) |
| POST | `/api/k/{token}/open` | Deschide kitul, cu `X-Fan-Key` și cu `entry` (`qr` \| `buton` \| `link`). Întoarce kitul versiunii de care e legat tokenul |
| POST | `/api/k/{token}/fan-clips` | Multipart: filmarea și câmpurile de mai jos → clipul fanului, în coadă |
| GET | `/api/fan-clips/{id}` | Starea, adresele media, avertismentul |
| PUT | `/api/fan-clips/{id}/consent` | Bifa pentru ecranul demo, pusă sau retrasă |

**Nivelul 2:** `exclude` și `restore`; `POST /api/fan-clips/{id}/saved` (o salvare în galerie se numără ca descărcare); `POST /api/k/{token}/share`; manifestul de sprite-uri pentru stilurile de versuri.

**Ce întoarce `lot`:**

- piesa: `id`, `title`, `artist`, `status`;
- lotul: `batch_id`, `number`, `ai_mode`, `started_at`, `first_clip_ready_at`, `ready_at`;
- fragmentele: `id`, `position`, `kind`, `start`, `end`, `reason`, `fan_prompt`;
- variantele:
  - `id`, `fragment_id`, `format`, `status`, `approved_version_id`;
  - `corrections_count` și `correction_seconds` (de la prima cerere de corectură la aprobare), calculate de server;
  - `kit` (`token`, `url`) al versiunii aprobate, dacă există;
- toate versiunile fiecărei variante:
  - `id`, `number`, `parent_id`, `author`;
  - `render_status`, `render_ms`, `video_url`, `poster_url`;
  - `checks`: câte verificări au trecut din câte au rulat, sau `null` dacă verificările nu sunt construite. Cipul „Export 13/13” apare doar la 13 rulate și 13 trecute;
  - `changes`: `summary`, `mode`, `changed`, `kept`, `rejected`;
  - `plan`, pentru tabelul „Compoziția”;
  - `suggestions`: cipurile de corectură, făcute pe server din plan.

**Ce întoarce `open`:**

- `version_id`: versiunea de care e legat tokenul;
- titlul și artistul, `fan_prompt`, durata clipului aprobat;
- limitele filmării: minimum 3 s, maximum cel mai mic dintre 8 s și durata fragmentului;
- `audio_url`: fragmentul aprobat, **fără** cele 3 s de liniște (liniștea e doar pentru browser);
- `lyrics`: copia din planul versiunii aprobate (`plan.lyrics`), prezentă și la „Mesaj netrimis”;
- `clip`: `video_url` și `poster_url` ale versiunii aprobate;
- `layout`: cifrele de așezare a versurilor pe ecran, ca aplicația să nu aibă constante proprii.

**Câmpurile din `fan-clips`:** `video` (fișierul), `duration_ms`, `audio_offset_ms`, `source` (`camera` | `fisier`), `request_id`. La nivelul 2 se adaugă `options` (stil, mărime, poziție).

- Clipul rămâne legat de deschiderea de kit din care vine și de versiunea ei.
- O filmare sub 3 s e respinsă, cu mesaj.
- O filmare mai lungă decât limita e tăiată la primele secunde, până la limită.

**Fixture-urile** le scrie M la eveniment, din listele de mai sus (vezi [10](10-aplicatia-mobila.md)).

## Rutele web

| Metodă | Cale | Ce face |
|---|---|---|
| GET | `/` | Prima pagină |
| GET | `/studio` | Piesele + formularul de piesă nouă |
| POST | `/songs` | Piesă nouă (audio + LRC + imagini) → pornește pregătirea |
| POST | `/songs/demo` | Piesa demo (proprie), direct la lot |
| GET | `/songs/{id}` | Pagina piesei: verificarea versurilor. După generare, la nivelul 1 arată doar starea lotului și „Continuă în aplicația Seed”; lotul pe web e la nivelul 2 |
| POST | `/songs/{id}/lyrics` | Salvează corecturile la versuri (doar în starea `versuri`) |
| POST | `/songs/{id}/generate` | Pornește lotul (sau „Generează alt lot”) |
| POST | `/variants/{id}/correct` | Corectura în cuvinte → versiune nouă (pe web la nivelul 2; la nivelul 1, doar prin `/api`) |
| POST | `/variants/{id}/approve` | Aprobă o versiune randată → `kit_token` (pe web la nivelul 2) |
| POST | `/variants/{id}/exclude`, `/restore` | Scoate sau readuce în lot (nivelul 2) |
| GET | `/songs/{id}/result` | Rezultatul (nivelul 2) |
| GET | `/songs/{id}/wall` | Zidul live, doar cu clipurile cu acord (nivelul 2) |
| GET | `/k/{token}` | La nivelul 1, o pagină scurtă: „Kitul se deschide în aplicația Seed”. La nivelul 2, invitația din browser, obligatorie la predare dacă APK-ul complet nu trece testul de instalare. O vizită din browser se notează ca deschidere de kit, o dată pe sesiune: cu `entry` = `qr` doar dacă adresa poartă semnul din QR, altfel `link` |
| GET | `/k/{token}/audio?lead=1` | Piesa pentru căști, cu 3 s de liniște în față (invitația din browser, nivelul 2) |
| POST | `/k/{token}` | Filmarea fanului + opțiunile → clipul lui (invitația din browser, nivelul 2) |
| GET | `/k/{token}/clips/{clip}/download` | Descărcarea (numărată; nivelul 2) |
| POST | `/k/{token}/clips/{clip}/consent` | Bifa pentru ecranul demo (se poate și retrage; nivelul 2) |
| POST | `/k/{token}/share` | Numără o apăsare pe Distribuie (nivelul 2) |
| GET | `/media/{path}` | Servește fișierele cu acces la demo și cu `Range` pentru iOS. Un clip de fan privat rămâne accesibil doar cheii de fan sau sesiunii care l-a creat; aceeași regulă se aplică posterului și descărcării. |

QR-ul kitului poartă `/k/{token}?e=qr`, iar „Copiază linkul” oferă `/k/{token}`, fără semn. Aplicația citește tokenul din adresă, iar browserul deschide pagina de mai sus.

## Joburile (cozile)

| Job | Când | Coada | Ce face |
|---|---|---|---|
| PrepareSong | după încărcare | `default` | audio + LRC (sau transcriere) → secțiunile marcate (detectorul de refren, doar la nivelul 2) → starea `versuri` |
| GenerateBatch | „Versurile sunt bune” sau „Generează alt lot” | `priority` | AI-ul alege fragmentele → 6 planuri → 6 RenderVersion |
| RenderVersion | fiecare versiune | `priority` pentru primul clip din lot și pentru corecturi; `default` pentru restul lotului | planul → MP4 + poster; cele 13 verificări tehnice, doar dacă sunt construite |
| RenderFanClip | trimiterea fanului | `priority` | filmarea → MP4 normalizat cu piesa și versurile |

Primul RenderVersion din lot merge pe `priority`, ca pe ecran să apară repede ceva. Un worker ascultă doar `priority`, deci o corectură sau un clip de fan nu așteaptă în spatele lotului, nici în timpul pitch-ului. Duratele se măsoară la eveniment.

**Timpii de expirare** (valori de pornire, de ajustat după măsurători):

- apelul AI: 60 s la alegerea fragmentelor și 20 s la corectură; un proces FFmpeg: 120 s; un job: 180 s, cu o singură încercare;
- dacă apelul de corectură nu răspunde la timp, lucrează rezerva bazată pe reguli, iar versiunea e marcată „AI simulat”;
- workerul: 900 s; `retry_after` al cozii stă peste timpul workerului, cu marjă (de exemplu 960 s). Altfel coada reia un job care încă rulează și apar randări duble;
- un job eșuat lasă starea finală `eroare`, cu mesaj, vizibilă pe telefon. Nimic nu rămâne „în lucru” la nesfârșit.

## Împărțirea serverului (de la sâmbătă, 14:45)

Hotărâtă de M, cu mandat de la echipă: aplicația e gata pe date de probă, așa că pista M lucrează și în `web/`, pe fișiere separate de ale lui W.

- **W (partea artistului):** piesa, LRC-ul, footages, fragmentele, variantele, versiunile, motorul video, lotul, corectura, aprobarea și `versions.kit_token`, plus studioul. Rutele lor din tabelul de mai sus nu se schimbă.
- **M (tot ce vine după token):** tabelele `kits`, `kit_opens`, `fan_clips`, `campaigns` și `campaign_entries`; jobul RenderFanClip; rutele `/api/k/…` și `/api/fan-clips/…`; paginile `/k/{token}`; campaniile cu premii; rezultatul și zidul. Fișierele lui M stau în `web/app/Kits/`, `web/app/Campaigns/`, `web/routes/kits.php` (inclus la finalul `api.php` și `web.php`), `web/resources/js/pages/kit/` și `web/resources/js/pages/campaigns/`. Fontul Bricolage Grotesque (TTF + OFL) intră în `web/resources/fonts/`.
- **Legătura e o singură funcție.** La aprobare, W generează tokenul ca până acum și cheamă `App\Kits\IssueKit::run(...)` cu: `token`, `version_id`, `title`, `artist`, `fan_prompt`, `song_audio_path` (fișierul piesei), `fragment_start`, `fragment_end` (secunde), `lyrics` (`plan.lyrics`), `clip_video_path`, `clip_poster_path` (MP4-ul și posterul aprobate) și `ai_label`. M taie fragmentul audio (loudnorm, ca în [05](05-video.md)) și păstrează o copie fixă a kitului în `kits`, deci kitul nu se schimbă dacă piesa e editată.
- **Diferențe față de tabelele de mai sus:** `kit_opens` și `fan_clips` se leagă de `kit_id`, iar `version_id` se copiază din kit. Cererile repetate la `fan-clips` folosesc o coloană unică `fan_clips.request_id` și hash-ul conținutului, nu tabela `api_requests`. Numărătorile kitului (scanări, descărcări, distribuiri) se calculează din `kit_opens` și din evenimentele clipurilor, nu din coloanele de pe `variants`.
- **Clipul fanului folosește întâi un compozitor simplu al lui M:** filmarea normalizată, fragmentul, versurile pe rând și eticheta AI, cu aceeași ieșire ca în [05](05-video.md). Trece pe motorul lui W (planul cu un singur cadru) când motorul există, dacă rămâne timp.
- Până există aprobarea lui W, comanda `php artisan seed:demo-kit` face un kit de probă, cu audio sintetic și versurile fixture-ului, ca aplicația să meargă pe server la drumul fanului.

## Campaniile cu premii (pista M, de la sâmbătă, 14:45)

**Pentru ce:** un partener (festivalul, casa de discuri sau un brand) pune o campanie peste un kit aprobat: „Fă-ți clipul pe piesa X, postează-l și poți câștiga …”. În produs, campania apare pe pagina artistului din aplicația partenerului, ca link sau webview spre kit. În demo, partenerul e fictiv („Festival demo”), fără numele sau logoul unui festival real.

**Tabelele:**

- `campaigns`: `kit_id`, `partner_name`, `title`, `reward` (de exemplu „2 abonamente de 3 zile”), `rules` (scurt), `hashtag`, `ends_at`, `winners_count`, `status` (`activa` | `inchisa`).
- `campaign_entries`: `campaign_id`, `fan_clip_id` (unic), `post_url` (linkul postării de pe TikTok sau Instagram), `platform` (`tiktok` | `instagram` | `alta`), `code` (codul de concurs al fanului, de forma `7KQ-4P2`), `status` (`trimisa` | `valida` | `respinsa` | `castigatoare`), `reviewed_at`.
- **Fără cont și fără date de contact.** Fanul primește codul în aplicație și îl arată ca să-și ridice premiul. Linkul postării conține numele contului, deci se trimite doar la înscriere, cu textul: „Linkul postării tale, cu numele contului, ajunge la organizatorul concursului.” La finalul evenimentului îl ștergem, împreună cu celelalte date ale fanilor.
- **Nu declarăm postări verificate automat.** Organizatorul deschide linkul și validează înscrierea de mână. Previzualizarea prin oEmbed e opțională.

**API-ul (adăugat; rutele existente nu se schimbă):**

- `open` întoarce în plus `campaign`: `null` sau `{ id, partner_name, title, reward, rules, hashtag, ends_at, entry_open }`.
- `GET /api/fan-clips/{id}` întoarce în plus `entry`: `null` sau `{ code, status }`.
- `POST /api/fan-clips/{id}/entry`, cu `X-Fan-Key` și `{ post_url }` → `{ code, status, campaign_id }`. Fiecare clip are o singură înscriere; trimisă din nou, întoarce aceeași înscriere și poate schimba linkul doar cât e `trimisa`.
- Nivelul 2 din tabelul de mai sus devine nivelul 1 pentru M: `POST /api/fan-clips/{id}/saved` (salvarea în galerie se numără ca descărcare) și `POST /api/k/{token}/share`.

**Web (pentru echipă, în spatele accesului la demo):**

- `GET /campaigns/{id}`: pagina organizatorului. Arată premiul, termenul și drumul prin kit cu cifre măsurate: Deschideri (din care scanări) → Filmări trimise → Clipuri gata → Salvate → Înscrieri → Validate → Câștigători. Lista înscrierilor are posterul clipului (doar cu acordul de afișare; altfel „Clip privat”), linkul postării și butoanele Validează, Respinge și Câștigător. Butonul „Trage la sorți” alege dintre înscrierile validate.
- `POST /kits/{token}/campaign`: creează campania unui kit.
- `/k/{token}` (invitația din browser) arată campania deasupra kitului.

## Ce intră în repository și ce nu

- **Un singur repository (monorepo):** aplicația Laravel în `web/`, aplicația mobilă în `app/`, planul în `plan/`.
- **Intră:** codul scris la eveniment, migrațiile, fixture-urile, un README cu instalarea și cu pașii de build pentru Android și iOS, lista de biblioteci și licențe (web și mobil), piesa și imaginile proprii ale demo-ului (dacă avem dreptul să le redistribuim).
- **Nu intră:** fișierele generate (MP4, postere, filmările fanilor, APK-ul și celelalte build-uri), cheile API (`.env`), cheia de semnare a aplicației, parola de acces la demo, materialele sau accesele confidențiale primite de la organizator ori parteneri. Vezi predarea în [09-capcane-si-pregatire.md](09-capcane-si-pregatire.md).
- La finalul evenimentului ștergem de pe server filmările de test ale kitului, exporturile lor, posterele și înregistrările `fan_clips` aferente. Prototipul rămâne funcțional pe piesa și imaginile autorizate. Înregistrarea demonstrativă predată se face separat, cu obiectul filmat de echipă și materiale autorizate pentru păstrare și promovare.
