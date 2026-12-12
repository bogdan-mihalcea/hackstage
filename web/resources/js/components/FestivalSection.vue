<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Sticker from '@/components/Sticker.vue';

const wallImages = [
    'fan-1.webp',
    'fan-2.webp',
    'fan-3.webp',
    'fan-4.webp',
    'clip-tranzitie.webp',
    null,
];
const qrCells = Array.from({ length: 21 * 21 }, (_, index) => {
    const row = Math.floor(index / 21);
    const col = index % 21;
    for (const [top, left] of [
        [0, 0],
        [0, 14],
        [14, 0],
    ]) {
        const r = row - top;
        const c = col - left;
        if (r >= 0 && r < 7 && c >= 0 && c < 7) {
            return (
                r === 0 ||
                r === 6 ||
                c === 0 ||
                c === 6 ||
                (r >= 2 && r <= 4 && c >= 2 && c <= 4)
            );
        }
    }
    return (row * 17 + col * 13 + row * col) % 5 < 2;
});
const confetti = Array.from({ length: 24 }, (_, index) => ({
    angle: index * 15,
    distance: 36 + (index % 4) * 12,
    color: ['bg-fan', 'bg-fan', 'bg-ai', 'bg-artist'][index % 4],
}));
const root = ref<HTMLElement | null>(null);
let mm: gsap.MatchMedia | undefined;

onMounted(() => {
    gsap.registerPlugin(ScrollTrigger);
    mm = gsap.matchMedia(root.value ?? undefined);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
        const section = root.value;
        if (!section) return;
        const image = section.querySelector<HTMLElement>('.festival-image');
        const lines = section.querySelectorAll<HTMLElement>('.festival-line');
        const tiles = section.querySelectorAll<HTMLElement>('.wall-tile');
        const qr = section.querySelector<HTMLElement>('.festival-qr');
        const pieces =
            section.querySelectorAll<HTMLElement>('.festival-confetti');
        const burst = () => {
            const lastTile = tiles[tiles.length - 1];
            if (!lastTile) return;
            const bounds = section.getBoundingClientRect();
            const target = lastTile.getBoundingClientRect();
            pieces.forEach((piece, index) => {
                piece.style.left = `${target.left + target.width / 2 - bounds.left}px`;
                piece.style.top = `${target.top + target.height / 2 - bounds.top}px`;
                gsap.fromTo(
                    piece,
                    { x: 0, y: 0, rotation: 0, autoAlpha: 1 },
                    {
                        x:
                            Math.cos((index * Math.PI) / 12) *
                            (36 + (index % 4) * 12),
                        y:
                            Math.sin((index * Math.PI) / 12) *
                            (36 + (index % 4) * 12),
                        rotation: index % 2 ? 120 : -120,
                        autoAlpha: 0,
                        duration: 0.7,
                        ease: 'power2.out',
                        delay: index * 0.012,
                    },
                );
            });
        };
        if (image)
            gsap.fromTo(
                image,
                { yPercent: -6, scale: 1.15 },
                {
                    yPercent: 6,
                    scale: 1.15,
                    ease: 'none',
                    scrollTrigger: {
                        trigger: section,
                        start: 'top bottom',
                        end: 'bottom top',
                        scrub: true,
                    },
                },
            );
        if (lines.length)
            gsap.fromTo(
                lines,
                { yPercent: 105 },
                {
                    yPercent: 0,
                    duration: 0.8,
                    stagger: 0.12,
                    ease: 'power3.out',
                    scrollTrigger: {
                        trigger: section,
                        start: 'top 75%',
                        toggleActions: 'play none none reverse',
                    },
                },
            );
        if (tiles.length)
            gsap.fromTo(
                tiles,
                { scale: 0.6, autoAlpha: 0 },
                {
                    scale: 1,
                    autoAlpha: 1,
                    duration: 0.55,
                    stagger: 0.12,
                    ease: 'back.out(1.7)',
                    onComplete: burst,
                    scrollTrigger: {
                        trigger: tiles[0],
                        start: 'top 80%',
                        toggleActions: 'play none none reverse',
                    },
                },
            );
        if (qr)
            gsap.fromTo(
                qr,
                { rotate: -30, scale: 0 },
                {
                    rotate: 0,
                    scale: 1,
                    duration: 0.65,
                    ease: 'back.out(1.7)',
                    scrollTrigger: {
                        trigger: qr,
                        start: 'top 85%',
                        toggleActions: 'play none none reverse',
                    },
                },
            );
    });
});

onBeforeUnmount(() => mm?.revert());
</script>

<template>
    <section
        id="la-festival"
        ref="root"
        class="relative isolate min-h-svh overflow-hidden"
    >
        <img
            class="festival-image absolute inset-0 h-full w-full object-cover"
            src="/images/landing/hero-festival.webp"
            alt=""
            loading="lazy"
            decoding="async"
        />
        <div
            class="pointer-events-none absolute inset-0 bg-gradient-to-r from-night via-night/85 to-night/10"
        ></div>
        <div
            class="pointer-events-none absolute inset-0 bg-gradient-to-b from-night via-transparent to-night"
        ></div>
        <div
            class="relative z-10 mx-auto grid min-h-svh max-w-6xl items-center gap-12 px-5 py-24 lg:grid-cols-[1.05fr_.95fr] lg:gap-10"
        >
            <div class="max-w-2xl">
                <p
                    class="mb-4 text-sm font-bold tracking-[0.16em] text-fan uppercase"
                >
                    La festival · scenariu
                </p>
                <h2
                    class="mb-6 font-display text-[clamp(2.5rem,6vw,5rem)] leading-[0.95] font-extrabold tracking-[-0.05em]"
                >
                    <span class="block overflow-hidden py-1"
                        ><span class="festival-line block"
                            >Un cod QR pe ecran.</span
                        ></span
                    >
                    <span class="block overflow-hidden py-1"
                        ><span class="festival-line block"
                            >Fiecare fan pleacă cu clipul lui.</span
                        ></span
                    >
                </h2>
                <p
                    class="max-w-xl text-base leading-relaxed text-ink sm:text-lg"
                >
                    Artistul aprobă un clip, iar codul QR apare pe ecranul
                    scenei. Fanii îl scanează, filmează ce au în față și își
                    salvează propria versiune pe telefon.
                </p>
                <ul class="mt-6 grid gap-2 text-sm font-medium sm:text-base">
                    <li class="flex gap-3">
                        <span class="text-fan">✦</span>Scanezi codul QR, fără
                        cont.
                    </li>
                    <li class="flex gap-3">
                        <span class="text-fan">✦</span>Filmezi câteva secunde.
                    </li>
                    <li class="flex gap-3">
                        <span class="text-fan">✦</span>Clipul tău, salvat pe
                        telefon.
                    </li>
                </ul>
                <p class="mt-6 text-sm text-muted">
                    Scenariu de utilizare, nu un parteneriat anunțat.
                </p>
            </div>
            <div
                class="wall-wrap relative mx-1 mt-2 mb-14 sm:mx-4 lg:mx-0 lg:mb-0"
            >
                <div
                    class="wall relative rotate-[2deg] rounded-3xl border border-white/15 bg-night/80 p-3 shadow-2xl backdrop-blur-sm sm:p-5"
                >
                    <p class="mb-3 text-xs font-semibold text-ink sm:text-sm">
                        Zidul live · versiunile fanilor, afișate cu acord
                    </p>
                    <div class="grid grid-cols-3 gap-2 sm:gap-3">
                        <article
                            v-for="(photo, index) in wallImages"
                            :key="photo ?? index"
                            class="wall-tile relative aspect-[9/16] overflow-hidden rounded-xl border border-line bg-raised"
                        >
                            <img
                                v-if="photo"
                                class="h-full w-full object-cover"
                                :src="`/images/landing/${photo}`"
                                alt=""
                                loading="lazy"
                                decoding="async"
                            />
                            <div
                                v-else
                                class="grid h-full place-items-center px-1 text-center text-xs font-semibold text-muted"
                            >
                                Clip păstrat privat
                            </div>
                        </article>
                    </div>
                </div>
                <div
                    class="festival-qr absolute right-0 -bottom-11 z-20 flex items-end gap-1 rounded-xl border border-white/20 bg-night/90 p-2 shadow-xl sm:right-2"
                >
                    <div
                        class="grid size-16 grid-cols-[repeat(21,minmax(0,1fr))] grid-rows-[repeat(21,minmax(0,1fr))] gap-px rounded-lg bg-white p-1 sm:size-20"
                        aria-hidden="true"
                    >
                        <i
                            v-for="(dark, index) in qrCells"
                            :key="index"
                            :class="dark ? 'bg-night' : 'bg-white'"
                        ></i>
                    </div>
                    <Sticker tone="fan" :tilt="-4" aria-hidden="true"
                        >♥ scanează</Sticker
                    >
                </div>
            </div>
        </div>
        <span
            v-for="(piece, index) in confetti"
            :key="index"
            class="festival-confetti pointer-events-none absolute top-1/2 left-1/2 z-20 h-2 w-3 rounded-sm opacity-0"
            :class="piece.color"
        ></span>
        <p
            class="absolute right-5 bottom-4 z-10 text-xs font-medium text-white"
        >
            Imagine generată cu AI
        </p>
    </section>
</template>
