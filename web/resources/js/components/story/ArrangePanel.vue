<script setup lang="ts">
import Sticker from '@/components/Sticker.vue';

const bars = Array.from({ length: 64 }, (_, index) =>
    Number(
        (
            15 +
            ((Math.sin(index * 0.39) + Math.sin(index * 0.15 + 1.1) + 2) / 4) *
                80
        ).toFixed(2),
    ),
);
const groups: Array<
    Array<{ image: string; label: string; position?: string }>
> = [
    [
        { image: 'clip-pov.webp', label: 'Scenă POV' },
        { image: 'clip-mesaj.webp', label: 'Mesaj netrimis' },
        { image: 'clip-tranzitie.webp', label: 'Tranziție pe accent' },
    ],
    [
        {
            image: 'festival-crowd.webp',
            label: 'Scenă POV',
            position: 'object-[82%_center]',
        },
        {
            image: 'hero-festival.webp',
            label: 'Mesaj netrimis',
            position: 'object-[63%_center]',
        },
        {
            image: 'festival-crowd.webp',
            label: 'Tranziție pe accent',
            position: 'object-[42%_center]',
        },
    ],
];
</script>

<template>
    <article
        class="story-panel relative flex min-h-svh items-center px-4 py-12 sm:px-8 lg:px-14"
    >
        <span
            class="panel-number pointer-events-none absolute top-12 right-6 font-display text-[clamp(8rem,22vw,18rem)] leading-none font-extrabold text-transparent opacity-20 lg:top-16 lg:right-12"
            style="-webkit-text-stroke: 1px rgb(245 241 255 / 0.35)"
            >02</span
        >
        <div
            class="panel-layout relative z-10 mx-auto grid w-full max-w-7xl items-center gap-6 lg:grid-cols-[5fr_7fr] lg:gap-10"
        >
            <header class="panel-copy max-w-xl">
                <h3
                    class="font-display text-[clamp(2rem,4.5vw,4rem)] leading-[0.95] font-extrabold tracking-tight"
                >
                    AI-ul
                    <span
                        class="title-word relative z-0 inline-block px-2 text-on-artist"
                        ><i
                            class="title-wipe absolute inset-0 -z-10 -rotate-2 rounded-sm bg-ai"
                        ></i
                        >alege</span
                    >
                    și montează
                </h3>
                <p
                    class="mt-3 max-w-md text-sm leading-relaxed text-muted sm:text-base"
                >
                    Două fragmente de 7–15 secunde, în trei formate.
                </p>
            </header>
            <div
                class="panel-visual relative rounded-[1.75rem] border border-line bg-surface p-3 shadow-2xl shadow-black/20 sm:p-5"
                aria-hidden="true"
            >
                <div
                    class="song-map relative rounded-xl bg-raised px-2 pt-5 pb-2 sm:px-4"
                >
                    <span
                        class="absolute top-1 left-3 text-[10px] font-semibold text-muted"
                        >Harta piesei</span
                    >
                    <div
                        class="relative flex h-10 items-end gap-[2px] overflow-hidden sm:h-14"
                    >
                        <i
                            v-for="(height, index) in bars"
                            :key="index"
                            class="map-bar min-w-0 flex-1 rounded-t-sm bg-ai/45"
                            :style="{ height: `${height}%` }"
                        ></i>
                        <div
                            class="selection-window selection-one absolute top-0 bottom-0 left-[14%] w-[20%] rounded-lg border-2 border-ai"
                        >
                            <span
                                class="absolute -top-4 left-1 rounded bg-ai px-1.5 py-0.5 text-[9px] font-bold text-on-artist sm:text-[10px]"
                                >AI 1 · vers</span
                            >
                        </div>
                        <div
                            class="selection-window selection-two absolute top-0 bottom-0 left-[53%] w-[21%] rounded-lg border-2 border-ai"
                        >
                            <span
                                class="absolute -top-4 left-1 rounded bg-ai px-1.5 py-0.5 text-[9px] font-bold text-on-artist sm:text-[10px]"
                                >AI 2 · refren</span
                            >
                        </div>
                    </div>
                    <Sticker
                        class="selection-sticker absolute top-0 right-3 z-10"
                        tone="ai"
                        :tilt="-3"
                        >✦ ales de AI</Sticker
                    >
                </div>
                <div
                    class="clip-groups mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4"
                >
                    <div
                        v-for="(group, groupIndex) in groups"
                        :key="groupIndex"
                        class="clip-group min-w-0"
                    >
                        <h4
                            class="mb-1.5 text-[10px] font-bold text-muted sm:text-xs"
                        >
                            Fragmentul {{ groupIndex + 1 }}
                        </h4>
                        <div class="grid grid-cols-3 gap-1.5 sm:gap-2">
                            <div
                                v-for="clip in group"
                                :key="clip.label + clip.image"
                                class="clip-card min-w-0"
                            >
                                <div
                                    class="relative aspect-[9/16] overflow-hidden rounded-lg border border-line bg-raised"
                                >
                                    <img
                                        class="h-full w-full object-cover"
                                        :class="clip.position"
                                        :src="`/images/landing/${clip.image}`"
                                        alt=""
                                        loading="lazy"
                                        decoding="async"
                                    />
                                    <span
                                        class="absolute top-1 left-1 rounded bg-night/80 px-1 py-0.5 text-[9px] font-bold text-ink"
                                        >v1</span
                                    >
                                </div>
                                <p
                                    class="mt-1 truncate text-[9px] leading-tight text-muted sm:text-[11px]"
                                >
                                    {{ clip.label }}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </article>
</template>
