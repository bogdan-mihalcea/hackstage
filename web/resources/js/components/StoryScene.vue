<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import ApprovePanel from '@/components/story/ApprovePanel.vue';
import ArrangePanel from '@/components/story/ArrangePanel.vue';
import FanPanel from '@/components/story/FanPanel.vue';
import UploadPanel from '@/components/story/UploadPanel.vue';

const bars = Array.from({ length: 120 }, (_, index) => {
    const rhythm = Math.sin(index * 0.47) + Math.sin(index * 0.19 + 1.3);
    return Number((18 + ((rhythm + 2) / 4) * 82).toFixed(2));
});
const labels = ['Încarci', 'AI-ul montează', 'Aprobi', 'Fanii filmează'];
const activePanel = ref(0);
const root = ref<HTMLElement | null>(null);
let mm: gsap.MatchMedia | undefined;

onMounted(() => {
    gsap.registerPlugin(ScrollTrigger);
    mm = gsap.matchMedia(root.value ?? undefined);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
        const section = root.value;
        const track = section?.querySelector<HTMLElement>('.story-track');
        const fill = section?.querySelector<HTMLElement>('.timeline-fill');
        const playhead =
            section?.querySelector<HTMLElement>('.timeline-playhead');
        if (!section || !track || !fill || !playhead) return;

        section.classList.add('is-horizontal');
        const distance = () => track.scrollWidth - window.innerWidth;
        const move = gsap.to(track, {
            x: () => -distance(),
            ease: 'none',
            scrollTrigger: {
                trigger: section,
                pin: true,
                scrub: 0.6,
                start: 'top top',
                end: () => '+=' + distance() * 1.2,
                invalidateOnRefresh: true,
                anticipatePin: 1,
                onUpdate: (self) => {
                    const progress = self.progress;
                    fill.style.clipPath = `inset(0 ${(1 - progress) * 100}% 0 0)`;
                    playhead.style.left = `${progress * 100}%`;
                    activePanel.value = Math.min(3, Math.floor(progress * 4));
                },
            },
        });

        const panels = Array.from(
            track.querySelectorAll<HTMLElement>('.story-panel'),
        );
        if (panels.length !== 4) return;
        const panelTimeline = (panel: HTMLElement) => {
            const timeline = gsap.timeline({
                scrollTrigger: {
                    trigger:
                        panel.querySelector<HTMLElement>('.panel-visual') ??
                        panel,
                    containerAnimation: move,
                    start: 'left 75%',
                    end: 'left 25%',
                    toggleActions: 'play none none reverse',
                },
            });
            timeline
                .from(
                    panel.querySelector('.panel-number'),
                    {
                        scale: 0.72,
                        rotation: -8,
                        autoAlpha: 0,
                        duration: 0.45,
                        ease: 'back.out(1.7)',
                    },
                    0,
                )
                .from(
                    panel.querySelector('.panel-copy'),
                    { y: 22, autoAlpha: 0, duration: 0.42 },
                    0.05,
                )
                .from(
                    panel.querySelector('.title-wipe'),
                    {
                        scaleX: 0,
                        transformOrigin: 'left center',
                        duration: 0.42,
                        ease: 'power2.out',
                    },
                    0.12,
                );
            return timeline;
        };
        const addBurst = (
            timeline: gsap.core.Timeline,
            at: number,
            container: HTMLElement | null,
            target: HTMLElement | null,
            pieces: NodeListOf<HTMLElement>,
        ) => {
            if (!container || !target || !pieces.length) return;
            timeline.call(
                () => {
                    const containerRect = container.getBoundingClientRect();
                    const targetRect = target.getBoundingClientRect();
                    pieces.forEach((piece) => {
                        piece.style.left = `${targetRect.left + targetRect.width / 2 - containerRect.left}px`;
                        piece.style.top = `${targetRect.top + targetRect.height / 2 - containerRect.top}px`;
                    });
                },
                [],
                at,
            );
            pieces.forEach((piece, index) => {
                const angle = (Number(piece.dataset.angle) * Math.PI) / 180;
                const distance = Number(piece.dataset.distance);
                timeline
                    .fromTo(
                        piece,
                        { x: 0, y: 0, rotation: 0, autoAlpha: 0 },
                        {
                            x: Math.cos(angle) * distance,
                            y: Math.sin(angle) * distance,
                            rotation: index % 2 ? 120 : -120,
                            autoAlpha: 1,
                            duration: 0.4,
                            ease: 'power2.out',
                            immediateRender: false,
                        },
                        at + index * 0.006,
                    )
                    .to(piece, { autoAlpha: 0, duration: 0.18 }, at + 0.42);
            });
        };

        const uploadTimeline = panelTimeline(panels[0]);
        uploadTimeline.from(
            panels[0].querySelectorAll('.file-chip'),
            {
                y: -48,
                rotation: (index) => (index % 2 ? 5 : -5),
                autoAlpha: 0,
                stagger: 0.13,
                duration: 0.45,
                ease: 'bounce.out',
            },
            0,
        );
        uploadTimeline.from(
            panels[0].querySelectorAll('.thumb'),
            {
                y: 32,
                rotation: (index) => (index - 1.5) * 5,
                autoAlpha: 0,
                stagger: 0.07,
                duration: 0.45,
                ease: 'back.out(1.7)',
            },
            0.24,
        );
        uploadTimeline.from(
            panels[0].querySelectorAll('.upload-bar'),
            {
                scaleY: 0,
                transformOrigin: '50% 100%',
                stagger: 0.008,
                duration: 0.35,
                ease: 'power2.out',
            },
            0.38,
        );
        uploadTimeline.from(
            panels[0].querySelectorAll('.lyric-line'),
            { x: -12, autoAlpha: 0, stagger: 0.12, duration: 0.24 },
            0.66,
        );

        const arrangeTimeline = panelTimeline(panels[1]);
        const mapBars = panels[1].querySelectorAll('.map-bar');
        const windows = panels[1].querySelectorAll('.selection-window');
        const clipCards = panels[1].querySelectorAll('.clip-card');
        arrangeTimeline.from(mapBars, {
            scaleY: 0,
            transformOrigin: '50% 100%',
            stagger: 0.006,
            duration: 0.35,
        });
        arrangeTimeline.from(
            windows,
            { x: -120, autoAlpha: 0, stagger: 0.16, duration: 0.4 },
            0.18,
        );
        arrangeTimeline.to(
            [...mapBars].slice(9, 22),
            { backgroundColor: 'var(--color-artist)', duration: 0.18 },
            0.46,
        );
        arrangeTimeline.to(
            [...mapBars].slice(34, 48),
            { backgroundColor: 'var(--color-artist)', duration: 0.18 },
            0.55,
        );
        arrangeTimeline.from(
            panels[1].querySelector('.selection-sticker'),
            {
                scale: 0,
                rotation: -18,
                autoAlpha: 0,
                duration: 0.4,
                ease: 'back.out(2)',
            },
            0.55,
        );
        arrangeTimeline.from(
            clipCards,
            {
                y: 80,
                rotation: (index) => (index % 2 ? 12 : -12),
                autoAlpha: 0,
                stagger: 0.06,
                duration: 0.55,
                ease: 'power2.out',
            },
            0.65,
        );

        const approvalTimeline = panelTimeline(panels[2]);
        const correction =
            panels[2].querySelector<HTMLElement>('.correction-text');
        const version = panels[2].querySelector<HTMLElement>('.version-chip');
        const frame = panels[2].querySelector<HTMLElement>('.approved-frame');
        const swap = panels[2].querySelector<HTMLElement>('.approved-swap');
        const approveSticker =
            panels[2].querySelector<HTMLElement>('.approved-sticker');
        const understood = panels[2].querySelector('.understood-card');
        const understoodRows = panels[2].querySelectorAll('.understood-row');
        const approvalPieces =
            panels[2].querySelectorAll<HTMLElement>('.confetti-piece');
        const correctionSentence =
            correction?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
        const typed = { progress: 0 };
        if (correction) {
            correction.textContent = '';
            approvalTimeline.to(
                typed,
                {
                    progress: 1,
                    duration: 0.7,
                    ease: 'none',
                    onUpdate: () => {
                        correction.textContent = correctionSentence.slice(
                            0,
                            Math.ceil(
                                typed.progress * correctionSentence.length,
                            ),
                        );
                    },
                },
                0.14,
            );
        }
        if (version) version.textContent = 'v1';
        gsap.set([swap, approveSticker, ...approvalPieces], {
            autoAlpha: 0,
        });
        gsap.set(swap, { clipPath: 'inset(0 100% 0 0)' });
        gsap.set(approveSticker, {
            scale: 2.2,
            rotation: -25,
            transformOrigin: '50% 50%',
        });
        gsap.set(frame, { borderColor: 'transparent' });
        approvalTimeline
            .from(understood, { y: 18, autoAlpha: 0, duration: 0.28 }, 0.44)
            .from(
                understoodRows,
                { y: 12, autoAlpha: 0, stagger: 0.12, duration: 0.25 },
                0.52,
            )
            .to(
                swap,
                {
                    autoAlpha: 1,
                    clipPath: 'inset(0 0% 0 0)',
                    duration: 0.42,
                    ease: 'power1.inOut',
                },
                0.82,
            )
            .to(
                frame,
                { borderColor: 'var(--color-artist)', duration: 0.16 },
                0.9,
            )
            .call(
                () => {
                    if (version) version.textContent = 'v2';
                },
                [],
                0.94,
            )
            .to(
                panels[2].querySelector('.approve-pill'),
                { scale: 0.94, duration: 0.09, ease: 'power1.inOut' },
                0.98,
            )
            .to(
                panels[2].querySelector('.approve-pill'),
                { scale: 1, duration: 0.12, ease: 'back.out(2)' },
                1.07,
            )
            .to(
                approveSticker,
                {
                    scale: 1,
                    rotation: -3,
                    autoAlpha: 1,
                    duration: 0.4,
                    ease: 'back.out(2)',
                },
                1.08,
            );
        addBurst(
            approvalTimeline,
            1.24,
            panels[2].querySelector<HTMLElement>('.approval-confetti'),
            frame,
            approvalPieces,
        );

        const fanTimeline = panelTimeline(panels[3]);
        const phoneStates = Array.from(
            panels[3].querySelectorAll<HTMLElement>('.phone-state'),
        );
        const fanClips = panels[3].querySelectorAll<HTMLElement>('.fan-clip');
        const fanPieces =
            panels[3].querySelectorAll<HTMLElement>('.confetti-piece');
        const recordProgress =
            panels[3].querySelector<SVGCircleElement>('.rec-progress');
        gsap.set(phoneStates, { autoAlpha: 0, yPercent: 100 });
        gsap.set(phoneStates[0], { autoAlpha: 1, yPercent: 0 });
        fanTimeline
            .from(
                panels[3].querySelector('.qr-tile'),
                {
                    scale: 0.6,
                    autoAlpha: 0,
                    duration: 0.35,
                    ease: 'back.out(1.7)',
                },
                0.1,
            )
            .fromTo(
                phoneStates[0],
                { yPercent: 0, autoAlpha: 1 },
                {
                    yPercent: -100,
                    autoAlpha: 0,
                    duration: 0.5,
                    ease: 'power1.inOut',
                },
                0.42,
            )
            .fromTo(
                phoneStates[1],
                { yPercent: 100, autoAlpha: 0 },
                {
                    yPercent: 0,
                    autoAlpha: 1,
                    duration: 0.5,
                    ease: 'power1.inOut',
                },
                0.42,
            )
            .to(recordProgress, { strokeDashoffset: 0, duration: 0.45 }, 0.72)
            .to(
                phoneStates[1],
                {
                    yPercent: -100,
                    autoAlpha: 0,
                    duration: 0.5,
                    ease: 'power1.inOut',
                },
                0.96,
            )
            .fromTo(
                phoneStates[2],
                { yPercent: 100, autoAlpha: 0 },
                {
                    yPercent: 0,
                    autoAlpha: 1,
                    duration: 0.5,
                    ease: 'power1.inOut',
                },
                0.96,
            )
            .from(
                fanClips,
                {
                    x: -72,
                    y: (index) => (index - 1.5) * 8,
                    rotation: (index) => (index % 2 ? 14 : -14),
                    scale: 0.8,
                    autoAlpha: 0,
                    stagger: 0.08,
                    duration: 0.55,
                    ease: 'back.out(1.7)',
                },
                1.24,
            )
            .from(
                panels[3].querySelector('.fans-sticker'),
                {
                    scale: 0,
                    rotation: -18,
                    autoAlpha: 0,
                    duration: 0.42,
                    ease: 'back.out(2)',
                },
                1.44,
            );
        addBurst(
            fanTimeline,
            1.54,
            panels[3].querySelector<HTMLElement>('.fan-confetti'),
            panels[3].querySelector<HTMLElement>('.phone-frame'),
            fanPieces,
        );
        ScrollTrigger.refresh();

        return () => {
            section.classList.remove('is-horizontal');
            activePanel.value = 0;
            fill.style.clipPath = 'inset(0 87.5% 0 0)';
            playhead.style.left = '12.5%';
            if (correction) {
                correction.textContent =
                    'Înlocuiește primul cadru cu mulțimea de la festival.';
            }
            if (version) version.textContent = 'v2';
        };
    });
});

onBeforeUnmount(() => mm?.revert());
</script>

<template>
    <section
        id="cum-merge"
        ref="root"
        class="story-scene relative overflow-hidden bg-night"
    >
        <header
            class="scene-header relative z-20 mx-auto flex w-full max-w-7xl items-end justify-between gap-4 px-4 pt-12 pb-4 sm:px-8 lg:px-14"
        >
            <div class="min-w-0">
                <p
                    class="text-xs font-bold tracking-[0.16em] text-ai uppercase sm:text-sm"
                >
                    Cum merge
                </p>
                <h2
                    class="mt-1 font-display text-xl font-extrabold tracking-tight whitespace-nowrap max-[375px]:text-base max-[375px]:whitespace-normal sm:text-2xl lg:text-3xl"
                >
                    Ce iese dintr-o piesă
                </h2>
            </div>
            <span
                class="shrink-0 font-mono text-sm font-bold text-ink sm:text-base"
                ><span class="step-counter">{{
                    String(activePanel + 1).padStart(2, '0')
                }}</span>
                / 04</span
            >
        </header>

        <div class="story-track flex flex-col">
            <UploadPanel />
            <ArrangePanel />
            <ApprovePanel />
            <FanPanel />
        </div>

        <div
            class="scene-timeline mx-auto w-full max-w-7xl px-4 pt-3 pb-8 sm:px-8 lg:px-14"
            aria-hidden="true"
        >
            <div
                class="timeline-wave relative h-10 overflow-hidden rounded-lg bg-ai/30 p-1 sm:h-14"
            >
                <div class="flex h-full items-end gap-[2px]">
                    <i
                        v-for="(height, index) in bars"
                        :key="`base-${index}`"
                        class="min-w-0 flex-1 rounded-t-sm bg-ai/55"
                        :style="{ height: `${height}%` }"
                    ></i>
                </div>
                <div
                    class="timeline-fill absolute inset-0 overflow-hidden"
                    style="clip-path: inset(0 87.5% 0 0)"
                >
                    <div class="flex h-full items-end gap-[2px] p-1">
                        <i
                            v-for="(height, index) in bars"
                            :key="`fill-${index}`"
                            class="min-w-0 flex-1 rounded-t-sm bg-artist"
                            :style="{ height: `${height}%` }"
                        ></i>
                    </div>
                </div>
                <span
                    class="timeline-playhead absolute top-0 bottom-0 left-[12.5%] w-px bg-artist"
                    ><i
                        class="absolute -top-1 -left-[3px] size-2 rounded-full bg-artist"
                    ></i
                ></span>
            </div>
            <div
                class="mt-2 grid grid-cols-4 text-[9px] font-semibold sm:text-xs"
            >
                <span
                    v-for="(label, index) in labels"
                    :key="label"
                    class="timeline-label text-center"
                    :class="index === activePanel ? 'text-ink' : 'text-muted'"
                    >{{ label }}</span
                >
            </div>
        </div>
    </section>
</template>

<style scoped>
.story-track :deep(.panel-number) {
    -webkit-text-stroke: 1px
        color-mix(in srgb, var(--color-ink) 35%, transparent);
}

.story-scene.is-horizontal {
    height: 100svh;
    min-height: 100svh;
    isolation: isolate;
    z-index: 20;
}

.is-horizontal .scene-header {
    position: absolute;
    top: 0;
    left: 50%;
    z-index: 20;
    width: 100%;
    transform: translateX(-50%);
}

.is-horizontal .story-track {
    display: flex;
    width: max-content;
    height: 100svh;
    flex-direction: row;
}

.is-horizontal :deep(.story-panel) {
    width: 100vw;
    height: 100svh;
    min-height: 100svh;
    flex: none;
    padding-top: clamp(4.5rem, 10svh, 8rem);
    padding-bottom: clamp(4rem, 10svh, 7rem);
}

.is-horizontal :deep(.panel-layout) {
    max-height: calc(100svh - 12rem);
    min-height: 0;
}

.is-horizontal .scene-timeline {
    position: absolute;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 20;
}

@media (max-height: 700px) {
    .story-scene.is-horizontal :deep(.panel-layout) {
        gap: 0.75rem;
    }
}

@media (max-width: 639px) and (max-height: 700px) {
    .story-scene.is-horizontal :deep(.panel-copy h3) {
        font-size: clamp(1.65rem, 7vw, 2rem);
    }

    .story-scene.is-horizontal :deep(.panel-copy p) {
        margin-top: 0.5rem;
    }
}

@media (max-width: 639px) {
    .story-scene.is-horizontal :deep(.story-panel:nth-child(2) .panel-visual) {
        padding-bottom: 0.375rem;
    }

    .story-scene.is-horizontal :deep(.clip-groups) {
        gap: 0.125rem;
        margin-top: 0.25rem;
    }

    .story-scene.is-horizontal :deep(.clip-group h4) {
        margin-bottom: 0.125rem;
    }

    .story-scene.is-horizontal :deep(.clip-group > .grid) {
        gap: 0.25rem;
    }

    .story-scene.is-horizontal :deep(.clip-card > div) {
        width: min(100%, 2.5rem);
        margin-inline: auto;
    }
}
</style>
