<script setup lang="ts">
import Sticker from '@/components/Sticker.vue';

const confetti = Array.from({ length: 28 }, (_, index) => ({
    angle: Number((index * (360 / 28)).toFixed(2)),
    distance: 42 + (index % 4) * 14,
    tone: ['bg-artist', 'bg-ai', 'bg-fan'][index % 3],
}));
</script>

<template>
    <article
        class="story-panel relative flex min-h-svh items-center px-4 py-12 sm:px-8 lg:px-14"
    >
        <span
            class="panel-number pointer-events-none absolute top-12 right-6 font-display text-[clamp(8rem,22vw,18rem)] leading-none font-extrabold text-transparent opacity-20 lg:top-16 lg:right-12"
            style="-webkit-text-stroke: 1px rgb(245 241 255 / 0.35)"
            >03</span
        >
        <div
            class="panel-layout relative z-10 mx-auto grid w-full max-w-7xl items-center gap-6 lg:grid-cols-[5fr_7fr] lg:gap-10"
        >
            <header class="panel-copy max-w-xl">
                <h3
                    class="font-display text-[clamp(2rem,4.5vw,4rem)] leading-[0.95] font-extrabold tracking-tight"
                >
                    Tu corectezi și
                    <span
                        class="title-word relative z-0 inline-block px-2 text-on-artist"
                        ><i
                            class="title-wipe absolute inset-0 -z-10 -rotate-2 rounded-sm bg-artist"
                        ></i
                        >aprobi</span
                    >
                </h3>
                <p
                    class="mt-3 max-w-md text-sm leading-relaxed text-muted sm:text-base"
                >
                    Spui în cuvinte ce vrei schimbat. Originalul rămâne.
                </p>
            </header>
            <div
                class="panel-visual grid min-w-0 grid-cols-1 gap-3 rounded-[1.75rem] border border-line bg-surface p-3 shadow-2xl shadow-black/20 sm:grid-cols-[minmax(8rem,0.75fr)_minmax(0,1.25fr)] sm:items-center sm:gap-4 sm:p-5"
                aria-hidden="true"
            >
                <div
                    class="approved-frame relative mx-auto h-[min(34svh,16rem)] w-[min(44vw,11rem)] overflow-hidden rounded-2xl border-2 border-artist bg-raised shadow-xl sm:h-[min(56svh,32rem)] sm:w-full"
                >
                    <img
                        class="h-full w-full object-cover"
                        src="/images/landing/clip-pov.webp"
                        alt=""
                        loading="lazy"
                        decoding="async"
                    />
                    <img
                        class="approved-swap absolute inset-0 h-full w-full object-cover"
                        src="/images/landing/clip-festival.webp"
                        alt=""
                        loading="lazy"
                        decoding="async"
                    />
                    <span
                        class="version-chip absolute top-2 left-2 rounded bg-night/85 px-2 py-1 text-[10px] font-bold text-ink"
                        >v2</span
                    >
                    <Sticker
                        class="approved-sticker absolute right-1 bottom-2 left-1 justify-center"
                        tone="artist"
                        :tilt="-3"
                        >✓ aprobat de tine</Sticker
                    >
                </div>
                <div
                    class="correction-panel min-w-0 rounded-2xl border border-line bg-raised p-3 sm:p-4"
                >
                    <div
                        class="correction-input rounded-xl border border-line bg-night/60 px-3 py-2 text-xs leading-relaxed text-ink sm:text-sm"
                    >
                        <span class="correction-text"
                            >Înlocuiește primul cadru cu mulțimea de la
                            festival.</span
                        ><i
                            class="caret ml-0.5 inline-block h-4 w-px bg-artist align-middle"
                        ></i>
                    </div>
                    <div
                        class="understood-card mt-3 rounded-xl border border-line bg-surface p-3"
                    >
                        <h4
                            class="mb-2 font-display text-sm font-bold text-ink"
                        >
                            Ce am înțeles
                        </h4>
                        <p
                            class="understood-row text-xs leading-relaxed sm:text-sm"
                        >
                            <span class="text-artist">✓</span> Cadrul 1: mașină
                            cu gașca la apus → mulțime la festival
                        </p>
                        <p
                            class="understood-row mt-2 text-xs leading-relaxed text-muted"
                        >
                            Am păstrat neschimbate 6 elemente
                        </p>
                    </div>
                    <div
                        class="mt-3 flex flex-wrap items-center justify-between gap-2"
                    >
                        <span
                            class="approve-pill rounded-full border border-artist px-3 py-1.5 text-xs font-bold text-artist"
                            >Aprobă v2</span
                        >
                        <span class="text-[10px] text-muted"
                            >Versiunea originală rămâne disponibilă</span
                        >
                    </div>
                </div>
                <div
                    class="approval-confetti pointer-events-none absolute inset-0"
                >
                    <i
                        v-for="(piece, index) in confetti"
                        :key="index"
                        class="confetti-piece absolute top-1/2 left-1/2 h-1.5 w-2 rounded-sm opacity-0"
                        :class="piece.tone"
                        :data-angle="piece.angle"
                        :data-distance="piece.distance"
                    ></i>
                </div>
            </div>
        </div>
    </article>
</template>

<style scoped>
@media (max-width: 639px) and (max-height: 700px) {
    .approved-frame {
        height: min(26svh, 11rem);
    }

    .understood-row:nth-of-type(2) {
        display: none;
    }
}
</style>
