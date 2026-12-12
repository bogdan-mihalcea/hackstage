<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import PhoneMock from '@/components/PhoneMock.vue';
import Sticker from '@/components/Sticker.vue';

const formats = [
    {
        number: '01',
        variant: 'pov' as const,
        word: 'POV',
        title: 'Scenă',
        highlight: 'POV',
        tone: 'artist',
        description:
            'Un cartonaș alb «POV: …» deschide clipul, iar versurile se luminează cuvânt cu cuvânt.',
        callouts: [
            'cartonașul alb, sus',
            'versul, luminat pe cuvânt',
            'eticheta «Montaj asistat de AI»',
        ],
    },
    {
        number: '02',
        variant: 'mesaj' as const,
        word: 'NETRIMIS',
        title: 'Mesaj',
        highlight: 'netrimis',
        tone: 'ai',
        description:
            'O bulă de chat rămasă «Netrimis» spune povestea. Fără versuri pe ecran.',
        callouts: [
            'bula albastră de chat',
            '«Netrimis», sub bulă',
            'fără versuri, ca să nu se bată cu bula',
        ],
    },
    {
        number: '03',
        variant: 'tranzitie' as const,
        word: 'ACCENT',
        title: 'Tranziție pe',
        highlight: 'accent',
        tone: 'fan',
        description: 'Tăietura cade pe cel mai puternic accent din fragment.',
        callouts: ['două cadre', 'tăietura, pe accent', 'versurile, jos'],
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

        const chapters = gsap.utils.toArray<HTMLElement>(
            '.format-chapter',
            root,
        );
        const phones = chapters.map((chapter) =>
            chapter.querySelector('.format-phone'),
        );
        const copies = chapters.map((chapter) =>
            chapter.querySelector('.format-copy'),
        );
        const callouts = chapters.map((chapter) =>
            chapter.querySelectorAll('.format-callouts li'),
        );
        const backgrounds = chapters.map((chapter) =>
            chapter.querySelector('.format-backdrop'),
        );
        const blocks = chapters.map((chapter) =>
            chapter.querySelector('.highlight-shape'),
        );
        const progress = root.querySelectorAll<HTMLElement>('.progress-fill');
        const closing = root.querySelector('.formats-closing');
        const timeline = gsap.timeline({
            scrollTrigger: {
                trigger: root,
                start: 'top top',
                end: '+=2600',
                pin: true,
                scrub: 0.6,
                anticipatePin: 1,
                onUpdate: (trigger) => {
                    activeIndex.value = Math.min(
                        2,
                        Math.floor(trigger.progress * 3),
                    );
                },
            },
        });

        gsap.set(chapters.slice(1), { autoAlpha: 0 });
        gsap.set(closing, { autoAlpha: 0, y: 18 });
        gsap.set(blocks, { scaleX: 0, transformOrigin: 'left center' });
        gsap.set(progress, { scaleX: 0, transformOrigin: 'left center' });
        timeline.fromTo(
            backgrounds[0],
            { xPercent: -24, autoAlpha: 0 },
            {
                xPercent: 0,
                autoAlpha: 0.38,
                duration: 0.55,
                ease: 'power2.out',
            },
        );
        timeline.fromTo(
            phones[0],
            { y: 120, rotate: 8, autoAlpha: 0 },
            {
                y: 0,
                rotate: 0,
                autoAlpha: 1,
                duration: 0.6,
                ease: 'power3.out',
            },
        );
        timeline.fromTo(
            copies[0],
            { y: 40, autoAlpha: 0 },
            { y: 0, autoAlpha: 1, duration: 0.4, ease: 'power2.out' },
            '-=0.35',
        );
        timeline.to(
            blocks[0],
            { scaleX: 1, duration: 0.35, ease: 'power2.out' },
            '<',
        );
        timeline.fromTo(
            callouts[0],
            { x: 30, autoAlpha: 0 },
            {
                x: 0,
                autoAlpha: 1,
                duration: 0.25,
                stagger: 0.08,
                ease: 'power2.out',
            },
            '<',
        );
        timeline.to(progress[0], { scaleX: 1, duration: 0.4 }, '<');

        chapters.slice(1).forEach((chapter, offset) => {
            const index = offset + 1;
            const outgoing = chapters[index - 1];
            timeline.to(phones[index - 1], {
                yPercent: -130,
                rotate: -10,
                scale: 0.9,
                autoAlpha: 0,
                duration: 0.55,
                ease: 'power2.in',
            });
            timeline.to(
                copies[index - 1],
                { y: -40, autoAlpha: 0, duration: 0.35 },
                '<',
            );
            timeline.to(
                callouts[index - 1],
                { x: -24, autoAlpha: 0, duration: 0.25, stagger: 0.04 },
                '<',
            );
            timeline.to(
                backgrounds[index - 1],
                { xPercent: -24, autoAlpha: 0, duration: 0.55 },
                '<',
            );
            timeline.set(chapter, { autoAlpha: 1 }, '<');
            timeline.fromTo(
                phones[index],
                { yPercent: 130, rotate: 10, autoAlpha: 0 },
                {
                    yPercent: 0,
                    rotate: 0,
                    autoAlpha: 1,
                    duration: 0.65,
                    ease: 'power3.out',
                },
                '<',
            );
            timeline.fromTo(
                copies[index],
                { y: 40, autoAlpha: 0 },
                { y: 0, autoAlpha: 1, duration: 0.4, ease: 'power2.out' },
                '<+=0.12',
            );
            timeline.to(
                blocks[index],
                { scaleX: 1, duration: 0.35, ease: 'power2.out' },
                '<',
            );
            timeline.fromTo(
                callouts[index],
                { x: 30, autoAlpha: 0 },
                {
                    x: 0,
                    autoAlpha: 1,
                    duration: 0.25,
                    stagger: 0.08,
                    ease: 'power2.out',
                },
                '<',
            );
            timeline.fromTo(
                backgrounds[index],
                { xPercent: 24, autoAlpha: 0 },
                {
                    xPercent: 0,
                    autoAlpha: 0.38,
                    duration: 0.55,
                    ease: 'power2.out',
                },
                '<',
            );
            timeline.to(progress[index], { scaleX: 1, duration: 0.4 }, '<');
            timeline.to({}, { duration: 0.25 });
            if (outgoing) timeline.set(outgoing, { autoAlpha: 0 });
        });

        if (closing) {
            timeline.to(closing, { autoAlpha: 1, y: 0, duration: 0.4 });
            timeline.fromTo(
                closing.querySelector('.closing-sticker'),
                { scale: 0, rotate: -12 },
                { scale: 1, rotate: -4, duration: 0.35, ease: 'back.out(1.7)' },
                '<+=0.12',
            );
        }
        return () => {
            root.classList.remove('is-stage');
            activeIndex.value = 0;
        };
    });
});

onBeforeUnmount(() => mm?.revert());
</script>

<template>
    <section id="formate" ref="section" class="formats-section">
        <div class="formats-inner">
            <header class="formats-header">
                <div>
                    <p class="eyebrow">Formate</p>
                    <h2>Trei formate, recunoscute din prima secundă.</h2>
                </div>
                <p class="format-counter" aria-live="polite">
                    {{ formats[activeIndex].number }} <span>/ 03</span>
                </p>
            </header>

            <div class="format-list">
                <article
                    v-for="format in formats"
                    :key="format.variant"
                    class="format-chapter"
                >
                    <span class="format-backdrop" aria-hidden="true">{{
                        format.word
                    }}</span>
                    <div class="format-copy">
                        <span class="format-number" aria-hidden="true">{{
                            format.number
                        }}</span>
                        <h3>
                            <span>{{ format.title }}</span>
                            <span
                                class="title-highlight"
                                :class="`tone-${format.tone}`"
                            >
                                <span
                                    class="highlight-shape"
                                    aria-hidden="true"
                                ></span>
                                <span class="highlight-word">{{
                                    format.highlight
                                }}</span>
                            </span>
                        </h3>
                        <p class="format-description">
                            {{ format.description }}
                        </p>
                        <ul class="format-callouts" aria-hidden="true">
                            <li
                                v-for="callout in format.callouts"
                                :key="callout"
                            >
                                <span
                                    class="callout-dot"
                                    aria-hidden="true"
                                ></span
                                >{{ callout }}
                            </li>
                        </ul>
                    </div>
                    <div class="format-phone">
                        <PhoneMock :variant="format.variant" />
                    </div>
                    <span class="chapter-index" aria-hidden="true">{{
                        format.number
                    }}</span>
                </article>
            </div>
            <div class="format-progress" aria-hidden="true">
                <span
                    v-for="format in formats"
                    :key="format.number"
                    class="progress-segment"
                    ><span class="progress-fill"></span
                ></span>
            </div>
            <p class="formats-closing">
                Două fragmente × trei formate = șase clipuri verticale.
                <Sticker
                    class="closing-sticker"
                    tone="artist"
                    :tilt="-4"
                    aria-hidden="true"
                    >6 clipuri</Sticker
                >
            </p>
        </div>
    </section>
</template>

<style scoped>
.formats-section {
    position: relative;
    overflow: hidden;
    background: var(--color-night);
    padding: clamp(4rem, 9vw, 8rem) max(1.25rem, calc((100vw - 72rem) / 2));
}
.formats-inner {
    width: min(100%, 72rem);
    margin-inline: auto;
}
.formats-header {
    display: flex;
    align-items: end;
    justify-content: space-between;
    gap: 1.5rem;
    margin-bottom: clamp(2.5rem, 7vw, 5rem);
}
.eyebrow {
    margin: 0 0 0.7rem;
    color: var(--color-ai);
    font-size: 0.85rem;
    font-weight: 800;
    letter-spacing: 0.12em;
}
.formats-header h2 {
    max-width: 48rem;
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(2rem, 5vw, 4rem);
    font-weight: 800;
    line-height: 0.98;
    letter-spacing: -0.045em;
}
.format-counter {
    flex: 0 0 auto;
    margin: 0 0 0.25rem;
    font-family: var(--font-display);
    font-size: 1.4rem;
    font-weight: 800;
}
.format-counter span {
    color: var(--color-muted);
}
.format-list {
    display: grid;
    gap: clamp(2rem, 6vw, 5rem);
}
.format-chapter {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(13rem, 18rem);
    align-items: center;
    gap: clamp(2rem, 8vw, 7rem);
    min-height: 34rem;
    isolation: isolate;
    padding: clamp(1.5rem, 4vw, 3rem);
    overflow: hidden;
    border: 1px solid var(--color-line);
    border-radius: 2rem;
    background: var(--color-surface);
}
.format-chapter:nth-child(even) .format-copy {
    order: 2;
}
.format-chapter:nth-child(even) .format-phone {
    order: 1;
}
.format-copy {
    position: relative;
    z-index: 1;
}
.format-number {
    display: block;
    margin-bottom: 0.75rem;
    color: transparent;
    -webkit-text-stroke: 1px rgb(179 157 255 / 55%);
    font-family: var(--font-display);
    font-size: clamp(3rem, 6vw, 5rem);
    font-weight: 900;
    line-height: 0.9;
}
.format-copy h3 {
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(2.3rem, 5vw, 4.4rem);
    font-weight: 900;
    line-height: 0.98;
    letter-spacing: -0.05em;
}
.title-highlight {
    position: relative;
    z-index: 0;
    display: inline-block;
    margin: 0.08em 0.08em 0.08em 0;
    padding: 0.02em 0.16em 0.08em;
    color: var(--color-on-artist);
    white-space: nowrap;
}
.title-highlight.tone-artist {
    color: var(--color-on-artist);
}
.title-highlight.tone-ai {
    color: var(--color-night);
}
.title-highlight.tone-fan {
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
    background: var(--color-fan);
    transform: rotate(2deg);
}
.format-description {
    max-width: 34rem;
    margin: 1.2rem 0 0;
    color: var(--color-muted);
    font-size: clamp(1rem, 1.6vw, 1.2rem);
    line-height: 1.65;
}
.format-callouts {
    display: flex;
    flex-wrap: wrap;
    gap: 0.55rem;
    margin: 1.5rem 0 0;
    padding: 0;
    list-style: none;
}
.format-callouts li {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    border: 1px solid var(--color-line);
    border-radius: 999px;
    background: var(--color-raised);
    padding: 0.55rem 0.8rem;
    color: var(--color-ink);
    font-size: 0.82rem;
    font-weight: 650;
}
.callout-dot {
    width: 0.45rem;
    height: 0.45rem;
    flex: 0 0 auto;
    border-radius: 50%;
    background: var(--color-artist);
}
.format-chapter:nth-child(2) .callout-dot {
    background: var(--color-ai);
}
.format-chapter:nth-child(3) .callout-dot {
    background: var(--color-fan);
}
.format-phone {
    position: relative;
    z-index: 1;
    width: min(100%, 17rem);
    justify-self: center;
}
.format-backdrop {
    position: absolute;
    z-index: 0;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    color: transparent;
    -webkit-text-stroke: 1px rgb(245 241 255 / 20%);
    font-family: var(--font-display);
    font-size: clamp(5rem, 18vw, 14rem);
    font-weight: 900;
    line-height: 0.8;
    white-space: nowrap;
    pointer-events: none;
}
.format-phone :deep(.w-full) {
    width: 100%;
}
.chapter-index {
    position: absolute;
    right: 1rem;
    bottom: 0.4rem;
    color: rgb(245 241 255 / 18%);
    font-family: var(--font-display);
    font-size: 7rem;
    font-weight: 900;
    line-height: 1;
}
.formats-closing {
    margin: clamp(2.5rem, 6vw, 4rem) 0 0;
    text-align: center;
    font-family: var(--font-display);
    font-size: clamp(1.1rem, 2.5vw, 1.8rem);
    font-weight: 800;
}
.closing-sticker {
    display: inline-flex;
    vertical-align: middle;
    margin-left: 0.5rem;
}
.format-progress {
    display: none;
}
.is-stage.formats-section {
    height: 100svh;
    min-height: 100svh;
    padding-block: clamp(1rem, 2.8svh, 2rem);
}
.is-stage .formats-inner {
    position: relative;
    height: 100%;
}
.is-stage .formats-header {
    position: absolute;
    z-index: 4;
    inset: 0 0 auto;
    align-items: start;
    margin: 0;
}
.is-stage .eyebrow {
    margin-bottom: 0.35rem;
}
.is-stage .formats-header h2 {
    max-width: 46rem;
    font-size: clamp(1.45rem, 3.2vw, 2.7rem);
    line-height: 0.96;
}
.is-stage .format-counter {
    padding-top: 0.35rem;
}
.is-stage .format-list {
    position: absolute;
    inset: 5.2rem 0 4.5rem;
    display: block;
}
.is-stage .format-chapter {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr);
    align-items: center;
    gap: clamp(1rem, 3vw, 2.5rem);
    min-height: 0;
    padding: 0;
    overflow: visible;
    border: 0;
    background: transparent;
}
.is-stage .format-copy {
    grid-column: 1;
    grid-row: 1;
    z-index: 2;
}
.is-stage .format-copy h3 {
    font-size: clamp(2.2rem, 4vw, 4rem);
}
.is-stage .format-number {
    margin-bottom: 0.4rem;
    font-size: clamp(2.8rem, 5vw, 4.5rem);
}
.is-stage .format-description {
    margin-top: 0.8rem;
    font-size: clamp(0.92rem, 1.3vw, 1.1rem);
    line-height: 1.45;
}
.is-stage .format-phone {
    grid-column: 2;
    grid-row: 1;
    width: min(100%, 22rem, calc(61svh * 9 / 16));
}
.is-stage .format-backdrop {
    z-index: 0;
    top: 50%;
    left: 50%;
    opacity: 0.38;
    white-space: nowrap;
    -webkit-text-stroke-width: 2px;
    font-size: clamp(8rem, 30vw, 28rem);
}
.is-stage .chapter-index {
    display: none;
}
.is-stage .format-callouts {
    position: absolute;
    top: 50%;
    left: calc(200% + 1.4rem);
    display: grid;
    width: min(30vw, 19rem);
    margin: 0;
    transform: translateY(-50%);
}
.is-stage .format-callouts li {
    position: relative;
    width: fit-content;
    max-width: 100%;
    border-color: rgb(255 255 255 / 14%);
    background: rgb(40 27 74 / 94%);
    font-size: clamp(0.72rem, 1vw, 0.9rem);
}
.is-stage .format-callouts li::before {
    position: absolute;
    top: 50%;
    right: 100%;
    width: clamp(1.3rem, 3vw, 3rem);
    height: 1px;
    background: rgb(245 241 255 / 40%);
    content: '';
}
.is-stage .format-progress {
    position: absolute;
    z-index: 4;
    right: 0;
    bottom: 0.45rem;
    left: 0;
    display: flex;
    gap: 0.45rem;
}
.is-stage .progress-segment {
    height: 3px;
    flex: 1;
    overflow: hidden;
    border-radius: 999px;
    background: rgb(255 255 255 / 18%);
}
.is-stage .progress-fill {
    display: block;
    width: 100%;
    height: 100%;
    transform: scaleX(0);
    border-radius: inherit;
    background: var(--color-artist);
}
.is-stage .formats-closing {
    position: absolute;
    z-index: 4;
    right: 0;
    bottom: 1.25rem;
    left: 0;
    margin: 0;
    font-size: clamp(0.88rem, 1.5vw, 1.15rem);
}
@media (max-width: 1023px) {
    .is-stage.formats-section {
        padding-inline: 1rem;
    }
    .is-stage .formats-header h2 {
        max-width: 26rem;
        font-size: clamp(1.35rem, 5vw, 2rem);
    }
    .is-stage .format-list {
        inset: 5rem 0 4.5rem;
    }
    .is-stage .format-chapter {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: 1fr auto;
        align-content: center;
        gap: clamp(0.5rem, 1.5svh, 1rem);
    }
    .is-stage .format-phone {
        grid-column: 1;
        grid-row: 1;
        width: min(54vw, 26rem, calc(46svh * 9 / 16));
    }
    .is-stage .format-copy {
        grid-column: 1;
        grid-row: 2;
        width: min(100%, 34rem);
        justify-self: center;
        text-align: center;
    }
    .is-stage .format-copy h3 {
        font-size: clamp(1.65rem, 5.2vw, 2.8rem);
    }
    .is-stage .format-number {
        margin: 0 0 0.25rem;
        font-size: clamp(2rem, 6vw, 3rem);
    }
    .is-stage .format-description {
        margin: 0.45rem auto 0;
        font-size: clamp(0.82rem, 2.3vw, 1rem);
        line-height: 1.35;
    }
    .is-stage .format-callouts {
        display: none;
    }
    .is-stage .format-backdrop {
        font-size: clamp(8rem, 42vw, 22rem);
    }
}
@media (max-width: 720px) {
    .formats-section {
        padding-inline: 1rem;
    }
    .formats-header {
        align-items: start;
    }
    .format-counter {
        font-size: 1rem;
    }
    .format-chapter {
        grid-template-columns: minmax(0, 1fr);
        gap: 1.5rem;
        min-height: 0;
        padding: 1.25rem;
    }
    .format-chapter:nth-child(even) .format-copy,
    .format-chapter:nth-child(even) .format-phone {
        order: initial;
    }
    .format-phone {
        width: min(47vw, 15rem);
    }
    .format-callouts {
        gap: 0.4rem;
    }
    .format-callouts li {
        font-size: 0.75rem;
    }
    .chapter-index {
        font-size: 5rem;
    }
}
</style>
