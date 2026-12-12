<script setup lang="ts">
import { computed } from 'vue';
import type { InsightRender } from '../songInsights';
import { seconds } from './format';

const props = defineProps<{ rows: InsightRender[] }>();

const maximum = computed(() =>
    Math.max(1, ...props.rows.map((row) => row.render_ms ?? 0)),
);

function timing(ms: number | null) {
    return ms === null ? 'Timp nemăsurat' : seconds(ms / 1000);
}
</script>

<template>
    <ul v-if="rows.length" class="grid gap-1">
        <li
            v-for="(row, index) in rows"
            :key="index"
            class="grid items-center sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-2"
        >
            <span
                class="flex flex-wrap items-center gap-x-2 text-sm text-muted"
            >
                {{ row.label }}
                <span
                    v-if="row.approved"
                    class="rounded-md border border-line px-1 text-[11px] font-semibold text-ink"
                >
                    Aprobat
                </span>
            </span>
            <div
                class="group relative grid min-h-8 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-sm"
                tabindex="0"
                role="img"
                :aria-label="
                    [
                        row.label,
                        timing(row.render_ms),
                        row.approved ? 'Aprobat' : null,
                    ]
                        .filter(Boolean)
                        .join(' · ')
                "
            >
                <div
                    v-if="row.render_ms !== null"
                    class="h-3 border-l border-line"
                    aria-hidden="true"
                >
                    <div
                        class="relative h-full rounded-sm bg-chart-ai"
                        :style="{
                            width: `${(row.render_ms / maximum) * 100}%`,
                        }"
                    >
                        <span
                            class="absolute top-1/2 left-full ml-2 -translate-y-1/2 text-sm font-bold whitespace-nowrap text-ink tabular-nums"
                        >
                            {{ timing(row.render_ms) }}
                        </span>
                    </div>
                </div>
                <span v-else class="text-sm text-muted" aria-hidden="true">{{
                    timing(null)
                }}</span>
                <span
                    class="invisible text-sm font-bold whitespace-nowrap tabular-nums"
                    aria-hidden="true"
                    >{{ timing(maximum) }}</span
                >
                <span
                    class="studio-chart-tooltip right-0 bottom-full"
                    aria-hidden="true"
                >
                    {{ row.label }} · {{ timing(row.render_ms)
                    }}<template v-if="row.approved"> · Aprobat</template>
                </span>
            </div>
        </li>
    </ul>
    <p v-else class="text-sm text-muted">
        Încă nu sunt clipuri montate în lot.
    </p>
</template>
