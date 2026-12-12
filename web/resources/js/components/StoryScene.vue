<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Sticker from '@/components/Sticker.vue';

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
        image: 'festival-crowd.webp',
        label: 'Mulțimea dansează',
        position: 'object-[82%_center]',
    },
    {
        image: 'hero-festival.webp',
        label: 'Festival la apus',
        position: 'object-[63%_center]',
    },
    {
        image: 'festival-crowd.webp',
        label: 'Scena se aprinde',
        position: 'object-[42%_center]',
    },
];
const fans = ['fan-1.webp', 'fan-2.webp', 'fan-3.webp', 'fan-4.webp'];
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
const confetti = Array.from({ length: 24 }, (_, index) => ({
    angle: index * 15,
    distance: 36 + (index % 4) * 12,
    color: ['bg-artist', 'bg-ai', 'bg-fan'][index % 3],
}));

const root = ref<HTMLElement | null>(null);
const approvedVersion = ref(true);
let mm: gsap.MatchMedia | undefined;

onMounted(() => {
    gsap.registerPlugin(ScrollTrigger);
    mm = gsap.matchMedia(root.value ?? undefined);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
        const section = root.value;
        if (!section) return;

        const query = (selector: string): HTMLElement | null =>
            section.querySelector(selector);
        const queryAll = <T extends HTMLElement = HTMLElement>(
            selector: string,
        ) => Array.from(section.querySelectorAll<T>(selector));
        const bars = queryAll<HTMLElement>('.bar');
        const selection = query('.selection');
        const selectionLabel = query('.selection-label');
        const selectionSticker = query('.selection-sticker');
        const steps = queryAll<HTMLElement>('.step');
        const correction = query('.correction');
        const correctionText = query('.correction-text');
        const clipCards = queryAll<HTMLElement>('.clip');
        const swap = query('.swap');
        const version = query('.version-chip');
        const approvedFrame = query('.approved-frame');
        const approved = query('.approved');
        const fansSticker = query('.fans-sticker');
        const qr = query('.qr');
        const fans = queryAll<HTMLElement>('.fan');
        const fansLabel = query('.fans-label');
        const pieces = queryAll<HTMLElement>('.confetti');
        const stage = query('.story-stage');
        const otherClips = clipCards.filter(
            (card) => !approvedFrame || !card.contains(approvedFrame),
        );
        if (
            !stage ||
            !selection ||
            !selectionLabel ||
            !selectionSticker ||
            !correction ||
            !correctionText ||
            !swap ||
            !version ||
            !approvedFrame ||
            !approved ||
            !fansSticker ||
            !qr ||
            !fansLabel ||
            steps.length !== 4 ||
            fans.length !== 4 ||
            clipCards.length !== 6
        )
            return;

        gsap.set(steps, { opacity: 0.35 });
        gsap.set(steps[0], { opacity: 1 });
        gsap.set(bars, { scaleY: 0, transformOrigin: '50% 100%' });
        gsap.set(selection, { left: '0%', borderColor: 'var(--color-ai)' });
        gsap.set(selectionLabel, { autoAlpha: 0 });
        gsap.set([selectionSticker, approved, fansSticker], {
            scale: 0,
            rotation: -20,
            transformOrigin: '50% 50%',
        });
        clipCards.forEach((card, index) => {
            gsap.set(card, {
                y: 60,
                rotation: index % 2 === 0 ? -10 : 10,
                autoAlpha: 0,
            });
        });
        gsap.set(correction, { y: 8, autoAlpha: 0 });
        gsap.set(correctionText, { clipPath: 'inset(0 100% 0 0)' });
        gsap.set(swap, { autoAlpha: 0 });
        gsap.set(approvedFrame, { borderColor: 'transparent' });
        gsap.set(qr, { scale: 0.6, autoAlpha: 0, transformOrigin: '50% 50%' });
        gsap.set(fans, {
            scale: 0.6,
            autoAlpha: 0,
            transformOrigin: '50% 100%',
        });
        gsap.set(fansLabel, { autoAlpha: 0 });
        gsap.set(pieces, { autoAlpha: 0, x: 0, y: 0, rotation: 0 });

        const placeBurst = (target: HTMLElement | null, pinkHeavy = false) => {
            if (!target) return;
            const stageRect = stage.getBoundingClientRect();
            const targetRect = target.getBoundingClientRect();
            const colors = pinkHeavy
                ? pieces.map((_, index) =>
                      index % 4 === 0
                          ? '#b39dff'
                          : index % 4 === 1
                            ? '#c8f73a'
                            : '#ff7ab8',
                  )
                : pieces.map(
                      (_, index) =>
                          ['#c8f73a', '#b39dff', '#ff7ab8'][index % 3],
                  );
            pieces.forEach((piece, index) => {
                piece.style.left = `${targetRect.left + targetRect.width / 2 - stageRect.left}px`;
                piece.style.top = `${targetRect.top + targetRect.height / 2 - stageRect.top}px`;
                piece.style.backgroundColor = colors[index];
            });
        };
        const timeline = gsap.timeline({
            scrollTrigger: {
                trigger: section,
                pin: true,
                start: 'top top',
                end: '+=2600',
                scrub: 0.6,
                anticipatePin: 1,
            },
        });
        const burst = (
            at: number,
            target: HTMLElement | null,
            pinkHeavy = false,
        ) => {
            timeline.call(() => placeBurst(target, pinkHeavy), undefined, at);
            pieces.forEach((piece, index) => {
                const angle = (Number(piece.dataset.angle) * Math.PI) / 180;
                const distance = Number(piece.dataset.distance);
                timeline.fromTo(
                    piece,
                    { x: 0, y: 0, rotation: 0, autoAlpha: 1 },
                    {
                        x: Math.cos(angle) * distance,
                        y: Math.sin(angle) * distance,
                        rotation: (index % 2 ? 1 : -1) * 125,
                        autoAlpha: 0,
                        duration: 0.65,
                        ease: 'power2.out',
                        immediateRender: false,
                    },
                    at + index * 0.012,
                );
            });
        };
        timeline.to(
            bars,
            {
                scaleY: 1,
                duration: 1.6,
                stagger: { each: 0.012, from: 'start' },
                ease: 'power2.out',
            },
            0,
        );
        timeline.to(
            version,
            {
                autoAlpha: 0,
                duration: 0.08,
                onComplete: () => (approvedVersion.value = false),
                onReverseComplete: () => (approvedVersion.value = true),
            },
            0,
        );
        timeline.to(version, { autoAlpha: 1, duration: 0.08 }, 0.08);
        timeline.to(steps, { opacity: 0.35, duration: 0.05 }, 1.95);
        timeline.to(steps[1], { opacity: 1, duration: 0.05 }, 1.95);
        timeline.to(
            selection,
            { left: '52%', duration: 0.85, ease: 'power1.inOut' },
            2,
        );
        timeline.to(
            selection,
            { borderColor: 'var(--color-artist)', duration: 0.2 },
            2.85,
        );
        timeline.to(selectionLabel, { autoAlpha: 1, duration: 0.2 }, 2.85);
        timeline.to(
            selectionSticker,
            { scale: 1, rotation: 0, duration: 0.42, ease: 'back.out(2)' },
            2.88,
        );
        timeline.to(
            bars.slice(29, 40),
            { backgroundColor: 'var(--color-ai)', duration: 0.25 },
            2.85,
        );
        timeline.to(
            clipCards,
            {
                y: 0,
                rotation: 0,
                autoAlpha: 1,
                duration: 0.65,
                stagger: 0.06,
                ease: 'power2.out',
            },
            3.15,
        );
        timeline.to(steps, { opacity: 0.35, duration: 0.05 }, 5);
        timeline.to(steps[2], { opacity: 1, duration: 0.05 }, 5);
        timeline.to(correction, { y: 0, autoAlpha: 1, duration: 0.25 }, 5.15);
        timeline.to(
            correctionText,
            { clipPath: 'inset(0 0% 0 0)', duration: 0.55, ease: 'power1.out' },
            5.35,
        );
        timeline.to(swap, { autoAlpha: 1, duration: 0.35 }, 5.95);
        timeline.to(
            approvedFrame,
            { borderColor: 'var(--color-artist)', duration: 0.2 },
            6.05,
        );
        timeline.to(
            approved,
            { scale: 1, rotation: 0, duration: 0.42, ease: 'back.out(2)' },
            6.15,
        );
        timeline.to(
            version,
            {
                autoAlpha: 0,
                duration: 0.12,
                onComplete: () => (approvedVersion.value = true),
                onReverseComplete: () => (approvedVersion.value = false),
            },
            5.85,
        );
        timeline.to(version, { autoAlpha: 1, duration: 0.12 }, 5.97);
        burst(6.35, approvedFrame);
        timeline.to(approvedFrame, { scale: 1.06, duration: 0.12 }, 6.5);
        timeline.to(
            approvedFrame,
            { scale: 1, duration: 0.16, ease: 'back.out(2)' },
            6.62,
        );
        timeline.to(steps, { opacity: 0.35, duration: 0.05 }, 7.5);
        timeline.to(steps[3], { opacity: 1, duration: 0.05 }, 7.5);
        timeline.to(
            qr,
            { scale: 1, autoAlpha: 1, duration: 0.35, ease: 'back.out(1.7)' },
            7.65,
        );
        timeline.to(
            fans,
            {
                scale: 1,
                autoAlpha: 1,
                duration: 0.35,
                stagger: 0.12,
                ease: 'back.out(1.7)',
            },
            7.95,
        );
        timeline.to(fansLabel, { autoAlpha: 1, duration: 0.2 }, 8.15);
        timeline.to(
            fansSticker,
            { scale: 1, rotation: 0, duration: 0.42, ease: 'back.out(2)' },
            8.18,
        );
        timeline.to(otherClips, { opacity: 0.45, duration: 0.25 }, 8.15);
        burst(8.35, query('.fans'), true);
    });
});

onBeforeUnmount(() => mm?.revert());
</script>

<template>
    <section
        id="cum-merge"
        ref="root"
        class="flex min-h-svh items-center py-2 max-[375px]:py-0 sm:py-6 lg:py-8"
    >
        <div
            class="mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-3 px-4 max-[375px]:gap-1 sm:gap-5 sm:px-5 lg:grid-cols-[4fr_8fr] lg:gap-8"
        >
            <div>
                <p
                    class="mb-1 text-xs font-bold tracking-[0.16em] text-ai uppercase sm:text-sm"
                >
                    Cum merge
                </p>
                <h2
                    class="mb-3 font-display text-3xl font-extrabold tracking-tight max-[375px]:mb-2 max-[375px]:text-2xl sm:text-4xl lg:text-5xl"
                >
                    Ce iese dintr-o piesă
                </h2>
                <ol
                    class="grid grid-cols-2 gap-1 max-[375px]:gap-1 sm:gap-2 lg:grid-cols-1 lg:gap-4"
                >
                    <li
                        v-for="step in steps"
                        :key="step.number"
                        class="step flex gap-2 rounded-xl border border-line bg-surface/60 p-2 max-[375px]:gap-1 max-[375px]:p-1 sm:gap-2.5 sm:p-3 lg:p-4"
                        :data-step="step.number"
                    >
                        <span
                            class="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border text-xs font-bold max-[375px]:size-6 sm:size-8"
                            :class="step.color"
                            >{{ step.number }}</span
                        >
                        <span
                            ><strong
                                class="block text-xs leading-snug sm:text-sm lg:text-base"
                                >{{ step.title }}</strong
                            ><span
                                class="mt-1 block text-xs leading-snug text-muted max-[375px]:leading-[1.05] sm:text-[13px]"
                                >{{ step.detail }}</span
                            ></span
                        >
                    </li>
                </ol>
            </div>

            <div
                class="story-stage relative flex min-h-0 flex-col justify-start overflow-hidden rounded-2xl border border-line bg-surface p-2 sm:p-4 lg:min-h-[78svh] lg:justify-between lg:p-6"
                aria-hidden="true"
            >
                <div class="mb-2 flex items-center justify-end">
                    <span
                        class="rounded-full border border-ai/30 bg-ai/15 px-2 py-0.5 text-xs font-semibold text-ai"
                        >piesa ta</span
                    >
                </div>
                <div
                    class="relative flex h-10 items-end gap-[2px] px-1 max-[375px]:h-8 sm:h-14"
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
                            class="selection-label absolute top-0 left-1/2 z-30 -translate-x-1/2 -translate-y-full rounded-t bg-night px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-artist"
                            >fragmentul ales · 7–15 s</span
                        >
                        <Sticker
                            class="selection-sticker absolute bottom-0 left-1/2 z-20 -translate-x-1/2"
                            tone="ai"
                            :tilt="-4"
                            aria-hidden="true"
                        >
                            ✦ ales de AI
                        </Sticker>
                    </div>
                </div>
                <div
                    class="correction mt-2 flex items-center gap-2 rounded-full border border-line bg-raised px-3 py-2 max-[375px]:flex-wrap max-[375px]:py-1 sm:mt-3"
                >
                    <span
                        class="correction-text min-w-0 flex-1 truncate text-xs text-ink max-[375px]:basis-full max-[375px]:overflow-visible max-[375px]:text-clip max-[375px]:whitespace-normal sm:text-[13px]"
                        >Înlocuiește primul cadru cu mulțimea de la
                        festival.</span
                    ><span
                        class="shrink-0 rounded-full bg-artist/15 px-2 py-1 text-xs font-semibold text-artist"
                        >corectura ta</span
                    >
                </div>

                <div
                    class="mt-2 grid grid-cols-2 gap-2 max-[375px]:mt-1 sm:mt-3 sm:grid-cols-6 sm:gap-1.5"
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
                            class="clip relative min-w-0"
                        >
                            <p
                                v-if="item === 0"
                                class="mb-1 truncate text-xs font-semibold text-muted sm:text-[13px]"
                            >
                                Fragmentul {{ group + 1 }}
                            </p>
                            <div v-else class="mb-1 h-4 sm:h-[1.05rem]"></div>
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
                                    src="/images/landing/clip-festival.webp"
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                />
                                <span
                                    :class="
                                        group === 0 && item === 0
                                            ? 'version-chip'
                                            : ''
                                    "
                                    class="absolute top-1 left-1 rounded bg-night/80 px-1 py-0.5 text-xs font-bold text-ink"
                                    >{{
                                        group === 0 && item === 0
                                            ? approvedVersion
                                                ? 'v2'
                                                : 'v1'
                                            : 'v1'
                                    }}</span
                                >
                            </div>
                            <Sticker
                                v-if="group === 0 && item === 0"
                                class="approved absolute top-7 left-1/2 z-20 -translate-x-1/2 justify-center max-[375px]:left-0 max-[375px]:translate-x-0"
                                tone="artist"
                                :tilt="-3"
                                style="
                                    width: 84px;
                                    font-size: 12px;
                                    line-height: 1;
                                    padding: 4px 6px;
                                    white-space: normal;
                                "
                                aria-hidden="true"
                            >
                                ✓ aprobat de tine
                            </Sticker>
                            <p
                                class="mt-1 truncate text-xs leading-tight text-muted sm:text-[13px]"
                            >
                                {{ clip.label }}
                            </p>
                        </div>
                    </div>
                </div>

                <div
                    class="fans relative mt-2 flex w-full flex-wrap items-end justify-center gap-2 border-t border-line pt-8 max-[375px]:mt-1 max-[375px]:pt-6 sm:mt-3 sm:pt-9"
                >
                    <div class="shrink-0 text-center">
                        <div
                            class="qr grid size-14 grid-cols-[repeat(21,minmax(0,1fr))] grid-rows-[repeat(21,minmax(0,1fr))] gap-px rounded-lg bg-white p-1 max-[375px]:size-12 sm:size-20 lg:size-24"
                        >
                            <i
                                v-for="(dark, index) in qrCells"
                                :key="index"
                                :class="dark ? 'bg-night' : 'bg-white'"
                            ></i>
                        </div>
                        <span class="mt-1 block text-xs text-muted"
                            >cod QR</span
                        >
                    </div>
                    <div
                        class="flex min-w-0 items-end justify-center gap-1.5 sm:gap-2"
                    >
                        <img
                            v-for="(fan, index) in fans"
                            :key="fan"
                            class="fan aspect-[9/16] w-9 flex-none rounded-md border border-fan object-cover max-[375px]:w-8 sm:w-16 lg:w-20"
                            :src="`/images/landing/${fan}`"
                            alt=""
                            loading="lazy"
                            decoding="async"
                        />
                    </div>
                    <span
                        class="fans-label absolute top-1 left-1 z-20 text-xs font-semibold text-fan sm:text-[13px]"
                        >Versiunile fanilor</span
                    >
                    <Sticker
                        class="fans-sticker absolute top-1 right-2"
                        tone="fan"
                        :tilt="3"
                        style="
                            font-size: 12px;
                            padding: 4px 6px;
                            white-space: nowrap;
                        "
                        aria-hidden="true"
                    >
                        ♥ filmarea fanului
                    </Sticker>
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
