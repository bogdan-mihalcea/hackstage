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
            <p class="studio-text-secondary">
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
        <div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <h3>TikTok</h3>
            <p class="studio-text-secondary">
                măsurat la
                <time :datetime="kit.tiktok.metrics_at">{{
                    localTime(kit.tiktok.metrics_at)
                }}</time>
            </p>
        </div>
        <dl
            class="studio-stat-strip studio-tile mt-2 grid grid-cols-2 px-3 sm:grid-cols-4 sm:px-2"
        >
            <div
                v-for="metric in metrics"
                :key="metric.label"
                class="flex min-w-0 flex-col gap-1 py-3.5 sm:px-3 sm:py-0"
            >
                <dt>{{ metric.label }}</dt>
                <dd class="studio-value order-first text-[28px] leading-[34px]">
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
