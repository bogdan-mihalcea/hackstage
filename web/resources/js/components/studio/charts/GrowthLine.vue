<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { count } from './format';
import {
    type GrowthMetric,
    type Measurement,
    metricCount,
    metricLabels,
    spansLocalDays,
    useMeasurementTime,
} from '../postGrowth';

const props = defineProps<{
    code: string;
    metric: GrowthMetric;
    points: Measurement[];
}>();

const plotHeight = 104;
const hintId = useId();
const localTime = useMeasurementTime();
const activeAt = ref<string | null>(null);
const activeIndex = computed(() =>
    props.points.findIndex(({ at }) => at === activeAt.value),
);
const activePoint = computed(() => props.points[activeIndex.value]);
const activeValue = computed(() => activePoint.value?.[props.metric] ?? null);
const times = computed(() => props.points.map(({ at }) => Date.parse(at)));
const first = computed(() => props.points[0]?.at);
const last = computed(() => props.points.at(-1)?.at);
const showDate = computed(() =>
    first.value && last.value ? spansLocalDays(first.value, last.value) : false,
);
const label = computed(() => `${metricLabels[props.metric]} · ${props.code}`);
const values = computed(() =>
    props.points.flatMap((point, index) => {
        const value = point[props.metric];
        return value === null ? [] : [{ value, x: xAt(index), at: point.at }];
    }),
);
const lastValue = computed(() => values.value.at(-1));
const ticks = computed(() => {
    if (!values.value.length) return [];

    const numbers = values.value.map(({ value }) => value);
    const min = Math.min(...numbers);
    const max = Math.max(...numbers);
    if (min === max) {
        const step = niceStep(min * 0.05);
        return [min + step, min, min - step];
    }

    const padding = (max - min) * 0.1;
    const low = Math.max(0, min - padding);
    const high = max + padding;
    let step = niceStep((high - low) / 2);
    let bottom = Math.floor(low / step) * step;
    while (bottom + 2 * step < high) {
        step = niceStep(step + 1);
        bottom = Math.floor(low / step) * step;
    }

    return [bottom + 2 * step, bottom + step, bottom];
});
const line = computed(() =>
    values.value.map(({ x, value }) => `${x},${yFor(value)}`).join(' '),
);

function niceStep(value: number) {
    const target = Math.max(1, value);
    const magnitude = 10 ** Math.floor(Math.log10(target));
    const multiple =
        [1, 2, 5, 10].find((candidate) => candidate * magnitude >= target) ??
        10;

    return multiple * magnitude;
}

function xAt(index: number) {
    const start = times.value[0];
    const end = times.value.at(-1);
    if (start === undefined || end === undefined || start === end) return 50;

    return ((times.value[index] - start) / (end - start)) * 100;
}

function yFor(value: number) {
    return (
        ((ticks.value[0] - value) / (ticks.value[0] - ticks.value[2])) *
        plotHeight
    );
}

function selectNearest(event: PointerEvent) {
    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const x = ((event.clientX - bounds.left) / bounds.width) * 100;
    let nearest = 0;
    for (let index = 1; index < props.points.length; index++) {
        if (Math.abs(xAt(index) - x) < Math.abs(xAt(nearest) - x)) {
            nearest = index;
        }
    }
    activeAt.value = props.points[nearest]?.at ?? null;
}

function selectPoint(index: number) {
    const bounded = Math.min(Math.max(0, index), props.points.length - 1);
    activeAt.value = props.points[bounded]?.at ?? null;
}
</script>

<template>
    <figure class="min-w-0">
        <figcaption class="sr-only">{{ label }}</figcaption>
        <p :id="hintId" class="sr-only">
            Folosește săgețile stânga și dreapta pentru a consulta măsurătorile.
        </p>
        <div class="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-2 pt-2">
            <div
                class="relative text-right text-[11px] leading-none text-muted tabular-nums"
                aria-hidden="true"
            >
                <span
                    v-for="(tick, index) in ticks"
                    :key="tick"
                    class="block -translate-y-1/2"
                    :class="index === 0 ? '' : 'absolute right-0'"
                    :style="{ top: `${index * 50}%` }"
                    >{{ count(tick) }}</span
                >
            </div>
            <div
                role="group"
                :aria-label="label"
                :aria-describedby="hintId"
                tabindex="0"
                class="relative touch-pan-y rounded-sm outline-offset-4 outline-artist"
                :style="{ height: `${plotHeight}px` }"
                @pointermove="
                    ($event.pointerType === 'mouse' ||
                        $event.pointerType === 'pen') &&
                    selectNearest($event)
                "
                @pointerup="selectNearest"
                @pointerleave="
                    $event.pointerType !== 'touch' && (activeAt = null)
                "
                @focus="activeAt === null && selectPoint(0)"
                @blur="activeAt = null"
                @keydown.left.prevent="selectPoint(activeIndex - 1)"
                @keydown.right.prevent="selectPoint(activeIndex + 1)"
                @keydown.home.prevent="selectPoint(0)"
                @keydown.end.prevent="selectPoint(points.length - 1)"
                @keydown.esc="activeAt = null"
            >
                <div
                    v-if="ticks.length"
                    class="pointer-events-none absolute inset-0 flex flex-col justify-between"
                    aria-hidden="true"
                >
                    <span
                        v-for="tick in ticks"
                        :key="tick"
                        class="h-px bg-line"
                    ></span>
                </div>
                <p
                    v-else
                    class="studio-text-secondary absolute inset-0 grid place-items-center px-2 text-center"
                >
                    TikTok nu a furnizat această valoare.
                </p>
                <svg
                    v-if="values.length > 1"
                    aria-hidden="true"
                    class="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                    :viewBox="`0 0 100 ${plotHeight}`"
                    preserveAspectRatio="none"
                >
                    <polyline
                        :points="line"
                        fill="none"
                        class="stroke-chart-fan"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        vector-effect="non-scaling-stroke"
                    />
                </svg>
                <span
                    v-if="lastValue"
                    aria-hidden="true"
                    class="pointer-events-none absolute size-2 -translate-1/2 rounded-full bg-chart-fan ring-2 ring-surface"
                    :style="{
                        left: `${lastValue.x}%`,
                        top: `${yFor(lastValue.value)}px`,
                    }"
                ></span>
                <template v-if="activePoint">
                    <span
                        aria-hidden="true"
                        class="pointer-events-none absolute inset-y-0 w-px bg-muted"
                        :style="{ left: `${xAt(activeIndex)}%` }"
                    ></span>
                    <span
                        v-if="
                            activeValue !== null &&
                            activePoint.at !== lastValue?.at
                        "
                        aria-hidden="true"
                        class="pointer-events-none absolute size-2 -translate-1/2 rounded-full bg-chart-fan ring-2 ring-surface"
                        :style="{
                            left: `${xAt(activeIndex)}%`,
                            top: `${yFor(activeValue)}px`,
                        }"
                    ></span>
                    <div
                        class="growth-tooltip studio-chart-tooltip bottom-full"
                        :style="{
                            left: `clamp(0px, calc(${xAt(activeIndex)}% - 5rem), 100% - 10rem)`,
                        }"
                        aria-hidden="true"
                    >
                        <time
                            :datetime="activePoint.at"
                            class="font-semibold"
                            >{{ localTime(activePoint.at, showDate) }}</time
                        >
                        <dl>
                            <div
                                v-for="(name, key) in metricLabels"
                                :key="key"
                                class="flex justify-between gap-1"
                            >
                                <dt class="text-muted">{{ name }}</dt>
                                <dd class="tabular-nums">
                                    {{ metricCount(activePoint[key]) }}
                                </dd>
                            </div>
                        </dl>
                    </div>
                </template>
                <span
                    v-if="lastValue"
                    aria-hidden="true"
                    class="pointer-events-none absolute -translate-y-1/2 pl-2.5 text-[13px] leading-[18px] font-semibold whitespace-nowrap text-ink tabular-nums"
                    :style="{
                        left: `${lastValue.x}%`,
                        top: `${yFor(lastValue.value)}px`,
                    }"
                    >{{ count(lastValue.value) }}</span
                >
            </div>
            <span
                v-if="lastValue"
                aria-hidden="true"
                class="invisible pl-2.5 text-[13px] font-semibold tabular-nums"
            >
                {{ count(lastValue.value) }}
            </span>
            <div
                class="col-start-2 mt-1.5 flex justify-between gap-1 text-[11px] text-muted tabular-nums"
                aria-hidden="true"
            >
                <time
                    v-if="first"
                    :datetime="first"
                    :class="{ 'mx-auto': first === last }"
                    >{{ localTime(first, showDate) }}</time
                >
                <time
                    v-if="last && last !== first"
                    :datetime="last"
                    class="text-right"
                    >{{ localTime(last, showDate) }}</time
                >
            </div>
        </div>
        <p class="sr-only" aria-live="polite">
            <template v-if="activePoint">
                {{ localTime(activePoint.at, showDate) }}.
                <template v-for="(name, key) in metricLabels" :key="key">
                    {{ name }}:
                    {{
                        activePoint[key] === null
                            ? 'valoare indisponibilă'
                            : metricCount(activePoint[key])
                    }}.
                </template>
            </template>
        </p>
        <div class="sr-only">
            <table>
                <caption>
                    {{ `Măsurători TikTok · ${code}` }}
                </caption>
                <thead>
                    <tr>
                        <th scope="col">Ora măsurării</th>
                        <th
                            v-for="name in metricLabels"
                            :key="name"
                            scope="col"
                        >
                            {{ name }}
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="point in points" :key="point.at">
                        <th scope="row">
                            <time :datetime="point.at">{{
                                localTime(point.at, showDate)
                            }}</time>
                        </th>
                        <td v-for="(_, key) in metricLabels" :key="key">
                            {{
                                point[key] === null
                                    ? 'Indisponibilă'
                                    : metricCount(point[key])
                            }}
                        </td>
                    </tr>
                </tbody>
            </table>
        </div>
    </figure>
</template>

<style scoped>
.growth-tooltip {
    visibility: visible;
    width: min(10rem, 100%);
}
</style>
