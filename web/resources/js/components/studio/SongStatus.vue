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
            tone: props.status === 'analiza' ? 'text-ai' : 'studio-tag--artist',
        };
    }
    if (props.status === 'versuri') {
        return {
            label: 'Verifică versurile',
            tone: 'studio-tag--artist',
        };
    }
    if (
        props.status === 'eroare' ||
        (props.batch && props.batch.rendered < props.batch.total)
    ) {
        return {
            label: 'Eroare',
            tone: 'text-red-200',
        };
    }
    return {
        label: 'Lot gata',
        tone: 'studio-tag--artist',
    };
});
</script>

<template>
    <span class="studio-tag w-fit" :class="badge.tone">
        {{ badge.label }}
    </span>
</template>
