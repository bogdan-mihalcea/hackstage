<script setup lang="ts">
const steps = [
    {
        number: '1',
        color: 'text-artist border-artist/40 bg-artist/10',
        title: 'Tu încarci piesa',
        detail: 'Audio, versuri sincronizate și câteva imagini.',
    },
    {
        number: '2',
        color: 'text-ai border-ai/40 bg-ai/10',
        title: 'AI-ul alege și montează',
        detail: 'Două fragmente de 7–15 secunde, în trei formate.',
    },
    {
        number: '3',
        color: 'text-artist border-artist/40 bg-artist/10',
        title: 'Tu corectezi și aprobi',
        detail: 'Spui în cuvinte ce vrei schimbat. Originalul rămâne.',
    },
    {
        number: '4',
        color: 'text-fan border-fan/40 bg-fan/10',
        title: 'Fanii își fac versiunea',
        detail: 'Scanează codul QR, filmează un obiect și își salvează clipul.',
    },
];
const bars = Array.from({ length: 56 }, (_, index) => {
    const rhythm = Math.sin(index * 0.47) + Math.sin(index * 0.19 + 1.3);
    return Math.round(18 + ((rhythm + 2) / 4) * 82);
});
const clips = [
    { image: 'clip-pov.webp', label: 'Scenă POV' },
    { image: 'clip-mesaj.webp', label: 'Mesaj netrimis' },
    { image: 'clip-tranzitie.webp', label: 'Tranziție pe accent' },
    {
        image: 'clip-pov.webp',
        label: 'Scenă POV',
        position: 'object-[center_30%]',
    },
    {
        image: 'clip-mesaj.webp',
        label: 'Mesaj netrimis',
        position: 'object-[center_65%]',
    },
    {
        image: 'clip-tranzitie.webp',
        label: 'Tranziție pe accent',
        position: 'object-[center_40%]',
    },
];
const fans = ['fan-1.webp', 'fan-2.webp', 'fan-3.webp', 'fan-4.webp'];
const qrCells = Array.from({ length: 81 }, (_, index) => {
    const row = Math.floor(index / 9),
        col = index % 9;
    const finder = (r: number, c: number) =>
        row >= r &&
        row < r + 3 &&
        col >= c &&
        col < c + 3 &&
        (row === r ||
            row === r + 2 ||
            col === c ||
            col === c + 2 ||
            (row === r + 1 && col === c + 1));
    return (
        finder(0, 0) ||
        finder(0, 6) ||
        finder(6, 0) ||
        (index * 13 + row * 7) % 4 !== 0
    );
});
const confetti = Array.from({ length: 24 }, (_, index) => ({
    angle: index * 15,
    distance: 36 + (index % 4) * 12,
    color: ['bg-artist', 'bg-ai', 'bg-fan'][index % 3],
}));
</script>

<template>
    <section
        id="ce-iese"
        class="flex min-h-svh items-center py-7 sm:py-10 lg:py-16"
    >
        <div
            class="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-5 px-4 sm:px-5 lg:grid-cols-[5fr_7fr] lg:gap-10"
        >
            <div>
                <h2
                    class="mb-3 font-display text-3xl font-extrabold tracking-tight sm:text-4xl"
                >
                    Ce iese dintr-o piesă
                </h2>
                <ol class="grid grid-cols-2 gap-2 lg:grid-cols-1 lg:gap-4">
                    <li
                        v-for="step in steps"
                        :key="step.number"
                        class="step flex gap-2.5 rounded-xl border border-line bg-surface/60 p-2.5 sm:p-3"
                        :data-step="step.number"
                    >
                        <span
                            class="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border text-xs font-bold"
                            :class="step.color"
                            >{{ step.number }}</span
                        >
                        <span
                            ><strong
                                class="block text-xs leading-snug sm:text-sm"
                                >{{ step.title }}</strong
                            ><span
                                class="mt-1 block text-[0.65rem] leading-snug text-muted sm:text-xs"
                                >{{ step.detail }}</span
                            ></span
                        >
                    </li>
                </ol>
            </div>

            <div
                class="relative rounded-2xl border border-line bg-surface p-3 sm:p-4"
                aria-hidden="true"
            >
                <div class="mb-2 flex items-center justify-between">
                    <span class="text-[0.65rem] font-semibold text-muted"
                        >Piesa ta</span
                    ><span
                        class="rounded-full border border-ai/30 bg-ai/15 px-2 py-0.5 text-[0.6rem] font-semibold text-ai"
                        >piesa ta</span
                    >
                </div>
                <div
                    class="relative flex h-10 items-end gap-[2px] px-1 sm:h-12"
                >
                    <span
                        v-for="(height, index) in bars"
                        :key="index"
                        class="bar min-w-0 flex-1 rounded-t-sm bg-ai/55"
                        :style="{ height: `${height}%` }"
                    ></span>
                    <div
                        class="selection absolute inset-y-0 z-10 rounded-md border-2 border-artist"
                        style="left: 52%; width: 20%"
                    >
                        <span
                            class="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-full rounded-t bg-night px-1.5 py-0.5 text-[0.55rem] font-semibold whitespace-nowrap text-artist"
                            >fragmentul ales · 7–15 s</span
                        >
                    </div>
                </div>
                <div
                    class="correction mt-3 flex items-center gap-2 rounded-full border border-line bg-raised px-3 py-2"
                >
                    <span
                        class="min-w-0 flex-1 truncate text-[0.6rem] text-ink sm:text-xs"
                        >Înlocuiește primul cadru cu cana de pe birou.</span
                    ><span
                        class="shrink-0 rounded-full bg-artist/15 px-2 py-1 text-[0.55rem] font-semibold text-artist"
                        >corectura ta</span
                    >
                </div>

                <div
                    class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-6 sm:gap-1.5"
                >
                    <div
                        v-for="group in [0, 1]"
                        :key="group"
                        class="col-span-1 grid grid-cols-3 gap-1 sm:col-span-3 sm:gap-1.5"
                    >
                        <div
                            v-for="(clip, item) in clips.slice(
                                group * 3,
                                group * 3 + 3,
                            )"
                            :key="item"
                            class="clip min-w-0"
                        >
                            <p
                                v-if="item === 0"
                                class="mb-1 truncate text-[0.52rem] font-semibold text-muted sm:text-[0.6rem]"
                            >
                                Fragmentul {{ group + 1 }}
                            </p>
                            <div
                                v-else
                                class="mb-1 h-[0.65rem] sm:h-[0.75rem]"
                            ></div>
                            <div
                                class="relative aspect-[9/16] overflow-hidden rounded-lg border border-line bg-raised"
                                :class="
                                    group === 0 && item === 0
                                        ? 'approved-frame border-[1.5px] border-artist'
                                        : ''
                                "
                            >
                                <img
                                    class="h-full w-full object-cover"
                                    :class="clip.position"
                                    :src="`/images/landing/${clip.image}`"
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                />
                                <img
                                    v-if="group === 0 && item === 0"
                                    class="swap absolute inset-0 h-full w-full object-cover"
                                    src="/images/landing/fan-1.webp"
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                />
                                <span
                                    class="absolute top-1 left-1 rounded bg-night/80 px-1 py-0.5 text-[0.5rem] font-bold text-ink"
                                    >{{
                                        group === 0 && item === 0 ? 'v2' : 'v1'
                                    }}</span
                                >
                                <span
                                    v-if="group === 0 && item === 0"
                                    class="approved absolute right-1 bottom-1 left-1 rounded bg-artist px-1 py-0.5 text-center text-[0.5rem] font-bold text-on-artist"
                                    >✓ Aprobat</span
                                >
                            </div>
                            <p
                                class="mt-1 truncate text-[0.48rem] leading-tight text-muted sm:text-[0.55rem]"
                            >
                                {{ clip.label }}
                            </p>
                        </div>
                    </div>
                </div>

                <div
                    class="fans mt-3 flex items-end gap-2 border-t border-line pt-3"
                >
                    <div class="shrink-0 text-center">
                        <div
                            class="qr grid size-10 grid-cols-9 grid-rows-9 gap-px rounded bg-white p-1 sm:size-12"
                        >
                            <i
                                v-for="(dark, index) in qrCells"
                                :key="index"
                                :class="dark ? 'bg-night' : 'bg-white'"
                            ></i>
                        </div>
                        <span class="mt-1 block text-[0.5rem] text-muted"
                            >cod QR</span
                        >
                    </div>
                    <div class="flex min-w-0 flex-1 items-end gap-1.5">
                        <img
                            v-for="(fan, index) in fans"
                            :key="fan"
                            class="fan aspect-[9/16] w-0 min-w-0 flex-1 rounded-md border border-fan object-cover"
                            :src="`/images/landing/${fan}`"
                            alt=""
                            loading="lazy"
                            decoding="async"
                        /><span
                            class="ml-1 max-w-12 text-[0.55rem] leading-tight font-semibold text-fan"
                            >Versiunile fanilor</span
                        >
                    </div>
                </div>
                <span
                    v-for="(piece, index) in confetti"
                    :key="index"
                    class="confetti pointer-events-none absolute top-1/2 left-1/2 h-1.5 w-2 rounded-sm opacity-0"
                    :class="piece.color"
                    :data-angle="piece.angle"
                    :data-distance="piece.distance"
                ></span>
            </div>
        </div>
    </section>
</template>
