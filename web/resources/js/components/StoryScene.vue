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
        gsap.to(track, {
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

        return () => {
            section.classList.remove('is-horizontal');
            activePanel.value = 0;
            fill.style.clipPath = 'inset(0 87.5% 0 0)';
            playhead.style.left = '12.5%';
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
                    class="mt-1 font-display text-xl font-extrabold tracking-tight whitespace-nowrap sm:text-2xl lg:text-3xl"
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
.story-scene.is-horizontal {
    height: 100svh;
    min-height: 100svh;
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

.is-horizontal .story-panel {
    width: 100vw;
    height: 100svh;
    min-height: 100svh;
    flex: none;
    padding-top: clamp(5rem, 11svh, 8rem);
    padding-bottom: clamp(5rem, 12svh, 8rem);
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
</style>
