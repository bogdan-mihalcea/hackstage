<script setup lang="ts">
import { computed } from 'vue';
import { count } from './format';

const props = defineProps<{
    label: string;
    sources: { label: string; count: number }[];
}>();

const active = computed(() =>
    props.sources.filter((source) => source.count > 0),
);
const tones = ['bg-chart-fan', 'bg-chart-fan/70'];
</script>

<template>
    <figure>
        <figcaption class="studio-overline">
            {{ label }}
        </figcaption>
        <template v-if="active.length">
            <div class="mt-1 flex min-h-8 items-center gap-0.5">
                <div
                    v-for="(source, index) in sources"
                    v-show="source.count > 0"
                    :key="source.label"
                    class="group relative grid h-8 min-w-0 place-items-center rounded-sm"
                    :style="{ flex: `${source.count} 1 0%` }"
                    tabindex="0"
                    role="img"
                    :aria-label="`${source.label}: ${count(source.count)}`"
                >
                    <span
                        class="h-2 w-full rounded-sm"
                        :class="tones[index]"
                        aria-hidden="true"
                    ></span>
                    <span
                        class="studio-chart-tooltip bottom-full"
                        :class="index === 0 ? 'left-0' : 'right-0'"
                        aria-hidden="true"
                        >{{ source.label }}: {{ count(source.count) }}</span
                    >
                </div>
            </div>
            <ul
                class="studio-text-secondary mt-0.5 flex flex-wrap gap-x-4 gap-y-1"
            >
                <li
                    v-for="(source, index) in sources"
                    :key="source.label"
                    class="inline-flex items-center gap-2"
                >
                    <span
                        class="size-1.5 shrink-0 rounded-full"
                        :class="tones[index]"
                        aria-hidden="true"
                    ></span>
                    {{ source.label }}
                    <span class="font-semibold text-ink tabular-nums">{{
                        count(source.count)
                    }}</span>
                </li>
            </ul>
        </template>
        <p v-else class="studio-text-secondary mt-2">Încă nimic de arătat.</p>
    </figure>
</template>
