<script setup lang="ts">
import { computed } from 'vue';
import { count, seconds, useLocalTime } from './charts/format';
import RankedBars from './charts/RankedBars.vue';
import SourceSegments from './charts/SourceSegments.vue';
import PostGrowthList from './PostGrowthList.vue';
import type { InsightKit } from './songInsights';

const props = defineProps<{ kit: InsightKit }>();
const localTime = useLocalTime();
const rows = computed(() => {
    const { opens, qr_opens, uploads, ready, saved, shares, contest_entries } =
        props.kit;

    return [
        { label: 'Deschideri', count: opens },
        { label: 'Din care prin QR', count: qr_opens },
        { label: 'Clipuri primite', count: uploads },
        { label: 'Clipuri gata', count: ready },
        { label: 'Salvate pe telefon', count: saved },
        { label: 'Distribuiri', count: shares },
        { label: 'Înscrieri în concurs', count: contest_entries },
    ];
});
const metrics = computed(() => {
    const tiktok = props.kit.tiktok;
    if (!tiktok) return [];

    return [
        { label: 'Vizualizări', value: tiktok.views },
        { label: 'Aprecieri', value: tiktok.likes },
        { label: 'Comentarii', value: tiktok.comments },
        { label: 'Distribuiri', value: tiktok.shares },
    ];
});
</script>

<template>
    <div class="grid gap-5 lg:grid-cols-2 lg:gap-7">
        <RankedBars
            :rows="rows"
            color="bg-chart-fan"
            empty="Încă nu există activitate în kit."
        />
        <div class="grid content-start gap-4">
            <SourceSegments
                label="De unde s-a deschis kitul"
                :sources="[
                    {
                        label: 'Aplicație',
                        count: kit.opens - kit.browser_opens,
                    },
                    { label: 'Browser', count: kit.browser_opens },
                ]"
            />
            <SourceSegments
                label="De unde vin clipurile"
                :sources="[
                    { label: 'Cameră', count: kit.clip_sources.camera },
                    { label: 'Galerie', count: kit.clip_sources.fisier },
                ]"
            />
            <p class="text-sm text-muted">
                Montaj mediu pentru fani<span v-if="kit.avg_render_ms === null">
                    încă nemăsurat.</span
                >
                <strong v-else class="text-ink tabular-nums">
                    · {{ seconds(kit.avg_render_ms / 1000) }}</strong
                >
            </p>
        </div>
    </div>
    <div v-if="kit.tiktok" class="mt-4 border-t border-line pt-4">
        <p class="font-semibold text-ink">
            TikTok
            <span class="ml-1 text-sm font-normal text-muted"
                >măsurat la {{ localTime(kit.tiktok.metrics_at) }}</span
            >
        </p>
        <dl class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div
                v-for="metric in metrics"
                :key="metric.label"
                class="flex flex-col gap-0.5 rounded-xl border border-line bg-night/45 p-2.5"
            >
                <dt class="text-sm leading-tight text-muted">
                    {{ metric.label }}
                </dt>
                <dd
                    class="order-first font-display text-xl leading-none font-extrabold text-ink tabular-nums"
                >
                    {{ metric.value === null ? '—' : count(metric.value) }}
                </dd>
            </div>
        </dl>
    </div>
    <section class="mt-4 border-t border-line pt-4">
        <h3 class="mb-3 font-semibold text-ink">Cum cresc postările</h3>
        <PostGrowthList :posts="kit.posts" />
    </section>
</template>
