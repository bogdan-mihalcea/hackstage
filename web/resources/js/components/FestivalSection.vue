<script setup lang="ts">
import Sticker from '@/components/Sticker.vue';
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const images = [
    { src: 'fan-1.webp', position: 'center' },
    { src: 'fan-3.webp', position: 'center' },
    { src: 'fan-4.webp', position: 'center' },
    { src: 'clip-pov.webp', position: 'center' },
    { src: 'clip-festival.webp', position: 'center' },
    { src: 'clip-mesaj.webp', position: 'center' },
    { src: 'clip-tranzitie.webp', position: 'center' },
    { src: 'hero-festival.webp', position: '20% center' },
    { src: 'festival-crowd.webp', position: '45% center' },
    { src: 'hero-festival.webp', position: '63% center' },
    { src: 'festival-crowd.webp', position: '82% center' },
];

const phones = Array.from({ length: 11 * 5 }, (_, index) => {
    const column = Math.floor(index / 5);
    const row = index % 5;
    const hero = column === 5 && row === 2;
    const image = hero
        ? { src: 'fan-2.webp', position: 'center' }
        : images[index % images.length];
    return {
        column,
        row,
        hero,
        distance: Math.max(Math.abs(column - 5), Math.abs(row - 2)),
        ...image,
    };
});

const confetti = Array.from({ length: 28 }, (_, index) => ({
    angle: ((index * 360) / 28).toFixed(2),
    distance: 46 + (index % 5) * 13,
    color: ['bg-fan', 'bg-fan', 'bg-ai', 'bg-fan', 'bg-artist'][index % 5],
}));

const root = ref<HTMLElement | null>(null);
let mm: gsap.MatchMedia | undefined;

onMounted(() => {
    gsap.registerPlugin(ScrollTrigger);
    mm = gsap.matchMedia(root.value ?? undefined);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
        const section = root.value;
        if (!section) return;
        section.classList.add('is-stage');

        const backdrop = section.querySelector('.festival-backdrop');
        const backdropScrim = section.querySelector('.festival-backdrop-scrim');
        const headings = section.querySelectorAll(
            '.festival-heading .festival-line, .festival-heading p',
        );
        const headlineShape = section.querySelector(
            '.festival-heading .pink-shape',
        );
        const closing = section.querySelector('.festival-closing');
        const closingLines = section.querySelectorAll(
            '.festival-closing .festival-line',
        );
        const closingShapes = section.querySelectorAll(
            '.festival-closing .pink-shape',
        );
        const hero = section.querySelector<HTMLElement>(
            '.wall-phone[data-hero="true"]',
        );
        const phones = gsap.utils.toArray<HTMLElement>('.wall-phone', section);
        const columns = gsap.utils.toArray<HTMLElement>(
            '.wall-column',
            section,
        );
        const others = phones.filter((phone) => phone !== hero);
        const centerScrim = section.querySelector('.festival-scrim');
        const pieces = section.querySelectorAll('.festival-confetti');
        if (!hero || !closing || !centerScrim) return;

        // The hero phone stays in its own slot of the wall. It starts large
        // near the middle of the screen through a transform only, so when the
        // wall fills up it lands exactly in its place.
        const wall = section.querySelector<HTMLElement>('.phone-wall');
        if (!wall) return;
        const isDesktop = () => window.innerWidth >= 1024;
        const heroShift = () => {
            let x = hero.offsetWidth / 2;
            let y = hero.offsetHeight / 2;
            let element: HTMLElement | null = hero;
            while (element && element !== wall) {
                x += element.offsetLeft;
                y += element.offsetTop;
                element = element.offsetParent as HTMLElement | null;
            }
            const wallBox = wall.getBoundingClientRect();
            const sectionBox = section.getBoundingClientRect();
            return {
                x:
                    sectionBox.width * (isDesktop() ? 0.6 : 0.5) -
                    (wallBox.left - sectionBox.left + x),
                y:
                    sectionBox.height * (isDesktop() ? 0.5 : 0.58) -
                    (wallBox.top - sectionBox.top + y),
            };
        };
        const heroX = () => heroShift().x;
        const heroY = () => heroShift().y;
        const rings = [
            ...new Set(others.map((phone) => Number(phone.dataset.distance))),
        ].sort((a, b) => a - b);
        const phoneScale = () =>
            (window.innerHeight * (isDesktop() ? 0.62 : 0.46)) /
            hero.offsetHeight;
        const intro = gsap.timeline({
            scrollTrigger: {
                trigger: section,
                start: 'top 75%',
                toggleActions: 'play none none reverse',
                invalidateOnRefresh: true,
            },
        });
        intro.fromTo(
            headings,
            { yPercent: 110 },
            { yPercent: 0, duration: 0.6, stagger: 0.12, ease: 'power3.out' },
        );
        if (headlineShape)
            intro.fromTo(
                headlineShape,
                { scaleX: 0 },
                { scaleX: 1, transformOrigin: 'left center', duration: 0.35 },
                '<+=0.18',
            );
        intro.fromTo(
            hero,
            {
                scale: () => phoneScale() * 0.78,
                autoAlpha: 0,
                x: heroX,
                y: () => heroY() + 24,
            },
            {
                scale: phoneScale,
                autoAlpha: 1,
                x: heroX,
                y: heroY,
                duration: 0.75,
                ease: 'power3.out',
            },
            '<',
        );
        gsap.set(others, {
            scale: 0,
            autoAlpha: 0,
            rotate: (index) => (index % 2 ? 12 : -12),
        });
        gsap.set(closing, { y: 30, autoAlpha: 0 });
        gsap.set(centerScrim, { autoAlpha: 0 });
        const timeline = gsap.timeline({
            scrollTrigger: {
                trigger: section,
                start: 'top top',
                end: '+=3000',
                pin: true,
                scrub: 0.6,
                anticipatePin: 1,
                invalidateOnRefresh: true,
            },
        });
        timeline.to({}, { duration: 0.3 });
        timeline.to(hero, {
            scale: 1,
            x: 0,
            y: 0,
            duration: 0.8,
            ease: 'power2.inOut',
        });

        for (const distance of rings) {
            const ring = others.filter(
                (phone) => Number(phone.dataset.distance) === distance,
            );
            timeline.fromTo(
                ring,
                {
                    scale: 0,
                    autoAlpha: 0,
                    rotate: (index) => (index % 2 ? 12 : -12),
                },
                {
                    scale: 1,
                    autoAlpha: 1,
                    rotate: 0,
                    duration: 0.35,
                    stagger: 0.035,
                    ease: 'back.out(1.5)',
                },
                distance === 1 ? '<' : '+=0.08',
            );
            if (distance === 1)
                timeline.to(
                    headings,
                    { y: -40, autoAlpha: 0, duration: 0.35 },
                    '<',
                );
        }
        if (backdrop)
            timeline.to(backdrop, { autoAlpha: 0, duration: 0.2 }, '>-0.1');
        if (backdropScrim)
            timeline.to(backdropScrim, { autoAlpha: 0, duration: 0.2 }, '<');
        timeline.to(columns, {
            yPercent: (index) => (index % 2 ? -4 : 4),
            duration: 0.75,
            ease: 'none',
        });
        timeline.to(centerScrim, { autoAlpha: 1, duration: 0.5 }, '<');
        timeline.fromTo(
            closingLines,
            { yPercent: 110 },
            { yPercent: 0, duration: 0.45, stagger: 0.1, ease: 'power3.out' },
            '<+=0.12',
        );
        if (closingShapes.length)
            timeline.fromTo(
                closingShapes,
                { scaleX: 0 },
                {
                    scaleX: 1,
                    transformOrigin: 'left center',
                    duration: 0.35,
                    stagger: 0.1,
                },
                '<',
            );
        timeline.to(closing, { y: 0, autoAlpha: 1, duration: 0.3 }, '<');
        timeline.fromTo(
            pieces,
            { scale: 0, autoAlpha: 0, rotate: 0 },
            {
                scale: 1,
                autoAlpha: 1,
                rotate: (index) => Number(confetti[index]?.angle ?? 0),
                duration: 0.2,
                stagger: 0.008,
                ease: 'back.out(2)',
            },
            '<+=0.12',
        );
        timeline.to(
            pieces,
            {
                x: (index) =>
                    Math.cos(
                        (Number(confetti[index]?.angle ?? 0) * Math.PI) / 180,
                    ) * Number(confetti[index]?.distance ?? 0),
                y: (index) =>
                    Math.sin(
                        (Number(confetti[index]?.angle ?? 0) * Math.PI) / 180,
                    ) * Number(confetti[index]?.distance ?? 0),
                autoAlpha: 0,
                duration: 0.5,
                stagger: 0.008,
                ease: 'power2.out',
            },
            '<+=0.18',
        );

        return () => section.classList.remove('is-stage');
    });
});

onBeforeUnmount(() => mm?.revert());
</script>

<template>
    <section
        id="la-festival"
        ref="root"
        class="festival-section relative isolate min-h-svh overflow-hidden bg-night"
    >
        <img
            class="festival-backdrop absolute inset-0 h-full w-full object-cover"
            src="/images/landing/hero-festival.webp"
            alt=""
            loading="lazy"
            decoding="async"
        />
        <div
            class="festival-backdrop-scrim pointer-events-none absolute inset-0 bg-night/65"
        ></div>

        <div
            class="phone-wall"
            aria-label="Ilustrație cu telefoane și clipuri de festival"
        >
            <div
                v-for="column in 11"
                :key="column"
                class="wall-column"
                :data-edge="Math.abs(column - 6)"
            >
                <article
                    v-for="phone in phones.filter(
                        (item) => item.column === column - 1,
                    )"
                    :key="`${phone.column}-${phone.row}`"
                    class="wall-phone"
                    :data-hero="phone.hero ? 'true' : 'false'"
                    :data-distance="phone.distance"
                    :aria-hidden="phone.hero ? undefined : 'true'"
                >
                    <div class="wall-screen">
                        <img
                            :src="`/images/landing/${phone.src}`"
                            :style="{ objectPosition: phone.position }"
                            alt=""
                            loading="lazy"
                            decoding="async"
                        />
                        <template v-if="phone.hero">
                            <p class="hero-lyric font-display">
                                Toată gașca-n <span>mașină,</span> geamurile jos
                            </p>
                            <span class="hero-ai-label"
                                >Montaj asistat de AI</span
                            >
                        </template>
                    </div>
                </article>
            </div>
        </div>
        <div class="festival-scrim pointer-events-none absolute inset-0"></div>

        <div
            class="festival-content relative z-10 mx-auto grid min-h-svh max-w-[90rem] content-between gap-10 px-5 py-14 sm:px-8 sm:py-16 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:content-center lg:items-center lg:gap-16"
        >
            <header class="festival-heading max-w-2xl">
                <p
                    class="mb-3 text-sm font-extrabold tracking-[0.15em] uppercase"
                >
                    <span class="bg-night/75 text-fan"
                        >La festival · scenariu</span
                    >
                </p>
                <h2
                    class="font-display text-[clamp(2.5rem,6vw,5rem)] leading-[0.95] font-extrabold tracking-[-0.05em]"
                >
                    <span class="festival-line block overflow-hidden py-1"
                        >Scanează,</span
                    >
                    <span class="festival-line block overflow-hidden py-1"
                        >filmează,</span
                    >
                    <span class="festival-line block overflow-hidden py-1"
                        ><span class="pink-highlight"
                            ><span class="pink-shape" aria-hidden="true"></span
                            >apari aici.</span
                        ></span
                    >
                </h2>
            </header>

            <div class="festival-closing max-w-3xl">
                <h3
                    class="font-display text-[clamp(2rem,5.5vw,4.5rem)] leading-[0.95] font-extrabold tracking-[-0.045em]"
                >
                    <span class="festival-line block overflow-hidden py-1"
                        >Fiecare fan pleacă</span
                    >
                    <span class="festival-line block overflow-hidden py-1"
                        ><span class="pink-highlight"
                            ><span class="pink-shape" aria-hidden="true"></span
                            >cu clipul lui.</span
                        ></span
                    >
                </h3>
                <p
                    class="festival-longline mt-5 text-base leading-relaxed text-ink sm:text-lg"
                >
                    Codul QR apare pe ecranul scenei. Fanii îl scanează,
                    filmează ce au în față și își salvează propria versiune pe
                    telefon.
                </p>
                <p
                    class="mt-4 text-sm leading-relaxed text-ink/85 sm:text-base"
                >
                    Scenariu de utilizare, nu un parteneriat anunțat. Clipurile
                    apar doar cu acordul fanului.
                </p>
                <Sticker
                    class="festival-sticker mt-5"
                    tone="fan"
                    :tilt="-4"
                    aria-hidden="true"
                    >♥ filmarea fanului</Sticker
                >
            </div>
        </div>

        <span
            v-for="(piece, index) in confetti"
            :key="index"
            class="festival-confetti pointer-events-none absolute top-1/2 left-1/2 z-20 h-2 w-3 rounded-sm"
            :class="piece.color"
            :style="{
                '--angle': `${piece.angle}deg`,
                '--distance': `${piece.distance}px`,
            }"
            aria-hidden="true"
        ></span>
        <p
            class="absolute right-4 bottom-3 z-30 rounded-full bg-night/90 px-3 py-1.5 text-xs font-semibold text-ink sm:right-6 sm:bottom-5"
        >
            Imagini generate cu AI
        </p>
    </section>
</template>

<style scoped>
.festival-section {
    color: var(--color-ink);
}
.festival-backdrop-scrim {
    background: color-mix(in srgb, var(--color-night) 72%, transparent);
}
.phone-wall {
    position: absolute;
    z-index: 1;
    top: 50%;
    left: 50%;
    display: flex;
    width: max-content;
    gap: clamp(0.35rem, 1.3vw, 1.2rem);
    translate: -50% -50%;
}
.wall-column {
    display: flex;
    flex: 0 0 auto;
    flex-direction: column;
    gap: clamp(0.35rem, 1.3vw, 1.2rem);
}
.wall-column:nth-child(odd) {
    margin-top: 13svh;
}
.wall-phone {
    width: 11vw;
    min-width: 7rem;
    max-width: 15rem;
    aspect-ratio: 9 / 19;
    overflow: hidden;
    border: 4px solid var(--color-line);
    border-radius: 1.25rem;
    background: var(--color-surface);
    padding: 3px;
}
.wall-screen {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    border-radius: 0.9rem;
    background: var(--color-raised);
}
.wall-screen img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
}
.hero-lyric {
    position: absolute;
    inset: auto 7% 25%;
    margin: 0;
    color: var(--color-ink);
    text-align: center;
    font-size: clamp(0.65rem, 1.1vw, 1rem);
    line-height: 1.05;
    font-weight: 800;
    text-shadow: 0 2px 8px rgb(0 0 0 / 80%);
}
.hero-lyric span {
    display: inline-block;
    transform: rotate(-2deg);
    border-radius: 0.12em;
    background: var(--color-artist);
    padding: 0.02em 0.14em 0.07em;
    color: var(--color-on-artist);
    text-shadow: none;
}
.hero-ai-label {
    position: absolute;
    right: 6%;
    bottom: 5%;
    left: 6%;
    background: color-mix(in srgb, var(--color-night) 75%, transparent);
    color: var(--color-ai);
    font-size: clamp(0.35rem, 0.6vw, 0.55rem);
    font-weight: 700;
}
.festival-scrim {
    z-index: 2;
    background: radial-gradient(
        ellipse at center,
        color-mix(in srgb, var(--color-night) 92%, transparent) 0%,
        color-mix(in srgb, var(--color-night) 75%, transparent) 42%,
        color-mix(in srgb, var(--color-night) 65%, transparent) 100%
    );
}
.festival-content {
    z-index: 3;
}
.festival-heading,
.festival-closing {
    position: relative;
}
.pink-highlight {
    position: relative;
    z-index: 0;
    display: inline-block;
    padding: 0.02em 0.16em 0.08em;
    color: var(--color-night);
    white-space: nowrap;
}
.pink-shape {
    position: absolute;
    z-index: -1;
    inset: 0.03em -0.04em 0.04em -0.08em;
    transform: rotate(2deg);
    border-radius: 0.13em;
    background: var(--color-fan);
}
.festival-confetti {
    visibility: hidden;
}
.is-stage.festival-section {
    height: 100svh;
    min-height: 100svh;
}
.is-stage .phone-wall {
    z-index: 2;
}
.is-stage .wall-column {
    will-change: transform;
}
.is-stage .wall-phone[data-hero='true'] {
    position: relative;
    z-index: 5;
    transform-origin: center;
}
.is-stage .wall-column:has([data-hero='true']) {
    position: relative;
    z-index: 5;
}
.is-stage .festival-scrim {
    z-index: 3;
    background: radial-gradient(
        ellipse at center,
        color-mix(in srgb, var(--color-night) 97%, transparent) 0%,
        color-mix(in srgb, var(--color-night) 91%, transparent) 38%,
        color-mix(in srgb, var(--color-night) 65%, transparent) 100%
    );
}
.is-stage .festival-content {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    min-height: 0;
    max-width: none;
    padding: 0;
}
.is-stage .festival-heading {
    position: absolute;
    top: 50%;
    left: 6vw;
    width: min(38vw, 32rem);
    transform: translateY(-50%);
}
.is-stage .festival-heading h2 {
    font-size: clamp(2.5rem, 5.5vw, 5rem);
}
.is-stage .festival-closing {
    position: absolute;
    top: 50%;
    left: 50%;
    width: min(76vw, 64rem);
    max-width: none;
    margin: 0;
    translate: -50% -50%;
    text-align: center;
}
.is-stage .festival-longline {
    max-width: 62rem;
    margin-inline: auto;
    font-size: clamp(0.95rem, 1.4vw, 1.2rem);
}
@media (max-width: 1023px) {
    .phone-wall {
        gap: 1.2vw;
    }
    .wall-phone {
        width: 15vw;
    }
    .wall-column[data-edge='4'],
    .wall-column[data-edge='5'] {
        display: none;
    }
    .festival-content {
        grid-template-columns: minmax(0, 1fr);
        align-items: start;
    }
    .festival-heading {
        margin-top: 1svh;
    }
    .festival-heading h2 {
        font-size: clamp(2.4rem, 8vw, 4rem);
    }
    .festival-closing {
        justify-self: end;
    }
    .is-stage .festival-heading {
        top: 4svh;
        left: 50%;
        width: calc(100% - 2rem);
        transform: translateX(-50%);
        text-align: center;
    }
    .is-stage .festival-heading h2 {
        font-size: clamp(2.2rem, 7vw, 3.6rem);
    }
    .is-stage .festival-closing {
        top: 56%;
        width: calc(100% - 2rem);
    }
    .is-stage .festival-closing h3 {
        font-size: clamp(1.9rem, 6vw, 3rem);
    }
    .is-stage .festival-longline {
        font-size: clamp(0.85rem, 2.3vw, 1rem);
    }
}
@media (max-width: 767px) {
    .wall-phone {
        width: 21vw;
        min-width: 0;
        border-width: 3px;
    }
    .wall-column[data-edge='3'],
    .wall-column[data-edge='4'],
    .wall-column[data-edge='5'] {
        display: none;
    }
    .festival-content {
        padding-inline: 1rem;
        padding-top: 3.5rem;
        padding-bottom: 4.5rem;
    }
    .festival-heading {
        margin-top: 0;
    }
    .festival-heading h2 {
        font-size: clamp(2.2rem, 10vw, 3.3rem);
    }
    .festival-closing {
        justify-self: start;
        max-width: 38rem;
    }
    .festival-closing h3 {
        font-size: clamp(1.9rem, 8vw, 3rem);
    }
    .festival-longline {
        font-size: 0.9rem;
        line-height: 1.4;
    }
    .festival-closing > p:not(.festival-longline) {
        margin-top: 0.6rem;
        font-size: 0.78rem;
        line-height: 1.35;
    }
    .festival-sticker {
        margin-top: 0.7rem;
        font-size: 0.78rem;
    }
}
@media (max-height: 699px) {
    .festival-longline {
        display: none;
    }
}
</style>
