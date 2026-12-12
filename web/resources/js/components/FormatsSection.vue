<script setup lang="ts">
import PhoneMock from '@/components/PhoneMock.vue';
import Sticker from '@/components/Sticker.vue';
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const formats = [
    {
        number: '01',
        variant: 'pov' as const,
        title: 'Scenă',
        highlight: 'POV',
        tone: 'artist',
        word: 'POV',
        description:
            'Un cartonaș alb «POV: …» deschide clipul, iar versurile se luminează cuvânt cu cuvânt.',
        points: [
            'cartonașul alb, sus',
            'versul, luminat pe cuvânt',
            'eticheta «Montaj asistat de AI»',
        ],
    },
    {
        number: '02',
        variant: 'mesaj' as const,
        title: 'Mesaj',
        highlight: 'netrimis',
        tone: 'ai',
        word: 'NETRIMIS',
        description:
            'O bulă de chat rămasă «Netrimis» spune povestea. Fără versuri pe ecran.',
        points: [
            'bula albastră de chat',
            '«Netrimis», sub bulă',
            'fără versuri, ca să nu se bată cu bula',
        ],
    },
    {
        number: '03',
        variant: 'tranzitie' as const,
        title: 'Tranziție pe',
        highlight: 'accent',
        tone: 'fan',
        word: 'ACCENT',
        description: 'Tăietura cade pe cel mai puternic accent din fragment.',
        points: ['două cadre', 'tăietura, pe accent', 'versurile, jos'],
    },
];

const section = ref<HTMLElement | null>(null);
const activeIndex = ref(0);
let mm: gsap.MatchMedia | undefined;

onMounted(() => {
    gsap.registerPlugin(ScrollTrigger);
    mm = gsap.matchMedia(section.value ?? undefined);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
        const root = section.value;
        if (!root) return;
        root.classList.add('is-stage');

        const heading = root.querySelector('.formats-heading');
        const lines = root.querySelectorAll('.heading-line');
        const titleBlock = root.querySelector('.headline-shape');
        const heroPhone = root.querySelector('.hero-phone');
        const list = root.querySelector('.format-list');
        const chapters = gsap.utils.toArray<HTMLElement>(
            '.format-chapter',
            root,
        );
        const copies = chapters.map((item) =>
            item.querySelector('.format-copy'),
        );
        const phones = gsap.utils.toArray<HTMLElement>('.format-phone', root);
        const blocks = chapters.map((item) =>
            item.querySelector('.highlight-shape'),
        );
        const backdrops = chapters.map((item) =>
            item.querySelector('.format-backdrop'),
        );
        const progress = root.querySelectorAll('.progress-fill');
        const pointGroups = chapters.map((item) =>
            item.querySelectorAll('.format-points li'),
        );
        const counter = root.querySelector('.format-counter');
        const sticker = root.querySelector('.format-sticker');
        if (!heading || !heroPhone || !list) return;
        let pinProgress = 0;
        const syncLayoutOffsets = () => {
            const mobileLayout = window.innerWidth < 1024;
            gsap.set(heading, { yPercent: mobileLayout ? 0 : -50 });
            gsap.set(heroPhone, {
                xPercent: mobileLayout ? 50 : 0,
                yPercent: mobileLayout ? 0 : -50,
            });
            gsap.set(copies, { yPercent: mobileLayout ? 0 : -50 });
            gsap.set(phones, {
                xPercent: mobileLayout ? -50 : 0,
                yPercent: mobileLayout ? 0 : -50,
            });
        };
        syncLayoutOffsets();

        const intro = gsap.timeline({
            scrollTrigger: {
                trigger: root,
                start: 'top 75%',
                toggleActions: 'play none none reverse',
            },
        });
        intro.fromTo(
            lines,
            { yPercent: 110 },
            { yPercent: 0, duration: 0.48, stagger: 0.1, ease: 'power3.out' },
        );
        if (titleBlock)
            intro.fromTo(
                titleBlock,
                { scaleX: 0 },
                { scaleX: 1, transformOrigin: 'left center', duration: 0.35 },
                '<+=0.1',
            );
        intro.fromTo(
            heroPhone,
            { x: '60vw', rotate: 14, autoAlpha: 0 },
            {
                x: 0,
                rotate: 4,
                autoAlpha: 1,
                duration: 0.7,
                ease: 'power3.out',
            },
            '<',
        );
        intro.eventCallback('onComplete', () => {
            if (pinProgress > 0.12) gsap.set(heroPhone, { autoAlpha: 0 });
        });

        const stepWidth = () =>
            window.innerWidth * (window.innerWidth >= 1024 ? 0.274 : 0.34);
        const initialPhoneX = (index: number) =>
            window.innerWidth *
            (window.innerWidth >= 1024
                ? [0, 0.274, 0.454][index]
                : [0, 0.34, 0.54][index]);
        const timeline = gsap.timeline({
            scrollTrigger: {
                trigger: root,
                start: 'top top',
                end: '+=3200',
                pin: true,
                scrub: 0.6,
                anticipatePin: 1,
                invalidateOnRefresh: true,
                onRefresh: syncLayoutOffsets,
                onUpdate: (trigger) => {
                    pinProgress = trigger.progress;
                    if (pinProgress > 0.12) {
                        gsap.set(heroPhone, { autoAlpha: 0 });
                    } else if (pinProgress <= 0.01 && intro.progress() === 1) {
                        gsap.set(heroPhone, { autoAlpha: 1 });
                    }
                    activeIndex.value = Math.min(
                        2,
                        Math.floor(trigger.progress * 3),
                    );
                    if (counter)
                        counter.textContent = `${String(activeIndex.value + 1).padStart(2, '0')} / 03`;
                },
            },
        });
        timeline.fromTo(
            copies,
            { y: 40, autoAlpha: 0 },
            { y: 40, autoAlpha: 0, duration: 0.01 },
        );
        timeline.fromTo(
            pointGroups,
            { x: 30, autoAlpha: 0 },
            { x: 30, autoAlpha: 0, duration: 0.01 },
        );
        timeline.fromTo(
            phones,
            {
                x: (index) => initialPhoneX(index),
                scale: (index) => (index === 0 ? 1 : 0.72),
                rotate: (index) => (index === 0 ? 0 : 8),
                autoAlpha: (index) => (index === 0 ? 1 : 0.55),
            },
            {
                x: (index) => initialPhoneX(index),
                scale: (index) => (index === 0 ? 1 : 0.72),
                rotate: (index) => (index === 0 ? 0 : 8),
                autoAlpha: (index) => (index === 0 ? 1 : 0.55),
                duration: 0.01,
            },
        );
        timeline.fromTo(progress, { scaleX: 0 }, { scaleX: 0, duration: 0.01 });
        timeline.fromTo(
            backdrops,
            { xPercent: 12, autoAlpha: 0 },
            { xPercent: 12, autoAlpha: 0, duration: 0.01 },
        );
        timeline.to({}, { duration: 0.35 });
        timeline.to(heading, { y: -40, autoAlpha: 0, duration: 0.35 });
        timeline.to(
            heroPhone,
            {
                x: '60vw',
                rotate: 14,
                autoAlpha: 0,
                duration: 0.35,
            },
            '<',
        );
        timeline.fromTo(
            list,
            { xPercent: 100, autoAlpha: 0 },
            { xPercent: 0, autoAlpha: 1, duration: 0.35 },
        );
        timeline.fromTo(
            copies[0],
            { y: 40, autoAlpha: 0 },
            { y: 0, autoAlpha: 1, duration: 0.35 },
            '<+=0.08',
        );
        timeline.fromTo(
            pointGroups[0],
            { x: 30, autoAlpha: 0 },
            { x: 0, autoAlpha: 1, duration: 0.25, stagger: 0.08 },
            '<',
        );
        timeline.fromTo(
            backdrops[0],
            { xPercent: 12, autoAlpha: 0 },
            { xPercent: 0, autoAlpha: 0.4, duration: 0.5 },
            '<',
        );
        if (blocks[0])
            timeline.fromTo(
                blocks[0],
                { scaleX: 0 },
                { scaleX: 1, transformOrigin: 'left center', duration: 0.3 },
                '<',
            );
        if (progress[0])
            timeline.to(progress[0], { scaleX: 1, duration: 0.4 }, '<');
        timeline.to({}, { duration: 0.25 });

        for (let index = 1; index < chapters.length; index += 1) {
            const transitionStart = timeline.duration();
            timeline.to(
                copies[index - 1],
                {
                    y: -40,
                    autoAlpha: 0,
                    duration: 0.14,
                },
                transitionStart,
            );
            timeline.to(
                phones[index - 1],
                {
                    x: () => -stepWidth(),
                    scale: 0.72,
                    rotate: -8,
                    autoAlpha: 0,
                    duration: 0.45,
                },
                '<',
            );
            timeline.to(
                backdrops[index - 1],
                { xPercent: -12, autoAlpha: 0, duration: 0.55 },
                '<',
            );
            timeline.fromTo(
                copies[index],
                { y: 40, autoAlpha: 0 },
                { y: 0, autoAlpha: 1, duration: 0.35 },
                transitionStart + 0.14,
            );
            timeline.fromTo(
                pointGroups[index],
                { x: 30, autoAlpha: 0 },
                { x: 0, autoAlpha: 1, duration: 0.22, stagger: 0.07 },
                '<',
            );
            timeline.to(
                phones[index],
                { x: 0, scale: 1, rotate: 0, autoAlpha: 1, duration: 0.45 },
                '<',
            );
            if (phones[index + 1])
                timeline.to(
                    phones[index + 1],
                    {
                        x: () => stepWidth(),
                        scale: 0.72,
                        rotate: 8,
                        autoAlpha: 0.55,
                        duration: 0.45,
                    },
                    '<',
                );
            timeline.fromTo(
                backdrops[index],
                { xPercent: 12, autoAlpha: 0 },
                { xPercent: 0, autoAlpha: 0.4, duration: 0.55 },
                '<',
            );
            if (blocks[index])
                timeline.fromTo(
                    blocks[index],
                    { scaleX: 0 },
                    {
                        scaleX: 1,
                        transformOrigin: 'left center',
                        duration: 0.3,
                    },
                    '<',
                );
            if (progress[index])
                timeline.to(
                    progress[index],
                    { scaleX: 1, duration: 0.35 },
                    '<',
                );
            timeline.to({}, { duration: 0.22 });
        }
        if (sticker)
            timeline.fromTo(
                sticker,
                { scale: 0, rotate: -14 },
                { scale: 1, rotate: -4, duration: 0.35, ease: 'back.out(1.7)' },
            );

        return () => {
            root.classList.remove('is-stage');
            activeIndex.value = 0;
        };
    });
});

onBeforeUnmount(() => mm?.revert());
</script>

<template>
    <section
        id="formate"
        ref="section"
        class="formats-section relative overflow-hidden bg-night"
    >
        <div class="formats-inner mx-auto w-full max-w-6xl px-5 py-16 sm:py-20">
            <header
                class="formats-header grid items-center gap-8 lg:grid-cols-2 lg:gap-16"
            >
                <div class="formats-heading">
                    <p
                        class="mb-3 text-sm font-extrabold tracking-[0.14em] text-ai uppercase"
                    >
                        Formate
                    </p>
                    <h2
                        class="font-display text-[clamp(2.5rem,6.2vw,6rem)] leading-[0.92] font-extrabold tracking-[-0.05em]"
                    >
                        <span class="heading-line block overflow-hidden py-1"
                            ><span class="title-highlight tone-ai"
                                ><span
                                    class="highlight-shape headline-shape"
                                    aria-hidden="true"
                                ></span
                                ><span class="highlight-word"
                                    >Trei formate,</span
                                ></span
                            ></span
                        >
                        <span class="heading-line block overflow-hidden py-1"
                            >recunoscute din prima secundă.</span
                        >
                    </h2>
                    <p
                        class="heading-line mt-5 max-w-xl overflow-hidden text-base leading-relaxed text-muted sm:text-lg"
                    >
                        Două fragmente din piesă, fiecare în trei formate: șase
                        clipuri verticale.
                    </p>
                </div>
                <div
                    class="hero-phone mx-auto w-[min(54vw,22rem,calc(48svh*9/16))] lg:w-[min(32vw,22rem,calc(68svh*9/16))]"
                    aria-hidden="true"
                >
                    <PhoneMock variant="pov" />
                </div>
            </header>

            <p class="format-counter" aria-live="polite">01 / 03</p>
            <div class="format-list mt-16 lg:mt-24">
                <div class="format-track">
                    <article
                        v-for="format in formats"
                        :key="format.number"
                        class="format-chapter relative grid items-center gap-8 overflow-hidden rounded-3xl border border-line bg-surface p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(13rem,18rem)] lg:gap-16"
                    >
                        <span
                            class="format-backdrop pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-display text-[clamp(8rem,28vw,26rem)] leading-[0.8] font-black"
                            aria-hidden="true"
                            >{{ format.word }}</span
                        >
                        <div class="format-copy relative z-10">
                            <span
                                class="format-number block font-display text-5xl leading-none font-black"
                                >{{ format.number }}</span
                            >
                            <h3
                                class="mt-3 font-display text-[clamp(2rem,4.2vw,4rem)] leading-[0.95] font-extrabold tracking-[-0.05em]"
                            >
                                {{ format.title }}
                                <span
                                    class="title-highlight"
                                    :class="`tone-${format.tone}`"
                                    ><span
                                        class="highlight-shape"
                                        aria-hidden="true"
                                    ></span
                                    ><span>{{ format.highlight }}</span></span
                                >
                            </h3>
                            <p
                                class="format-description mt-4 max-w-xl text-base leading-relaxed text-muted sm:text-lg"
                            >
                                {{ format.description }}
                            </p>
                            <ul
                                class="format-points mt-5 grid gap-2 text-sm font-semibold sm:text-base"
                            >
                                <li
                                    v-for="point in format.points"
                                    :key="point"
                                    class="flex items-start gap-2.5"
                                >
                                    <span
                                        class="callout-dot mt-2 size-2 shrink-0 rounded-full"
                                        :class="`dot-${format.tone}`"
                                        aria-hidden="true"
                                    ></span
                                    >{{ point }}
                                </li>
                            </ul>
                        </div>
                    </article>
                    <div class="format-phone-rail" aria-hidden="true">
                        <div
                            v-for="format in formats"
                            :key="format.number"
                            class="format-phone"
                        >
                            <PhoneMock :variant="format.variant" />
                        </div>
                    </div>
                </div>
            </div>
            <div class="format-progress" aria-hidden="true">
                <span
                    v-for="format in formats"
                    :key="format.number"
                    class="progress-segment"
                    ><span class="progress-fill"></span
                ></span>
            </div>
            <Sticker
                class="format-sticker"
                tone="artist"
                :tilt="-4"
                aria-hidden="true"
                >6 clipuri dintr‑o piesă</Sticker
            >
        </div>
    </section>
</template>

<style scoped>
.formats-section {
    padding-inline: max(0rem, calc((100vw - 80rem) / 2));
}
.formats-header {
    min-height: min(76svh, 52rem);
}
.formats-heading {
    position: relative;
    z-index: 1;
}
.title-highlight {
    position: relative;
    z-index: 0;
    display: inline-block;
    padding: 0.02em 0.16em 0.08em;
    color: var(--color-on-artist);
    white-space: nowrap;
}
.tone-ai {
    color: var(--color-night);
}
.tone-fan {
    color: var(--color-night);
}
.highlight-shape {
    position: absolute;
    z-index: -1;
    inset: 0.03em -0.04em 0.04em -0.08em;
    transform: rotate(-2deg);
    border-radius: 0.13em;
    background: var(--color-artist);
}
.tone-ai .highlight-shape {
    background: var(--color-ai);
}
.tone-fan .highlight-shape {
    transform: rotate(2deg);
    background: var(--color-fan);
}
.format-chapter:nth-child(2) .callout-dot {
    background: var(--color-ai);
}
.format-chapter:nth-child(3) .callout-dot {
    background: var(--color-fan);
}
.format-number {
    color: transparent;
    -webkit-text-stroke: 1px
        color-mix(in srgb, var(--color-ai) 70%, transparent);
}
.format-backdrop {
    color: transparent;
    opacity: 0.22;
    -webkit-text-stroke: 1px
        color-mix(in srgb, var(--color-ink) 45%, transparent);
}
.format-phone :deep(.w-full) {
    width: 100%;
}
.format-phone-rail {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1rem;
    margin-top: 2rem;
}
.format-phone {
    width: min(100%, 17rem);
    justify-self: center;
}
.format-counter,
.format-progress,
.format-sticker {
    display: none;
}
.progress-fill {
    display: block;
    width: 100%;
    height: 100%;
    transform-origin: left center;
    border-radius: inherit;
    background: var(--color-artist);
}
.is-stage.formats-section {
    height: 100svh;
    min-height: 100svh;
    padding: 0;
}
.is-stage .formats-inner {
    position: relative;
    height: 100%;
    padding: 3svh max(1.25rem, calc((100vw - 80rem) / 2));
}
.is-stage .formats-header {
    position: absolute;
    inset: 0;
    display: block;
    min-height: 0;
}
.is-stage .formats-heading {
    position: absolute;
    top: 50%;
    left: 0;
    width: min(48vw, 52rem);
}
.is-stage .formats-heading h2 {
    font-size: clamp(2.5rem, 6.2vw, 6rem);
}
.is-stage .formats-heading p:last-child {
    max-width: 42rem;
    font-size: clamp(1rem, 1.6vw, 1.25rem);
}
.is-stage .hero-phone {
    position: absolute;
    top: 50%;
    right: 3vw;
    display: block;
    margin: 0;
    width: auto;
    height: min(72svh, 44rem);
    aspect-ratio: 9 / 16;
}
.is-stage .format-list {
    position: absolute;
    inset: 0;
    overflow: hidden;
    margin: 0;
}
.is-stage .format-track {
    position: relative;
    width: 100%;
    height: 100%;
}
.is-stage .format-chapter {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    min-height: 0;
    padding: 0;
    overflow: hidden;
    border: 0;
    background: transparent;
}
.is-stage .format-copy {
    position: absolute;
    top: 50%;
    left: 0;
    width: min(42%, 40rem);
    z-index: 2;
}
.is-stage .format-number {
    font-size: clamp(3rem, 6vw, 5rem);
}
.is-stage .format-copy h3 {
    font-size: clamp(2.3rem, 4.2vw, 4.2rem);
}
.is-stage .format-description {
    margin-top: 1rem;
    font-size: clamp(1rem, 1.5vw, 1.2rem);
    line-height: 1.45;
}
.is-stage .format-points {
    gap: 0.6rem;
}
.is-stage .format-phone {
    position: absolute;
    top: 50%;
    left: 1.5vw;
    z-index: 2;
    width: auto;
    height: min(72svh, 44rem);
    aspect-ratio: 9 / 16;
    transform-origin: center;
}
.is-stage .format-phone-rail {
    position: absolute;
    inset: 0 0 0 45%;
    display: block;
    overflow: hidden;
    margin: 0;
}
.is-stage .format-phone :deep(.w-full) {
    width: 100%;
    height: 100%;
}
.is-stage .format-backdrop {
    left: 12%;
    width: 48vw;
    font-size: clamp(8rem, 28vw, 26rem);
}
.is-stage .format-counter,
.is-stage .format-progress {
    position: absolute;
    z-index: 5;
    display: block;
}
.is-stage .format-counter {
    right: 1.5rem;
    bottom: 1.6rem;
    color: var(--color-ink);
    font-family: var(--font-display);
    font-size: 1rem;
    font-weight: 800;
}
.is-stage .format-progress {
    right: 1.5rem;
    bottom: 1rem;
    left: 1.5rem;
    display: flex;
    gap: 0.4rem;
}
.progress-segment {
    height: 3px;
    flex: 1;
    overflow: hidden;
    border-radius: 999px;
    background: rgb(255 255 255 / 22%);
}
.is-stage .format-sticker {
    position: absolute;
    z-index: 6;
    right: 7vw;
    bottom: 4rem;
    display: inline-flex;
}
@media (max-width: 1023px) {
    .formats-header {
        min-height: 0;
    }
    .hero-phone {
        display: none;
    }
    .format-list {
        margin-top: 3rem;
    }
    .format-chapter {
        grid-template-columns: minmax(0, 1fr) minmax(7rem, 11rem);
    }
    .format-copy h3 {
        font-size: clamp(1.7rem, 5vw, 3rem);
    }
    .format-description {
        font-size: clamp(0.9rem, 2.4vw, 1.05rem);
    }
}
@media (max-width: 520px) {
    .format-chapter {
        grid-template-columns: minmax(0, 1fr);
        gap: 1rem;
        padding: 1.25rem;
    }
    .format-phone {
        width: min(42vw, 11rem);
    }
    .format-points {
        font-size: 0.85rem;
    }
}
@media (max-width: 1023px) {
    .is-stage .formats-inner {
        padding: 2svh 1rem;
    }
    .is-stage .formats-heading {
        top: 3svh;
        left: 0;
        width: 100%;
        translate: none;
        text-align: center;
    }
    .is-stage .formats-heading h2 {
        font-size: clamp(1.55rem, 5.2vw, 2.25rem);
    }
    .is-stage .formats-heading p:last-child {
        margin: 0.55rem auto 0;
        font-size: clamp(0.82rem, 2.4vw, 1rem);
        line-height: 1.35;
    }
    .is-stage .hero-phone {
        top: auto;
        right: 50%;
        bottom: 5svh;
        height: min(46svh, 26rem);
    }
    .is-stage .format-chapter {
        padding: 0;
    }
    .is-stage .format-copy {
        top: 20svh;
        left: 0;
        width: 100%;
        padding-inline: 0.5rem;
        text-align: center;
    }
    .is-stage .format-number {
        margin: 0 0 0.3rem;
        font-size: clamp(2rem, 6vw, 2.8rem);
    }
    .is-stage .format-copy h3 {
        font-size: clamp(1.6rem, 6vw, 2.5rem);
    }
    .is-stage .format-description {
        margin: 0.5rem auto 0;
        font-size: clamp(0.82rem, 2.5vw, 1rem);
        line-height: 1.32;
    }
    .is-stage .format-points {
        justify-content: center;
        gap: 0.25rem;
        margin-top: 0.55rem;
        font-size: clamp(0.68rem, 2vw, 0.8rem);
        text-align: left;
    }
    .is-stage .format-phone {
        top: auto;
        bottom: 6svh;
        left: 50%;
        height: min(46svh, 26rem);
    }
    .is-stage .format-phone-rail {
        inset: 0;
    }
    .is-stage .format-sticker {
        right: 0.8rem;
        bottom: 4.1rem;
        font-size: 0.72rem;
    }
    .is-stage .format-counter {
        right: 1rem;
        bottom: 1.25rem;
        font-size: 0.8rem;
    }
    .is-stage .format-progress {
        right: 1rem;
        bottom: 0.75rem;
        left: 1rem;
    }
}
@media (max-width: 520px) and (max-height: 700px) {
    .is-stage .format-points {
        display: none;
    }
    .is-stage .format-sticker {
        bottom: 3.5rem;
    }
}
</style>
