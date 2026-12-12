<script setup lang="ts">
import { computed } from 'vue';
import type { Variant } from './useLot';

const props = defineProps<{ variant: Variant }>();
const emit = defineEmits<{ play: [player: HTMLVideoElement] }>();

const formats = {
    pov: 'POV',
    mesaj: 'Mesaj',
    tranzitie: 'Tranziție',
};
const variantStatuses = {
    propus: 'Propus',
    aprobat: 'Aprobat',
    exclus: 'Exclus',
};
const renderStatuses = {
    in_coada: 'În coadă',
    randare: 'Se randează',
    gata: 'Clipul video nu este disponibil.',
    eroare: 'Randarea a eșuat',
};
const version = computed(() => props.variant.versions.at(-1));

function play(event: Event) {
    if (event.currentTarget instanceof HTMLVideoElement) {
        emit('play', event.currentTarget);
    }
}
</script>

<template>
    <article
        v-if="version"
        class="min-w-0 rounded-2xl border bg-surface p-3 sm:p-4"
        :class="
            variant.status === 'aprobat' ? 'border-artist/50' : 'border-line'
        "
        :aria-labelledby="`variant-${variant.id}`"
    >
        <div class="flex flex-wrap items-center justify-between gap-2">
            <h3
                :id="`variant-${variant.id}`"
                class="font-display text-lg font-bold"
            >
                {{ formats[variant.format] }}
            </h3>
            <span
                class="rounded-full px-3 py-1 text-xs font-bold"
                :class="
                    variant.status === 'aprobat'
                        ? 'bg-artist/10 text-artist'
                        : 'bg-raised text-muted'
                "
                aria-live="polite"
            >
                {{ variantStatuses[variant.status] }}
            </span>
        </div>

        <div
            class="mx-auto mt-3 aspect-[9/16] w-full max-w-64 overflow-hidden rounded-xl bg-night"
        >
            <video
                v-if="version.render_status === 'gata' && version.video_url"
                :key="version.id"
                :src="version.video_url"
                :poster="version.poster_url ?? undefined"
                :aria-label="`${formats[variant.format]} · v${version.number}`"
                class="h-full w-full object-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-artist"
                controls
                playsinline
                preload="none"
                @play="play"
            ></video>
            <div
                v-else
                class="grid h-full place-content-center gap-2 p-4 text-center text-sm break-words text-muted"
                aria-live="polite"
            >
                <p class="font-semibold">
                    {{ renderStatuses[version.render_status] }}
                </p>
                <p v-if="version.message">{{ version.message }}</p>
            </div>
        </div>

        <p class="mt-3 text-xs font-bold text-ai">
            {{ version.plan.ai_label || 'Montaj asistat de AI' }}
        </p>
        <p v-if="version.render_ms !== null" class="mt-1 text-xs text-muted">
            Randat în {{ (version.render_ms / 1000).toLocaleString('ro-RO') }} s
        </p>
    </article>
</template>
