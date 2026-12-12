<script setup lang="ts">
import Sticker from '@/components/Sticker.vue';

const qrCells = Array.from({ length: 21 * 21 }, (_, index) => {
    const row = Math.floor(index / 21);
    const col = index % 21;
    for (const [top, left] of [
        [0, 0],
        [0, 14],
        [14, 0],
    ]) {
        const innerRow = row - top;
        const innerCol = col - left;
        if (innerRow >= 0 && innerRow < 7 && innerCol >= 0 && innerCol < 7) {
            return (
                innerRow === 0 ||
                innerRow === 6 ||
                innerCol === 0 ||
                innerCol === 6 ||
                (innerRow >= 2 &&
                    innerRow <= 4 &&
                    innerCol >= 2 &&
                    innerCol <= 4)
            );
        }
    }
    return (row * 17 + col * 13 + row * col) % 5 < 2;
});
const fanClips = [
    'fan-1.webp',
    'fan-3.webp',
    'fan-4.webp',
    'clip-tranzitie.webp',
];
const confetti = Array.from({ length: 28 }, (_, index) => ({
    angle: Number((index * (360 / 28)).toFixed(2)),
    distance: 44 + (index % 4) * 13,
    tone: ['bg-fan', 'bg-fan', 'bg-fan', 'bg-ai', 'bg-artist'][index % 5],
}));
</script>

<template>
    <article
        class="story-panel relative flex min-h-svh items-center px-4 py-12 sm:px-8 lg:px-14"
    >
        <span
            class="panel-number pointer-events-none absolute top-12 right-6 font-display text-[clamp(8rem,22vw,18rem)] leading-none font-extrabold text-transparent opacity-20 lg:top-16 lg:right-12"
            style="-webkit-text-stroke: 1px rgb(245 241 255 / 0.35)"
            >04</span
        >
        <div
            class="panel-layout relative z-10 mx-auto grid w-full max-w-7xl items-center gap-6 lg:grid-cols-[5fr_7fr] lg:gap-10"
        >
            <header class="panel-copy max-w-xl">
                <h3
                    class="font-display text-[clamp(2rem,4.5vw,4rem)] leading-[0.95] font-extrabold tracking-tight"
                >
                    <span
                        class="title-word relative z-0 inline-block px-2 text-on-artist"
                        ><i
                            class="title-wipe absolute inset-0 -z-10 -rotate-2 rounded-sm bg-fan"
                        ></i
                        >Fanii</span
                    >
                    își fac versiunea
                </h3>
                <p
                    class="mt-3 max-w-md text-sm leading-relaxed text-muted sm:text-base"
                >
                    Scanează codul QR, filmează un obiect și își salvează
                    clipul.
                </p>
            </header>
            <div
                class="panel-visual relative grid min-w-0 grid-cols-[auto_1fr] items-center gap-3 rounded-[1.75rem] border border-line bg-surface p-3 shadow-2xl shadow-black/20 sm:gap-5 sm:p-5"
                aria-hidden="true"
            >
                <div
                    class="qr-tile self-start rounded-2xl border-4 border-artist bg-white p-2 sm:p-3"
                >
                    <div
                        class="grid size-16 grid-cols-[repeat(21,minmax(0,1fr))] grid-rows-[repeat(21,minmax(0,1fr))] gap-px sm:size-24"
                    >
                        <i
                            v-for="(dark, index) in qrCells"
                            :key="index"
                            :class="dark ? 'bg-night' : 'bg-white'"
                        ></i>
                    </div>
                    <span
                        class="mt-1 block max-w-24 text-center text-[9px] leading-tight text-night sm:text-[10px]"
                        >fără cont, direct din cameră</span
                    >
                </div>
                <div
                    class="phone-frame mx-auto w-[min(48vw,14rem)] rounded-[2rem] border-[5px] border-night bg-night p-1.5 shadow-xl sm:w-[min(30vw,17rem)]"
                >
                    <div
                        class="phone-screen relative overflow-hidden rounded-[1.5rem] bg-raised"
                    >
                        <div
                            class="phone-state phone-start relative min-h-32 p-3 text-center sm:min-h-40"
                        >
                            <p class="text-[9px] font-semibold text-muted">
                                Ce să filmezi
                            </p>
                            <p class="mt-1 font-display text-sm font-bold">
                                Filmează ce ai în față
                            </p>
                            <img
                                class="mx-auto mt-2 h-16 w-12 rounded-lg bg-raised object-cover sm:h-20 sm:w-14"
                                src="/images/landing/clip-festival.webp"
                                alt=""
                                loading="lazy"
                                decoding="async"
                            />
                        </div>
                        <div
                            class="phone-state phone-record relative min-h-36 overflow-hidden p-3 text-center sm:min-h-44"
                        >
                            <img
                                class="absolute inset-0 h-full w-full object-cover"
                                src="/images/landing/fan-2.webp"
                                alt=""
                                loading="lazy"
                                decoding="async"
                            />
                            <span class="absolute inset-0 bg-night/35"></span
                            ><span
                                class="relative rounded-full bg-fan px-2 py-1 text-[9px] font-bold text-on-artist"
                                >● REC</span
                            >
                            <p
                                class="relative mt-3 font-display text-xs leading-tight font-extrabold text-white"
                            >
                                Toată gașca-n
                                <span class="bg-artist px-1 text-on-artist"
                                    >mașină,</span
                                ><br />geamurile jos
                            </p>
                            <span
                                class="relative mx-auto mt-3 grid size-9 place-items-center rounded-full bg-fan/50 sm:size-11"
                            >
                                <svg
                                    class="rec-ring absolute inset-0 size-full -rotate-90"
                                    viewBox="0 0 44 44"
                                    aria-hidden="true"
                                >
                                    <circle
                                        class="rec-progress"
                                        cx="22"
                                        cy="22"
                                        r="19"
                                        fill="none"
                                        stroke="var(--color-fan)"
                                        stroke-width="3"
                                        stroke-dasharray="119.4"
                                        stroke-dashoffset="119.4"
                                    />
                                </svg>
                                <i class="size-3 rounded-full bg-fan"></i>
                            </span>
                        </div>
                        <div
                            class="phone-state phone-done relative min-h-32 p-3 text-center sm:min-h-40"
                        >
                            <p class="font-display text-xs font-bold">
                                Clipul tău e gata
                            </p>
                            <img
                                class="mx-auto mt-2 h-16 w-12 rounded-lg bg-raised object-cover sm:h-20 sm:w-14"
                                src="/images/landing/fan-2.webp"
                                alt=""
                                loading="lazy"
                                decoding="async"
                            />
                            <span
                                class="mt-2 inline-block rounded bg-night/80 px-2 py-1 text-[8px] font-semibold text-ink"
                                >Montaj asistat de AI</span
                            >
                            <p
                                class="mx-auto mt-1 w-fit rounded-full bg-fan px-2 py-1 text-[9px] font-bold text-on-artist"
                            >
                                Descarcă clipul
                            </p>
                        </div>
                    </div>
                </div>
                <div
                    class="fan-clips absolute right-2 bottom-2 flex -translate-y-1 gap-1 sm:right-4 sm:bottom-4 sm:gap-2"
                >
                    <img
                        v-for="(clip, index) in fanClips"
                        :key="clip"
                        class="fan-clip aspect-[9/16] w-8 rounded-md border border-fan bg-raised object-cover shadow-lg sm:w-12"
                        :class="`fan-clip-${index + 1}`"
                        :src="`/images/landing/${clip}`"
                        alt=""
                        loading="lazy"
                        decoding="async"
                    />
                </div>
                <Sticker
                    class="fans-sticker absolute top-2 right-3 z-20"
                    tone="fan"
                    :tilt="3"
                    >♥ filmarea fanului</Sticker
                >
                <div class="fan-confetti pointer-events-none absolute inset-0">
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
.story-scene.is-horizontal .phone-frame {
    width: auto;
    height: min(60svh, 34rem);
    aspect-ratio: 9 / 19.5;
}

.story-scene.is-horizontal .phone-screen {
    height: 100%;
}

.story-scene.is-horizontal .phone-state {
    position: absolute;
    inset: 0;
    min-height: 100%;
}

.story-scene.is-horizontal .phone-done {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
}

.story-scene.is-horizontal .phone-done img {
    width: auto;
    height: 60%;
    max-height: 60%;
    aspect-ratio: 9 / 16;
    margin-top: 0.5rem;
}

.story-scene.is-horizontal .phone-done > span {
    margin-top: 0.5rem;
}

.story-scene.is-horizontal .phone-done > p:last-child {
    margin-top: 0.375rem;
}

@media (max-width: 375px) and (max-height: 700px) {
    .story-scene.is-horizontal .phone-frame {
        height: min(48svh, 20rem);
    }
}
</style>
