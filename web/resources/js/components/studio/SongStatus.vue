<script setup lang="ts">
import { computed } from 'vue';
import type { SongStatus, StudioBatch } from './song';

const props = defineProps<{ status: SongStatus; batch: StudioBatch | null }>();
const active = computed(
    () =>
        ['nou', 'pregatire', 'analiza'].includes(props.status) ||
        (props.status === 'gata' && !!props.batch?.pending),
);
const badge = computed(() => {
    if (active.value) {
        return {
            label: 'În lucru',
            tone:
                props.status === 'analiza'
                    ? 'border-ai/25 bg-ai/15 text-ai'
                    : 'border-artist/25 bg-artist/10 text-artist',
        };
    }
    if (props.status === 'versuri') {
        return {
            label: 'Verifică versurile',
            tone: 'border-artist/45 bg-night/45 text-artist',
        };
    }
    if (
        props.status === 'eroare' ||
        (props.batch && props.batch.rendered < props.batch.total)
    ) {
        return {
            label: 'Eroare',
            tone: 'border-red-300/30 bg-red-400/10 text-red-200',
        };
    }
    return {
        label: 'Lot gata',
        tone: 'border-artist/30 bg-artist/12 text-artist',
    };
});
</script>

<template>
    <span
        class="inline-flex w-fit items-center gap-2 rounded-full border px-2.5 py-0.5 text-[13px] leading-5 font-bold"
        :class="badge.tone"
    >
        <span
            v-if="active"
            aria-hidden="true"
            class="flex h-3 w-3.5 shrink-0 items-end gap-0.5"
        >
            <span class="level-bar h-2"></span>
            <span class="level-bar h-3"></span>
            <span class="level-bar h-2.5"></span>
            <span class="level-bar h-1.5"></span>
        </span>
        {{ badge.label }}
    </span>
</template>

<style scoped>
.level-bar {
    flex: 1;
    transform-origin: bottom;
    border-radius: 9999px;
    background: currentColor;
    animation: studio-level 850ms ease-in-out infinite alternate;
}

.level-bar:nth-child(even) {
    animation-delay: -430ms;
}

@keyframes studio-level {
    from {
        transform: scaleY(0.35);
    }
}
</style>
