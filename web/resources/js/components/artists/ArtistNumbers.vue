<script setup lang="ts">
import { computed } from 'vue';
import { count } from '@/components/studio/charts/format';
import { useMeasurementTime } from '@/components/studio/postGrowth';
import type { Artist } from './roster';

type Stat = {
    label: string;
    value: number;
    tone?: string;
    measuredAt?: string;
};

const props = defineProps<{ artist: Artist; detailed?: boolean }>();
const localTime = useMeasurementTime();
const numbers = computed(() => {
    const artist = props.artist;
    const songs = { label: 'Piese', value: artist.songs_count };
    const clips = { label: 'Clipuri montate', value: artist.engine_clips };
    const kits = { label: 'Kituri', value: artist.approved_versions };
    const opens = { label: 'Deschideri', value: artist.kit_opens };
    const fanClips = {
        label: 'Clipuri de la fani',
        value: artist.fan_clips,
        tone: 'bg-fan',
    };
    const campaigns = { label: 'Campanii', value: artist.campaigns_count };
    const stats: Stat[] = props.detailed
        ? [songs, clips, kits, opens]
        : [songs, clips, kits, opens, fanClips, campaigns];

    if (artist.measured_views !== null && artist.metrics_at) {
        stats.push({
            label: 'Vizualizări măsurate pe TikTok',
            value: artist.measured_views,
            tone: 'bg-fan',
            measuredAt: artist.metrics_at,
        });
    }

    return {
        stats,
        rows: [
            { label: 'Piese cu lot gata', value: artist.songs_with_ready_lot },
            fanClips,
            { label: 'Înscrieri în concurs', value: artist.contest_entries },
            campaigns,
            { label: 'Campanii active', value: artist.active_campaigns },
        ],
    };
});
</script>

<template>
    <dl
        class="grid"
        :class="
            detailed
                ? [
                      'studio-stat-strip grid-cols-2 studio-panel px-4 sm:px-2',
                      numbers.stats.length === 5
                          ? 'sm:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.35fr)]'
                          : 'sm:grid-cols-4',
                  ]
                : 'grid-cols-3 gap-x-4 gap-y-3'
        "
    >
        <div
            v-for="item in numbers.stats"
            :key="item.label"
            class="flex min-w-0 flex-col"
            :class="
                detailed
                    ? 'gap-1 py-3.5 sm:px-3 sm:py-0'
                    : ['gap-0.5', item.measuredAt && 'col-span-full']
            "
        >
            <dt class="flex items-start gap-1.5 wrap-anywhere">
                <span
                    v-if="item.tone"
                    :class="item.tone"
                    class="mt-1.5 size-1.5 shrink-0 rounded-full"
                    aria-hidden="true"
                ></span>
                {{ item.label }}
            </dt>
            <dd
                class="studio-value order-first"
                :class="detailed ? 'text-[28px] leading-[34px]' : 'text-base'"
            >
                {{ count(item.value) }}
            </dd>
            <dd v-if="item.measuredAt" class="studio-text-secondary pl-3">
                Ultima măsurare
                <time :datetime="item.measuredAt">{{
                    localTime(item.measuredAt, true)
                }}</time>
            </dd>
        </div>
    </dl>
    <dl
        v-if="detailed"
        class="grid studio-panel px-4 min-[900px]:grid-cols-2 min-[900px]:gap-x-5 sm:px-5"
    >
        <div
            v-for="item in numbers.rows"
            :key="item.label"
            class="studio-metric-row flex min-h-11 items-center justify-between gap-3 py-2"
        >
            <dt>{{ item.label }}</dt>
            <dd class="text-right font-semibold tabular-nums">
                {{ count(item.value) }}
            </dd>
        </div>
    </dl>
</template>
