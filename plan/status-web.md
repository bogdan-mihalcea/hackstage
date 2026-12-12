# Stare · pista W (web și server)

Actualizat: sâmbătă, 12 dec, 10:40.

## Blocul curent

**10:00–10:45 · Scheletul și contractul** → următorul control: **10:45** (linkul HTTPS cu parolă răspunde în browserul telefonului, pe date mobile; contractul înghețat).

## Făcut

- Proiectul `web/`: Laravel 13 + Inertia 3 + Vue 3 + TypeScript + Tailwind 4 (kitul oficial Vue, fără autentificare, Pest, SQLite local). Testele, `vue-tsc` și `vp check` trec.
- Local, prin Herd: `http://seed.test` (`cd web && herd link seed`).

## În lucru

- Prima pagină (ecranul 1 din `plan/02`) + pagina provizorie `/studio`: implementator, `taskId` — vezi mai jos, după delegare.

## Urmează (din blocul 10:00–10:45, încă nefăcute)

1. `GET /api/ping`: M are nevoie de ea la controlul de la 12:00.
2. Hostingul: link HTTPS stabil, cu HTTP Basic (doi utilizatori). **Așteaptă decizia omului**: ce hosting și ce acces.
3. Baza de date pe hosting: MySQL (local rămâne SQLite până atunci).
4. Piesa, LRC-ul și imaginile autorizate urcate pe server; fișierul fontului Bricolage Grotesque cu licența OFL în repo (pentru GD).
5. Workerii cozii (pot veni după 10:45).

## Bug-uri cunoscute

- `herd parked` se blochează pe acest laptop (prea multe site-uri parcate). `herd link` merge.

## Decizii

- Kitul oficial Vue cu `--no-authentication`: planul nu are conturi Seed, accesul e HTTP Basic la hosting.
- SQLite local la schelet: zero configurare; MySQL când avem hostingul (`plan/03` permite SQLite la nevoie).
- Fără Laravel Boost: ar fi scris fișiere de agent în `web/`, peste regulile din `AGENTS.md`.
- Prima pagină completă e de nivelul 2 în `plan/02`; o facem acum la cererea lui W (decizie de produs a omului).
- Un singur implementator, în checkout-ul comun: un worktree ar cere din nou `composer install` și `npm install`.

## Biblioteci și licențe de declarat la predare (`plan/09`) — de verificat cu `composer licenses` și `package.json`

- Laravel 13, Inertia (Laravel + Vue 3), Wayfinder, Tinker: MIT.
- Vue 3, Vite / Vite+, Tailwind CSS 4, TypeScript (Apache-2.0), clsx, tailwind-merge: MIT, unde nu scrie altfel.
- Pest, Larastan, Pint (doar dezvoltare): MIT.
- Fontul Bricolage Grotesque: OFL 1.1.

## Adresa demo

- Local: `http://seed.test`. Hosting: încă nu există.
