<script setup lang="ts">
import { computed } from 'vue';
import { count, useLocalTime } from './format';

const props = defineProps<{
    label: string;
    points: { at: string; value: number }[];
    maximum: number;
}>();

const localTime = useLocalTime();
const hasActivity = computed(() =>
    props.points.some((point) => point.value > 0),
);
const step = computed(() => Math.max(1, Math.ceil(props.maximum / 2)));
const ticks = computed(() =>
    [2, 1, 0].map((multiple) => multiple * step.value),
);

function barHeight(value: number) {
    return (value / (step.value * 2)) * 100;
}

function hourRange(at: string) {
    const end = new Date(Date.parse(at) + 60 * 60 * 1000);
    return `${localTime(at)}–${localTime(end)}`;
}
</script>

<template>
    <figure class="min-w-0">
        <figcaption class="studio-overline mb-3">
            {{ label }}
        </figcaption>
        <div
            v-if="hasActivity"
            class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2"
        >
            <div
                class="relative col-start-1 row-start-1 flex h-[76px] flex-col justify-between text-right text-[11px] leading-none text-muted tabular-nums"
                aria-hidden="true"
            >
                <span
                    v-for="tick in ticks"
                    :key="tick"
                    class="relative -top-[5px] h-0"
                    >{{ count(tick) }}</span
                >
            </div>
            <div class="relative col-start-2 row-start-1 h-[76px]">
                <div
                    class="pointer-events-none absolute inset-0 flex flex-col justify-between"
                    aria-hidden="true"
                >
                    <span
                        v-for="tick in ticks"
                        :key="tick"
                        class="h-px bg-line"
                    ></span>
                </div>
                <div class="relative grid h-full grid-cols-12">
                    <div
                        v-for="(point, index) in points"
                        :key="point.at"
                        class="group grid min-w-0 items-end justify-items-center rounded-sm outline-offset-0"
                        tabindex="0"
                        role="img"
                        :aria-label="`${label}, ${hourRange(point.at)}: ${count(point.value)}`"
                    >
                        <span
                            v-if="point.value"
                            aria-hidden="true"
                            class="w-3/4 max-w-[18px] rounded-t-[3px] bg-chart-fan"
                            :style="{ height: `${barHeight(point.value)}%` }"
                        ></span>
                        <span
                            class="hourly-tooltip studio-chart-tooltip bottom-full"
                            :style="{
                                '--column-center': `${((index + 0.5) / 12) * 100}%`,
                            }"
                            aria-hidden="true"
                        >
                            {{ hourRange(point.at) }} ·
                            {{ label.toLowerCase() }}: {{ count(point.value) }}
                        </span>
                    </div>
                </div>
            </div>
            <div
                class="col-start-2 row-start-2 mt-1.5 grid grid-cols-12 text-center text-[11px] text-muted tabular-nums"
                aria-hidden="true"
            >
                <span
                    v-for="(point, index) in points"
                    :key="point.at"
                    class="flex min-w-0 justify-center whitespace-nowrap first:justify-start"
                    :class="index % 3 === 0 ? '' : 'invisible'"
                    >{{ localTime(point.at) }}</span
                >
            </div>
        </div>
        <p v-else class="studio-text-secondary">
            Nicio activitate în acest interval.
        </p>
    </figure>
</template>

<style scoped>
.hourly-tooltip {
    left: clamp(0px, var(--column-center) - 7rem, 100% - min(14rem, 100%));
    width: min(14rem, 100%);
}
</style>
