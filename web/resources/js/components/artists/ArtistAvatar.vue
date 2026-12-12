<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{ name: string }>();
const initials = computed(() =>
    props.name
        .trim()
        .split(/\s+/u)
        .slice(0, 2)
        .map((word) => Array.from(word)[0]?.toLocaleUpperCase('ro-RO'))
        .join(''),
);
</script>

<template>
    <span
        class="grid shrink-0 place-items-center rounded-[14px] bg-(--fill) font-semibold text-ink"
        aria-hidden="true"
        >{{ initials }}</span
    >
</template>
