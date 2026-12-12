# 04 · Versurile sincronizate

Versurile sunt coloana vertebrală a produsului. Din ele vin:

- fragmentele, pentru că AI-ul alege rânduri, nu timpi;
- tăieturile, care cad pe începutul unui vers;
- subtitrările Lumină, cuvânt cu cuvânt;
- textul din kitul fanului.

## Nivelul 1: importul LRC

**Importăm LRC-ul furnizat pentru această piesă. Avem dreptul să afișăm versurile în clipurile exportate.**

LRC-ul e îmbunătățit: fiecare rând are timpul lui, iar fiecare cuvânt are `<mm:ss.xx>` în față.

Parserul trebuie să facă patru lucruri:

- **Rândurile** `[mm:ss.xx] text` se citesc ca start + text.
- **Timpii de cuvânt** se iau din `<mm:ss.xx>cuvânt`, dacă există.
- **Etichetele de secțiune** (`[Refren]`, `[Strofă]`) marchează rândurile următoare.
- **Sfârșitul rândului** = minimul dintre rândul următor și ultimul cuvânt + 1,2 s.

Fără timpi pe cuvânt, randarea împarte durata rândului după lungimea cuvintelor (greutate = litere + 2), pe cel mult 85% din rând sau 0,55 s pe cuvânt + 0,2 s.

Ecranul de verificare spune: **„Versuri importate din LRC. Verifică textul și timpii.”**

## Nivelul 2: transcrierea (piesa proprie, fără LRC)

1. **Whisper:**
   - pe Mac, MLX Whisper `large-v3-turbo`, cu timpi pe cuvânt;
   - pe un server Linux, faster-whisper, cu același model;
   - versurile cunoscute, dacă le avem, intră ca `initial_prompt`, ca Whisper să scrie corect cuvintele;
   - golurile de peste 12 s fără text se retranscriu separat (buget total de 120 s).
2. **Potrivirea textului cu ce s-a auzit** (când avem și versurile scrise):
   - asemănare aproximativă pe cuvinte (≥ 0,75, doar cuvinte de cel puțin 3 litere);
   - dacă un rând nu se aude clar, păstrăm timpul din versurile scrise și împărțim cuvintele după lungime.
3. **Corectura AI** a textului (opțional):
   - repară doar diacriticele, greșelile de tastare și cratimele;
   - corectura se acceptă doar dacă rândul are **același număr de cuvinte** și fiecare cuvânt e la distanța Levenshtein ≤ max(1, lungime/4);
   - în interfață apare cipul „✦ Corectat”, cu revenire.

Ecranul de verificare spune „Versurile au fost transcrise din piesă” **doar dacă transcrierea a rulat efectiv**.

## Integrare viitoare, pentru surse autorizate (nivelul 3)

- Linkul piesei (YouTube / Spotify → audio) și căutarea versurilor în LRCLIB (`/api/get`, apoi `/api/search` cu durata în ±4 s).
- Un link public sau accesul la versuri printr-un API **nu** dă drept de descărcare, montaj sau redistribuire. De aceea, în produs vin doar din surse autorizate de casa de discuri. Demo-ul merge cu fișier audio + LRC.

## Reguli pentru rânduri (utile chiar și la nivelul 1)

Ce face Whisper greșit și cum reparăm:

| Problemă | Regula |
|---|---|
| Halucinații la final („Mulțumim pentru vizionare”, „Nu uitați să vă abonați”) | Lista de fraze interzise; segmentul întreg se scoate |
| Bucle (același cuvânt de multe ori) | Un segment cu ≥ 10 cuvinte, în care cel mai frecvent cuvânt e ≥ 50%, se scoate |
| Bucle rapide pe final (același rând în segmente de câteva sutimi) | Peste 9 cuvinte pe secundă = imposibil de cântat; segmentul se scoate |
| Același rând de două ori, suprapus | Dacă începe înainte de finalul rândului anterior + 0,3 s sau vine după peste 6 s de instrumental, apare o singură dată |
| Rând care stă pe ecran sub 1,3 s | Se lipește de următorul, dacă pauza e sub 0,5 s și împreună au cel mult 9 cuvinte |
| Rând prea lung (peste 9 cuvinte) | Se împarte în bucăți egale, tăiate unde respiră cântărețul (pauza cea mai mare, cu bonus la virgulă), cu cel puțin 3 cuvinte pe bucată |
| Frază cântată foarte repede | Rămâne întreagă (până la 14 cuvinte) dacă bucățile ar sta sub 1,3 s pe ecran |

**Refrenul automat:** cel puțin două rânduri la rând care se repetă împreună (≥ 85% asemănare), la peste 10 s distanță.

## Nivelul 3: rap rapid (doar în pitch)

- **Vocea separată:** Demucs `htdemucs --two-stems vocals`. Whisper ascultă doar vocea, așa că textul iese mult mai curat.
- **Aliniere fină pe voce:**
  - aliniere fonetică forțată (MMS_FA din torchaudio), cu textul trecut în litere a–z și cu „*” la capete;
  - fiecare rând se aliniază doar în fereastra lui, de la ultimul cuvânt al rândului anterior + 0,05 s până la începutul rândului următor + 0,8 s;
  - rezultatul se respinge (rândul rămâne pe timpii Whisper) dacă scorul e < 0,25, ordinea e stricată sau începutul trece peste rândul următor;
  - rândurile fără voce (sub 3% din volumul tipic al vocii) se scot.

## Ce verifică artistul

Ecranul „Verifică versurile” (vezi [02-ecrane.md](02-ecrane.md)):
- ascultă fiecare rând;
- corectează textul și timpii (timpii de cuvânt se păstrează dacă rămâne același număr de cuvinte);
- marchează Refren/Strofă și șterge rândurile false.

Mesajul pentru pitch: „artistul verifică versurile într-un minut”. **Nu** promitem transcriere perfectă.
