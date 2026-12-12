<script setup lang="ts">
import Sticker from '@/components/Sticker.vue';

const bars = Array.from({ length: 48 }, (_, index) =>
    Number((18 + ((Math.sin(index * 0.43) + 1) / 2) * 78).toFixed(2)),
);
const files = [
    { icon: '♪', label: 'piesa.mp3', tone: 'bg-artist' },
    { icon: '≡', label: 'versuri.lrc', tone: 'bg-ai' },
    { icon: '▣', label: 'imagini', tone: 'bg-fan' },
];
const photos = [
    'clip-pov.webp',
    'clip-mesaj.webp',
    'clip-tranzitie.webp',
    'clip-festival.webp',
];
</script>

<template>
    <article
        class="story-panel relative flex min-h-svh items-center px-4 py-12 sm:px-8 lg:px-14"
    >
        <span
            class="panel-number pointer-events-none absolute top-12 right-6 font-display text-[clamp(8rem,22vw,18rem)] leading-none font-extrabold text-transparent opacity-20 lg:top-16 lg:right-12"
            style="-webkit-text-stroke: 1px rgb(245 241 255 / 0.35)"
            >01</span
        >
        <div
            class="panel-layout relative z-10 mx-auto grid w-full max-w-7xl items-center gap-6 lg:grid-cols-[5fr_7fr] lg:gap-10"
        >
            <header class="panel-copy max-w-xl">
                <h3
                    class="font-display text-[clamp(2rem,4.5vw,4rem)] leading-[0.95] font-extrabold tracking-tight"
                >
                    Tu încarci
                    <span
                        class="title-word relative z-0 inline-block px-2 text-on-artist"
                        ><i
                            class="title-wipe absolute inset-0 -z-10 -rotate-2 rounded-sm bg-artist"
                        ></i
                        >piesa</span
                    >
                </h3>
                <p
                    class="mt-3 max-w-md text-sm leading-relaxed text-muted sm:text-base"
                >
                    Audio, versuri sincronizate și câteva imagini.
                </p>
            </header>
            <div
                class="panel-visual relative rounded-[1.75rem] border border-line bg-surface p-4 shadow-2xl shadow-black/20 sm:p-6"
                aria-hidden="true"
            >
                <div class="flex flex-wrap gap-2">
                    <span
                        v-for="file in files"
                        :key="file.label"
                        class="file-chip flex items-center gap-2 rounded-full border border-line bg-raised px-3 py-2 text-xs font-semibold sm:text-sm"
                    >
                        <i class="size-2.5 rounded-full" :class="file.tone"></i
                        >{{ file.icon }} {{ file.label }}
                    </span>
                </div>
                <div
                    class="mt-5 flex items-center justify-center gap-1 sm:gap-2"
                >
                    <img
                        v-for="(photo, index) in photos"
                        :key="photo"
                        class="thumb aspect-[9/16] w-[16%] max-w-24 rounded-xl border border-line bg-raised object-cover shadow-lg"
                        :class="`thumb-${index + 1}`"
                        :src="`/images/landing/${photo}`"
                        alt=""
                        loading="lazy"
                        decoding="async"
                    />
                </div>
                <div
                    class="mt-5 flex h-10 items-end gap-[2px] overflow-hidden rounded-lg bg-raised px-2 py-1 sm:h-14"
                >
                    <i
                        v-for="(height, index) in bars"
                        :key="index"
                        class="upload-bar min-w-0 flex-1 rounded-t-sm bg-ai/70"
                        :style="{ height: `${height}%` }"
                    ></i>
                </div>
                <div
                    class="mt-4 space-y-2 border-l-2 border-artist/70 pl-3 font-mono text-[11px] leading-relaxed sm:text-xs"
                >
                    <p class="lyric-line">
                        <span class="mr-2 text-ai">0:08</span>Toată gașca-n
                        mașină, geamurile jos
                    </p>
                    <p class="lyric-line">
                        <span class="mr-2 text-ai">0:12</span>Nu mă suna mâine,
                        azi sunt pe plajă
                    </p>
                    <p class="lyric-line">
                        <span class="mr-2 text-ai">0:16</span>Și nu-mi pasă cât
                        e ceasul
                    </p>
                </div>
                <Sticker class="absolute -top-3 right-4" tone="artist" :tilt="3"
                    >✓ gata de montaj</Sticker
                >
            </div>
        </div>
    </article>
</template>
