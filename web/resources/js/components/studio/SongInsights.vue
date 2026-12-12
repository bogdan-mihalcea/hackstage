<script setup lang="ts">
import { router } from '@inertiajs/vue3';
import { computed, onMounted, onUnmounted } from 'vue';
import { count, seconds } from './charts/format';
import RenderBars from './charts/RenderBars.vue';
import SongTimeline from './charts/SongTimeline.vue';
import { clockTime } from './song';
import type { SongInsightsData } from './songInsights';
import SongKitInsights from './SongKitInsights.vue';

// The map sits above the lot and the numbers below it, so the lot stays near the top.
const props = defineProps<{
    insights: SongInsightsData;
    part: 'map' | 'numbers';
}>();
const card = 'min-w-0 rounded-2xl border border-line bg-surface p-4 sm:p-5';
const heading = 'mb-4 text-xl font-extrabold tracking-tight text-ink';
const sources: Record<string, string> = {
    lrc: 'Fișier LRC',
    internet: 'Internet (LRCLIB)',
    transcriere: 'Transcriere din audio',
    whisper: 'Transcriere din audio',
};
const facts = computed(() => {
    const { facts, map } = props.insights;
    const aiMode = facts.ai_mode === 'simulat' ? 'AI simulat' : 'AI real';
    const tiles: { label: string; value: string | null; detail?: string }[] = [
        {
            label: 'Durată',
            value: map.duration > 0 ? clockTime(map.duration) : null,
        },
        { label: 'Rânduri de versuri', value: count(facts.line_count) },
        { label: 'Cuvinte', value: count(facts.word_count) },
        { label: 'Rânduri de refren', value: count(facts.chorus_line_count) },
        {
            label: 'Sursa versurilor',
            value: facts.lyrics_source
                ? (sources[facts.lyrics_source] ?? facts.lyrics_source)
                : null,
        },
        {
            label: 'Cadre',
            value: count(facts.footage_count),
            detail: `${count(facts.video_count)} filmări · ${count(facts.image_count)} imagini`,
        },
        {
            label: 'Lot',
            value: facts.lot_number === null ? null : count(facts.lot_number),
            detail: facts.ai_mode ? aiMode : undefined,
        },
        {
            label: 'Clipuri în lot',
            value: facts.lot_number === null ? null : count(facts.clips),
        },
        {
            label: 'Până la primul clip',
            value:
                facts.first_clip_seconds === null
                    ? null
                    : seconds(facts.first_clip_seconds),
        },
        {
            label: 'Până la lotul întreg',
            value:
                facts.lot_seconds === null ? null : seconds(facts.lot_seconds),
        },
        { label: 'Corecturi în cuvinte', value: count(facts.corrections) },
        { label: 'Versiuni aprobate', value: count(facts.approved_versions) },
    ];

    return tiles.filter((tile) => tile.value !== null);
});

let refresh: number;
onMounted(() => {
    if (props.part !== 'map') return;
    refresh = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
            router.reload({ only: ['insights'] });
        }
    }, 15_000);
});
onUnmounted(() => window.clearInterval(refresh));
</script>

<template>
    <div class="grid gap-3 sm:gap-4">
        <section
            v-if="part === 'map'"
            :class="card"
            aria-labelledby="song-map-heading"
        >
            <h2 id="song-map-heading" :class="heading">Harta piesei</h2>
            <SongTimeline :map="insights.map" />
        </section>

        <div
            v-if="part === 'numbers'"
            class="grid items-start gap-3 sm:gap-4 lg:grid-cols-2"
        >
            <section :class="card" aria-labelledby="song-facts-heading">
                <h2 id="song-facts-heading" :class="heading">Despre piesă</h2>
                <dl class="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <div
                        v-for="fact in facts"
                        :key="fact.label"
                        class="flex min-w-0 flex-col gap-0.5 rounded-xl border border-line bg-night/45 p-2.5"
                    >
                        <dt class="order-2 text-sm leading-tight text-muted">
                            {{ fact.label }}
                        </dt>
                        <dd
                            class="font-display text-xl leading-none font-extrabold wrap-break-word text-ink tabular-nums"
                        >
                            {{ fact.value }}
                        </dd>
                        <dd
                            v-if="fact.detail"
                            class="order-3 text-xs leading-tight text-muted"
                        >
                            {{ fact.detail }}
                        </dd>
                    </div>
                </dl>
            </section>

            <section :class="card" aria-labelledby="song-renders-heading">
                <h2 id="song-renders-heading" :class="heading">
                    Timp de montaj pe clip
                </h2>
                <RenderBars :rows="insights.renders" />
            </section>
        </div>

        <section
            v-if="part === 'numbers'"
            :class="card"
            aria-labelledby="song-kit-heading"
        >
            <h2 id="song-kit-heading" :class="heading">Kitul în cifre</h2>
            <SongKitInsights v-if="insights.kit" :kit="insights.kit" />
            <p v-else class="text-sm text-muted">
                Aprobă o versiune ca să apară cifrele kitului.
            </p>
        </section>
    </div>
</template>
