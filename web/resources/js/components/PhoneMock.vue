<script setup lang="ts">
defineProps<{
    variant: 'pov' | 'mesaj' | 'tranzitie';
}>();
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
            <div
                class="absolute inset-x-1.5 top-2 text-center text-[4.6cqw] leading-none font-semibold text-white/90"
            >
                Montaj asistat de AI
            </div>

            <template v-if="variant === 'pov'">
                <p
                    class="absolute inset-x-1.5 top-[14%] rounded-md bg-white px-1.5 py-1 text-[5.4cqw] leading-tight font-bold text-[#191324]"
                >
                    POV: am plecat fără să spunem cuiva
                </p>
                <p
                    class="absolute inset-x-[15%] top-[64%] text-center font-display text-[7.4cqw] leading-tight font-extrabold"
                >
                    <span class="text-white/45">Toată gașca-n</span>
                    <span class="text-white"> mașină,</span>
                    <span class="text-white/45"> geamurile jos</span>
                </p>
            </template>

            <template v-else-if="variant === 'mesaj'">
                <div
                    class="absolute inset-x-1.5 top-[47%] flex flex-col items-end"
                >
                    <p
                        class="max-w-[90%] rounded-xl rounded-br-sm bg-[#0a84ff] px-2 py-1.5 text-[6.2cqw] leading-tight font-medium text-white"
                    >
                        Hai să mai fugim o dată așa.
                    </p>
                    <span
                        class="mt-1 flex items-center gap-1 text-[5cqw] font-semibold text-white/75"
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
</style>
