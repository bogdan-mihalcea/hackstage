<script setup lang="ts">
import { ref } from 'vue';

// The cover is a plain image, not the video's own poster: Safari on iPhone
// left the box black when the video element was created a second time.
defineProps<{ src: string; poster: string | null }>();

const video = ref<HTMLVideoElement>();
const started = ref(false);

function play() {
    // Called straight from the tap, as Safari asks for playback with sound.
    void video.value?.play().catch(() => undefined);
}
</script>

<template>
    <div
        class="relative aspect-9/16 w-36 max-w-full overflow-hidden rounded-xl bg-black"
    >
        <video
            ref="video"
            :src="src"
            aria-label="Clipul de referință"
            class="size-full object-contain"
            playsinline
            :controls="started || !poster"
            :preload="poster ? 'none' : 'metadata'"
            @play="started = true"
        />
        <button
            v-if="poster && !started"
            type="button"
            class="absolute inset-0 grid place-items-center"
            aria-label="Pornește clipul de referință"
            @click="play"
        >
            <img
                :src="poster"
                alt=""
                class="absolute inset-0 size-full object-contain"
            />
            <span
                class="relative grid size-12 place-items-center rounded-full bg-black/60 text-white"
                aria-hidden="true"
            >
                <svg viewBox="0 0 24 24" class="ml-0.5 size-6 fill-current">
                    <path d="M8 5v14l11-7z" />
                </svg>
            </span>
        </button>
    </div>
</template>
