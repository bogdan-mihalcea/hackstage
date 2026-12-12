# Seed: planul de construcție pentru HackStage 2026

**Provocarea: Content & Production (Conținut și producție).** Dosarul conține ce construim, cum arată fiecare ecran, țintele și programul pe ore.
**Nu conține cod.** Conform Art. 5.2, codul se scrie integral în intervalul oficial; ideile, schițele și cercetarea preliminară sunt permise.
Sursa regulilor: [Regulamentul oficial HackStage, cu Actul adițional nr. 1](https://hackstage.ai/rules), versiunea în română.

**Construim două fețe peste un singur server, în paralel:** studioul web (un coleg, **W**) și aplicația Seed pentru telefon, în React Native (celălalt coleg, **M**). **Demo-ul se face în aplicație, implicit pe două telefoane:** unul al artistului, unul al fanului.

## Pregătirea pentru eveniment

Materialele de lucru sunt ideea, schițele și cercetarea preliminară. În prezentare folosim doar rezultate măsurate la eveniment.

## Ordinea de citire

| Fișier | Ce găsești | Când îl deschizi |
|---|---|---|
| [01-ce-construim.md](01-ce-construim.md) | Produsul pe o pagină, nivelurile de scop, țintele | Înainte de eveniment, cu echipa |
| [02-ecrane.md](02-ecrane.md) | Schițe, conținut, texte și stări pentru ecrane | Când construiești interfața |
| [03-date-si-fluxuri.md](03-date-si-fluxuri.md) | Tabelele, stările, planul de montaj (contractul central), API-ul pentru aplicație (contractul dintre W și M), rutele web, cozile | Sâmbătă, la 10:00 |
| [04-versuri.md](04-versuri.md) | Versurile sincronizate: import LRC, transcriere, reguli de rânduri | Când lucrezi la versuri |
| [05-video.md](05-video.md) | Randarea, formatele, subtitrările „Lumină”, clipul fanului, exportul | Când lucrezi la motorul video |
| [06-ai.md](06-ai.md) | Ce decide AI-ul, ce date primește și cum îl ținem în frâu | Când lucrezi la AI |
| [07-program-pe-ore.md](07-program-pe-ore.md) | Construcția non-stop, oră cu oră, pe două piste (W și M), cu puncte de control și ce tăiem | Tot timpul, pe al doilea ecran |
| [08-demo-si-pitch.md](08-demo-si-pitch.md) | Scenariul de 3 minute în configurația de scenă, rezerva, răspunsuri la întrebări | Duminică dimineață |
| [09-capcane-si-pregatire.md](09-capcane-si-pregatire.md) | Materialele, uneltele pentru mobil, predarea, capcanele cunoscute | Până pe 11 decembrie |
| [10-aplicatia-mobila.md](10-aplicatia-mobila.md) | Aplicația React Native: cine deține ce, stack-ul, filmarea fanului, build-urile, predarea | Când lucrezi la aplicație |

## Reguli care nu se negociază

1. **Codul se scrie în intervalul oficial.** De acasă aducem doar materiale: piesa, versurile, imaginile, conturile și uneltele instalate. Proiectul mobil se creează tot la 10:00, din șablonul public Expo.
2. **O singură piesă, cu drepturi clare**, pentru demo, predare și video-ul de rezervă: varianta simplă e o piesă, o înregistrare, versuri și imagini proprii (vezi [09](09-capcane-si-pregatire.md)).
3. **Conținutul AI se marchează vizibil.** Pe fiecare clip scrie „Montaj asistat de AI” sau, dacă folosim imagini generate, „Conține imagini generate cu AI”. Metadatele MP4 sunt o măsură suplimentară, nu o certificare juridică sau de platformă (Art. 9.2).
4. **Fără voce sau asemănare a unei persoane reale generate cu AI**, fără date personale reale în testele AI. Pilotul din pitch este un scenariu cu un festival, fără nume, logo sau parteneriat anunțat.
5. **Nu declarăm ce n-am măsurat.** Nici postări, nici audiență, nici certificări de platformă.
6. **Aplicația nu poartă secrete.** Cheia AI rămâne pe server, iar parola de acces la demo se tastează pe telefon. Nici ele, nici cheia de semnare nu intră în repository sau în build.

## Criteriile de jurizare (din regulament)

Impact 30% · Funcționalitate 25% · Originalitate 20% · Aplicabilitate 15% · Prezentare 10%.
Funcționalitatea cântărește un sfert: un flux scurt care merge cap-coadă pe telefon bate zece funcții pe jumătate.
