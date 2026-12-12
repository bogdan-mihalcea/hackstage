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
        class="relative grid aspect-[3/4] shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-raised font-display font-semibold text-muted"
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
