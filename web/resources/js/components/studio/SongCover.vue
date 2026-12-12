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
        class="cover-ring relative isolate grid aspect-[4/5] shrink-0 place-items-center overflow-hidden rounded-xl border border-(--color-green-line) bg-raised font-display font-black text-artist"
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

<style scoped>
.cover-ring::before {
    position: absolute;
    z-index: -1;
    inset: 25% 0 auto -30%;
    width: 140%;
    aspect-ratio: 1;
    border: 0.6rem solid var(--color-green-line);
    border-radius: 50%;
    content: '';
}
</style>
