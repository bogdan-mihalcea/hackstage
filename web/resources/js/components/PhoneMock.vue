<script setup lang="ts">
const props = defineProps<{
    variant: 'pov' | 'mesaj' | 'tranzitie';
}>();

const imageSources = {
    pov: '/images/landing/clip-pov.webp',
    mesaj: '/images/landing/clip-mesaj.webp',
    tranzitie: '/images/landing/clip-tranzitie.webp',
} as const;

function hideFailedImage(event: Event) {
    (event.currentTarget as HTMLImageElement).hidden = true;
}
</script>

<template>
    <div
        class="w-full rounded-[1.8rem] border-[3px] border-[#30284a] bg-[#080611] p-1 shadow-xl"
    >
        <div
            class="@container relative aspect-[9/16] overflow-hidden rounded-[1.45rem] bg-raised"
            aria-hidden="true"
        >
            <div
                class="footage absolute inset-0"
                :class="`footage-${variant}`"
            ></div>
            <img
                :src="imageSources[props.variant]"
                alt=""
                decoding="async"
                class="phone-image absolute inset-0 h-full w-full object-cover"
                @error="hideFailedImage"
            />
            <template v-if="variant === 'tranzitie'">
                <img
                    src="/images/landing/festival-crowd.webp"
                    alt=""
                    decoding="async"
                    class="crowd-image absolute inset-0 h-full w-full object-cover"
                    @error="hideFailedImage"
                />
                <div class="transition-cut absolute inset-0"></div>
            </template>
            <div class="legibility-overlay absolute inset-0"></div>
            <div
                class="absolute inset-x-1.5 top-2 z-10 text-center text-[4.6cqw] leading-none font-semibold text-white/90"
            >
                Conține imagini generate cu AI
            </div>

            <template v-if="variant === 'pov'">
                <p
                    class="absolute inset-x-1.5 top-[14%] z-10 rounded-md bg-white px-1.5 py-1 text-[5.4cqw] leading-tight font-bold text-[#191324]"
                >
                    POV: am plecat fără să spunem cuiva
                </p>
                <p
                    class="absolute inset-x-[15%] top-[64%] z-10 text-center font-display text-[7.4cqw] leading-tight font-extrabold"
                >
                    <span class="lyric-word">Toată</span>
                    <span class="lyric-word">gașca-n</span>
                    <span class="lyric-word is-bright">mașină,</span>
                    <span class="lyric-word">geamurile</span>
                    <span class="lyric-word">jos</span>
                </p>
            </template>

            <template v-else-if="variant === 'mesaj'">
                <div
                    class="absolute inset-x-1.5 top-[47%] z-10 flex flex-col items-end"
                >
                    <p
                        class="bubble max-w-[90%] rounded-xl rounded-br-sm bg-[#0a84ff] px-2 py-1.5 text-[6.2cqw] leading-tight font-medium text-white"
                    >
                        Hai să mai fugim o dată așa.
                    </p>
                    <span
                        class="unsent mt-1 flex items-center gap-1 text-[5cqw] font-semibold text-white/75"
                    >
                        Netrimis <span class="text-red-400">!</span>
                    </span>
                </div>
            </template>

            <template v-else>
                <p
                    class="absolute inset-x-[15%] top-[64%] text-center font-display text-[7.4cqw] leading-tight font-extrabold text-white/45"
                >
                    geamurile jos,
                    <span class="text-white">muzica</span>
                    sus
                </p>
            </template>
        </div>
    </div>
</template>

<style scoped>
.footage-pov {
    background:
        linear-gradient(180deg, rgb(13 17 42 / 0.05), rgb(16 12 35 / 0.7)),
        linear-gradient(
            135deg,
            #83a29a 0%,
            #496477 38%,
            #d29d83 39%,
            #54405d 72%,
            #19172e 100%
        );
}

.footage-mesaj {
    background: linear-gradient(
        160deg,
        #171b38 0%,
        #4f385e 46%,
        #d28581 47%,
        #39213f 100%
    );
}

.footage-tranzitie {
    background: linear-gradient(
        135deg,
        #96aab2 0 49.2%,
        #f5d378 49.5% 50.5%,
        #533d70 50.8% 100%
    );
}

.phone-image,
.crowd-image {
    z-index: 1;
}

.crowd-image {
    clip-path: polygon(45% 48%, 100% 0, 100% 100%, 0 100%);
}

.transition-cut {
    z-index: 2;
    clip-path: polygon(44.4% 48%, 100% -0.6%, 100% 0.6%, 45.6% 48%);
    background: rgb(255 255 255 / 0.8);
}

.legibility-overlay {
    z-index: 3;
    background: linear-gradient(
        180deg,
        rgb(0 0 0 / 0.45) 0%,
        transparent 38%,
        rgb(0 0 0 / 0.6) 100%
    );
}

.lyric-word {
    color: rgb(255 255 255 / 0.45);
}

.lyric-word.is-bright {
    color: white;
}
</style>
