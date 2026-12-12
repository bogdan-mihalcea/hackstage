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
        class="relative isolate grid shrink-0 place-items-center overflow-hidden rounded-xl border border-(--color-green-line) bg-raised font-display font-black text-artist before:absolute before:inset-[40%_-25%_auto] before:-z-10 before:aspect-square before:rounded-full before:border-[0.45rem] before:border-(--color-green-line)"
        aria-hidden="true"
        >{{ initials }}</span
    >
</template>
