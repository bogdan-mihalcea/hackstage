<script setup lang="ts">
import PhoneMock from '@/components/PhoneMock.vue';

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
</script>

<template>
    <section
        id="formate"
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
                        <span class="title-highlight tone-ai"
                            ><span
                                class="highlight-shape"
                                aria-hidden="true"
                            ></span
                            ><span class="highlight-word"
                                >Trei formate,</span
                            ></span
                        >
                        <span class="block"
                            >recunoscute din prima secundă.</span
                        >
                    </h2>
                    <p
                        class="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg"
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

            <div class="format-list mt-16 grid gap-8 lg:mt-24">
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
                    <div
                        class="format-phone relative z-10 mx-auto w-[min(48vw,17rem,calc(44svh*9/16))] lg:w-full"
                        aria-hidden="true"
                    >
                        <PhoneMock :variant="format.variant" />
                    </div>
                </article>
            </div>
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
    -webkit-text-stroke: 1px rgb(179 157 255 / 70%);
}
.format-backdrop {
    color: transparent;
    opacity: 0.22;
    -webkit-text-stroke: 1px rgb(245 241 255 / 45%);
}
.format-phone :deep(.w-full) {
    width: 100%;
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
</style>
