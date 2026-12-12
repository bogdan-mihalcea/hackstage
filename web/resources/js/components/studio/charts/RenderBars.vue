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
            class="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-2 sm:grid-cols-[8rem_minmax(0,1fr)]"
        >
            <span
                class="studio-text-secondary flex flex-wrap items-center gap-x-2"
            >
                {{ row.label }}
                <span v-if="row.approved" class="studio-tag studio-tag--artist">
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
                    class="h-2"
                    aria-hidden="true"
                >
                    <div
                        class="relative h-full rounded-sm bg-chart-ai"
                        :style="{
                            width: `${(row.render_ms / maximum) * 100}%`,
                        }"
                    >
                        <span
                            class="absolute top-1/2 left-full ml-2 -translate-y-1/2 text-[13px] leading-[18px] font-semibold whitespace-nowrap text-ink tabular-nums"
                        >
                            {{ timing(row.render_ms) }}
                        </span>
                    </div>
                </div>
                <span v-else class="studio-text-secondary" aria-hidden="true">{{
                    timing(null)
                }}</span>
                <span
                    class="invisible text-[13px] leading-[18px] font-semibold whitespace-nowrap tabular-nums"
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
    <p v-else class="studio-text-secondary">
        Încă nu sunt clipuri montate în lot.
    </p>
</template>
