<script setup lang="ts">
import { computed } from 'vue';
import { count } from './format';

const props = defineProps<{
    rows: { label: string; count: number }[];
    color: 'bg-chart-ai' | 'bg-chart-fan';
    empty: string;
}>();

const maximum = computed(() =>
    Math.max(0, ...props.rows.map((row) => row.count)),
);
</script>

<template>
    <ul v-if="maximum" class="grid gap-2 sm:gap-1">
        <li
            v-for="row in rows"
            :key="row.label"
            class="grid items-center sm:grid-cols-[minmax(8.5rem,2fr)_3fr] sm:gap-3"
        >
            <span class="text-sm wrap-anywhere text-muted">{{
                row.label
            }}</span>
            <div
                class="group relative grid min-h-8 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-sm"
                tabindex="0"
                role="img"
                :aria-label="`${row.label}: ${count(row.count)}`"
            >
                <div class="h-3" aria-hidden="true">
                    <div
                        class="relative h-full rounded-sm"
                        :class="color"
                        :style="{ width: `${(row.count / maximum) * 100}%` }"
                    >
                        <span
                            class="absolute top-1/2 left-full ml-2 -translate-y-1/2 text-sm font-bold text-ink tabular-nums"
                            >{{ count(row.count) }}</span
                        >
                    </div>
                </div>
                <span
                    class="invisible text-sm font-bold tabular-nums"
                    aria-hidden="true"
                    >{{ count(maximum) }}</span
                >
                <span
                    class="studio-chart-tooltip right-0 bottom-full wrap-anywhere"
                    aria-hidden="true"
                >
                    {{ row.label }}: {{ count(row.count) }}
                </span>
            </div>
        </li>
    </ul>
    <p v-else class="text-sm text-muted">{{ empty }}</p>
</template>
