<script setup lang="ts">
const bars = Array.from({ length: 56 }, (_, index) => {
    const rhythm = Math.sin(index * 0.47) + Math.sin(index * 0.19 + 1.3);
    return Math.round(18 + ((rhythm + 2) / 4) * 82);
});
</script>

<template>
    <div aria-hidden="true" class="relative w-full pt-5">
        <span
            class="absolute top-0 z-20 -translate-x-1/2 rounded bg-night px-2 text-[0.65rem] font-semibold whitespace-nowrap text-artist"
            style="left: 61.5%"
        >
            fragmentul ales · 7–15 s
        </span>
        <div class="relative flex h-24 items-end gap-[2px] px-1 sm:h-28">
            <span
                v-for="(height, index) in bars"
                :key="index"
                class="z-0 min-w-0 flex-1 rounded-t-sm"
                :class="index >= 29 && index <= 39 ? 'bg-ai' : 'bg-ai/50'"
                :style="{ height: `${height}%` }"
            ></span>
            <span
                class="pointer-events-none absolute inset-y-0 z-10 rounded-lg border border-artist"
                style="left: 52%; width: 20%"
            ></span>
        </div>
    </div>
</template>
