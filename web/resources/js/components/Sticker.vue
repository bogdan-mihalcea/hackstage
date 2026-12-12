<script setup lang="ts">
// A solid, slightly tilted label. Decoration with text, never a button.
withDefaults(defineProps<{ tone?: 'artist' | 'ai' | 'fan'; tilt?: number }>(), {
    tone: 'artist',
    tilt: -4,
});
</script>

<template>
    <span
        class="sticker inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-display text-sm font-extrabold whitespace-nowrap text-on-artist"
        :class="{
            'bg-artist': tone === 'artist',
            'bg-ai': tone === 'ai',
            'bg-fan': tone === 'fan',
        }"
        :style="{ rotate: `${tilt}deg` }"
    >
        <slot />
    </span>
</template>
