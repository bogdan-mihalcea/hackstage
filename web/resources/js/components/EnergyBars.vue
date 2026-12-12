<script setup lang="ts">
const bars = Array.from({ length: 96 }, (_, index) => {
    const height =
        18 +
        ((Math.sin(index * 0.47) + Math.sin(index * 0.19 + 1.3) + 2) / 4) * 82;
    const tone =
        index >= 34 && index < 48
            ? 'bg-artist'
            : index >= 74 && index < 83
              ? 'bg-fan'
              : 'bg-ai/35';

    // Rounded so the server and the browser print the same value.
    return { height: `${height.toFixed(2)}%`, tone };
});
</script>

<template>
    <div
        class="energy-bars flex h-10 w-full shrink-0 items-end gap-[2px] overflow-hidden px-3 lg:h-24 lg:px-5"
        aria-hidden="true"
    >
        <span
            v-for="(bar, index) in bars"
            :key="index"
            class="energy-bar min-w-0 flex-1 origin-bottom rounded-t-full"
            :class="bar.tone"
            :style="{ height: bar.height }"
        ></span>
    </div>
</template>
