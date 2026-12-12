<script setup lang="ts">
import { computed } from 'vue';
import { count } from '@/components/studio/charts/format';
import { useMeasurementTime } from '@/components/studio/postGrowth';
import type { Artist } from './roster';

const props = defineProps<{ artist: Artist; detailed?: boolean }>();
const localTime = useMeasurementTime();
const numbers = computed(() => {
    const artist = props.artist;

    return [
        { label: 'Piese', value: artist.songs_count },
        ...(props.detailed
            ? [
                  {
                      label: 'Piese cu lot gata',
                      value: artist.songs_with_ready_lot,
                  },
              ]
            : []),
        { label: 'Clipuri montate', value: artist.engine_clips },
        { label: 'Kituri', value: artist.approved_versions },
        { label: 'Deschideri', value: artist.kit_opens },
        {
            label: 'Clipuri de la fani',
            value: artist.fan_clips,
            tone: 'text-fan',
        },
        ...(props.detailed
            ? [{ label: 'Înscrieri în concurs', value: artist.contest_entries }]
            : []),
        { label: 'Campanii', value: artist.campaigns_count },
        ...(props.detailed
            ? [{ label: 'Campanii active', value: artist.active_campaigns }]
            : []),
    ];
});
</script>

<template>
    <dl
        class="grid gap-x-2 gap-y-3"
        :class="
            detailed
                ? 'grid-cols-2 min-[375px]:grid-cols-3 lg:grid-cols-5'
                : 'grid-cols-3'
        "
    >
        <div
            v-for="item in numbers"
            :key="item.label"
            class="flex min-w-0 flex-col gap-0.5"
            :class="detailed ? 'studio-panel p-3 sm:p-4' : undefined"
        >
            <dt class="text-xs leading-tight text-muted">{{ item.label }}</dt>
            <dd
                class="studio-value order-first tabular-nums"
                :class="[item.tone, detailed ? 'text-2xl' : 'text-base']"
            >
                {{ count(item.value) }}
            </dd>
        </div>
        <div
            v-if="artist.measured_views !== null && artist.metrics_at"
            class="col-span-full flex min-w-0 flex-col gap-0.5"
            :class="
                detailed ? 'studio-panel p-3 sm:p-4 lg:col-span-1' : undefined
            "
        >
            <dt class="text-xs leading-tight text-muted">
                Vizualizări măsurate pe TikTok
            </dt>
            <dd
                class="studio-value order-first text-fan tabular-nums"
                :class="detailed ? 'text-2xl' : 'text-base'"
            >
                {{ count(artist.measured_views) }}
            </dd>
            <dd class="text-xs text-muted">
                Ultima măsurare
                <time :datetime="artist.metrics_at">{{
                    localTime(artist.metrics_at, true)
                }}</time>
            </dd>
        </div>
    </dl>
</template>
