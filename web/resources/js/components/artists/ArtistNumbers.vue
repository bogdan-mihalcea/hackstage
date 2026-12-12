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
            tone: 'bg-fan',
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
        class="grid gap-x-4 gap-y-3"
        :class="
            detailed
                ? 'grid-cols-2 studio-panel p-4 min-[900px]:grid-cols-5 sm:grid-cols-3 sm:p-5'
                : 'grid-cols-3'
        "
    >
        <div
            v-for="item in numbers"
            :key="item.label"
            class="flex min-w-0 flex-col gap-0.5"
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
                :class="detailed ? 'text-2xl' : 'text-base'"
            >
                {{ count(item.value) }}
            </dd>
        </div>
        <div
            v-if="artist.measured_views !== null && artist.metrics_at"
            class="col-span-full flex min-w-0 flex-col gap-0.5"
            :class="{ 'min-[900px]:col-span-1': detailed }"
        >
            <dt class="flex items-start gap-1.5">
                <span
                    class="mt-1.5 size-1.5 shrink-0 rounded-full bg-fan"
                    aria-hidden="true"
                ></span>
                Vizualizări măsurate pe TikTok
            </dt>
            <dd
                class="studio-value order-first"
                :class="detailed ? 'text-2xl' : 'text-base'"
            >
                {{ count(artist.measured_views) }}
            </dd>
            <dd class="studio-text-secondary pl-3">
                Ultima măsurare
                <time :datetime="artist.metrics_at">{{
                    localTime(artist.metrics_at, true)
                }}</time>
            </dd>
        </div>
    </dl>
</template>
