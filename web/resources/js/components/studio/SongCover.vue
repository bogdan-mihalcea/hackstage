<script setup lang="ts">
import { ref, watch } from 'vue';

const props = defineProps<{ title: string; url: string | null }>();
const failed = ref(false);
watch(
    () => props.url,
    () => {
        failed.value = false;
    },
);
</script>

<template>
    <div
        class="relative grid aspect-[4/5] shrink-0 place-items-center overflow-hidden rounded-xl border border-white/15 bg-linear-to-br from-raised via-surface to-night font-display font-extrabold text-ink shadow-lg shadow-ai-solid/25"
        aria-hidden="true"
    >
        <img
            v-if="url && !failed"
            :src="url"
            alt=""
            class="absolute inset-0 size-full object-cover"
            @error="failed = true"
        />
        <span v-else>{{
            Array.from(title.trim())[0]?.toLocaleUpperCase('ro-RO')
        }}</span>
    </div>
</template>
