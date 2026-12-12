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
                    ? 'border-transparent bg-ai/10 text-ai'
                    : 'border-transparent bg-raised text-ink',
        };
    }
    if (props.status === 'versuri') {
        return {
            label: 'Verifică versurile',
            tone: 'border-artist/45 text-artist',
        };
    }
    if (
        props.status === 'eroare' ||
        (props.batch && props.batch.rendered < props.batch.total)
    ) {
        return {
            label: 'Eroare',
            tone: 'border-transparent bg-fan/10 text-fan',
        };
    }
    return {
        label: 'Lot gata',
        tone: 'border-transparent bg-artist/10 text-artist',
    };
});
</script>

<template>
    <span
        class="inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[13px] leading-5 font-semibold"
        :class="badge.tone"
    >
        <span
            v-if="active"
            aria-hidden="true"
            class="size-1.5 shrink-0 rounded-full bg-current motion-safe:animate-pulse"
        />
        {{ badge.label }}
    </span>
</template>
