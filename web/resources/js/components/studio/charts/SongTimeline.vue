<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { clockTime } from '../song';
import type {
    InsightFragment,
    InsightLyric,
    SongInsightsData,
    TimedRange,
} from '../songInsights';
import { seconds } from './format';

const props = defineProps<{ map: SongInsightsData['map'] }>();

const formats: Record<string, string> = {
    pov: 'POV',
    mesaj: 'Mesaj',
    tranzitie: 'Tranziție',
};
const legend = computed(() => [
    { label: 'Refren', color: 'bg-chart-artist' },
    { label: 'Strofă', color: 'bg-muted/45' },
    {
        label: props.map.fragments.some(({ author }) => author === 'simulat')
            ? 'Fragment ales după reguli'
            : 'Fragment ales de AI',
        color: 'bg-chart-ai',
    },
    ...(props.map.fragments.some(({ author }) => author === 'artist')
        ? [{ label: 'Fragment ales de artist', color: 'bg-chart-artist' }]
        : []),
]);
const track = ref<HTMLElement>();
const width = ref(0);
const ticks = computed(() =>
    Array.from(
        { length: Math.floor(props.map.duration / 30) + 1 },
        (_, index) => index * 30,
    ),
);
const labelRows = computed(() =>
    Math.min(
        ticks.value.length,
        Math.max(
            1,
            Math.ceil((40 * props.map.duration) / (30 * (width.value || 300))),
        ),
    ),
);

let observer: ResizeObserver | undefined;
onMounted(() => {
    observer = new ResizeObserver(([entry]) => {
        width.value = entry.contentRect.width;
    });
    if (track.value) observer.observe(track.value);
});
onUnmounted(() => observer?.disconnect());

function percentage(value: number) {
    return Math.min(100, Math.max(0, (100 * value) / props.map.duration));
}

function spanStyle({ start, end }: TimedRange) {
    const left = percentage(start);
    const right = percentage(end);

    return {
        left: `${left}%`,
        width: `${right - left}%`,
        '--mark-center': (left + right) / 2,
        '--mark-start': left,
    };
}

function timeRange({ start, end }: TimedRange) {
    return `${clockTime(start)}–${clockTime(end)}`;
}

function fragmentLabel(fragment: InsightFragment) {
    return `Fragment ${fragment.position} · ${fragment.kind}`;
}

function fragmentDetails(fragment: InsightFragment) {
    const formatNames = fragment.formats.map(
        (format) => formats[format] ?? format,
    );
    const author =
        fragment.author === 'artist'
            ? 'Ales de artist'
            : fragment.author === 'simulat'
              ? 'Ales după reguli'
              : 'Ales de AI';

    return [
        timeRange(fragment),
        seconds(fragment.end - fragment.start),
        author,
        formatNames.join(', '),
        fragment.reason,
    ]
        .filter(Boolean)
        .join(' · ');
}

function lyricDetails(lyric: InsightLyric) {
    const section = lyric.section === 'refren' ? 'Refren' : 'Strofă';

    return `${section} · ${timeRange(lyric)} · ${lyric.text}`;
}
</script>

<template>
    <figure>
        <div v-if="map.duration > 0" class="px-5">
            <div ref="track" class="song-timeline">
                <div
                    v-for="fragment in map.fragments"
                    :key="fragment.position"
                    class="relative h-6 md:h-12"
                >
                    <p
                        class="studio-text-secondary absolute hidden w-56 -translate-x-1/2 text-center md:block"
                        :style="{
                            left: `clamp(7rem, ${percentage((fragment.start + fragment.end) / 2)}%, calc(100% - 7rem))`,
                        }"
                        aria-hidden="true"
                    >
                        <span class="font-semibold text-ink">{{
                            fragmentLabel(fragment)
                        }}</span>
                        <span class="ml-1 tabular-nums">{{
                            timeRange(fragment)
                        }}</span>
                    </p>
                    <div
                        class="group timeline-mark bottom-0"
                        :style="spanStyle(fragment)"
                        role="img"
                        tabindex="0"
                        :aria-label="`${fragmentLabel(fragment)} · ${fragmentDetails(fragment)}`"
                    >
                        <span
                            class="timeline-band"
                            :class="
                                fragment.author === 'artist'
                                    ? 'bg-chart-artist'
                                    : 'bg-chart-ai'
                            "
                            aria-hidden="true"
                        ></span>
                        <span
                            class="timeline-tooltip studio-chart-tooltip"
                            aria-hidden="true"
                        >
                            <strong class="block text-ink">{{
                                fragmentLabel(fragment)
                            }}</strong>
                            {{ fragmentDetails(fragment) }}
                        </span>
                    </div>
                </div>
                <div class="relative h-6">
                    <div
                        class="absolute inset-x-0 top-1/2 h-px bg-line"
                        aria-hidden="true"
                    ></div>
                    <div
                        v-for="(lyric, index) in map.lines"
                        :key="index"
                        class="group timeline-mark top-0"
                        :style="spanStyle(lyric)"
                        role="img"
                        tabindex="0"
                        :aria-label="lyricDetails(lyric)"
                    >
                        <span
                            class="timeline-band"
                            :class="
                                lyric.section === 'refren'
                                    ? 'bg-chart-artist'
                                    : 'bg-muted/45'
                            "
                            aria-hidden="true"
                        ></span>
                        <span
                            class="timeline-tooltip studio-chart-tooltip"
                            aria-hidden="true"
                        >
                            {{ lyricDetails(lyric) }}
                        </span>
                    </div>
                </div>
                <div
                    class="relative border-t border-line"
                    :style="{ height: `${0.5 + labelRows}rem` }"
                    aria-hidden="true"
                >
                    <span
                        v-for="(tick, index) in ticks"
                        :key="tick"
                        class="absolute top-0 h-1.5 w-px bg-line"
                        :style="{ left: `${percentage(tick)}%` }"
                    >
                        <span
                            class="absolute -translate-x-1/2 text-[11px] leading-4 text-muted tabular-nums"
                            :style="{ top: `${0.5 + (index % labelRows)}rem` }"
                            >{{ clockTime(tick) }}</span
                        >
                    </span>
                </div>
            </div>
        </div>
        <p v-else class="studio-text-secondary">
            Durata piesei nu este disponibilă.
        </p>

        <ul
            v-if="map.fragments.length"
            class="studio-text-secondary mt-3 grid gap-2"
            :class="{ 'md:hidden': map.duration > 0 }"
        >
            <li
                v-for="fragment in map.fragments"
                :key="fragment.position"
                class="flex flex-wrap items-center gap-x-2 gap-y-1"
            >
                <span
                    class="size-1.5 shrink-0 rounded-full"
                    :class="
                        fragment.author === 'artist'
                            ? 'bg-chart-artist'
                            : 'bg-chart-ai'
                    "
                    aria-hidden="true"
                ></span>
                <span class="font-semibold text-ink">{{
                    fragmentLabel(fragment)
                }}</span>
                <span class="studio-text-secondary tabular-nums">{{
                    timeRange(fragment)
                }}</span>
            </li>
        </ul>
        <p v-else class="studio-text-secondary mt-3">
            Încă nu au fost alese fragmente.
        </p>

        <figcaption
            class="studio-text-secondary mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-line pt-3"
        >
            <span
                v-for="item in legend"
                :key="item.label"
                class="inline-flex items-center gap-1.5"
            >
                <span
                    class="size-1.5 shrink-0 rounded-full"
                    :class="item.color"
                    aria-hidden="true"
                ></span>
                {{ item.label }}
            </span>
        </figcaption>
    </figure>
</template>

<style scoped>
.song-timeline {
    container-type: inline-size;
}

.timeline-mark {
    position: absolute;
    height: 1.5rem;
    min-width: 1px;
}

.timeline-mark:hover,
.timeline-mark:focus {
    z-index: 1;
}

.timeline-band {
    position: absolute;
    inset-inline: 0;
    top: 50%;
    height: 0.5rem;
    transform: translateY(-50%);
    border-radius: 4px;
}

.timeline-tooltip {
    bottom: 100%;
    left: calc(
        clamp(
                0px,
                var(--mark-center) * 1cqw - 9rem,
                100cqw - min(18rem, 100cqw)
            ) -
            var(--mark-start) * 1cqw
    );
    width: min(18rem, 100cqw);
    max-width: none;
    overflow-wrap: anywhere;
}
</style>
