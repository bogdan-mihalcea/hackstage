<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import { computed } from 'vue';
import ArtistAvatar from '@/components/artists/ArtistAvatar.vue';
import { count } from './charts/format';
import type { DashboardArtist } from './dashboard';
import { metricCount, useMeasurementTime } from './postGrowth';

const props = defineProps<{ artists: DashboardArtist[] }>();
const localTime = useMeasurementTime();
const fanScale = computed(() => props.artists[0]?.fan_clips || 1);
</script>

<template>
    <section
        class="min-w-0 studio-panel p-4 sm:p-5"
        aria-labelledby="dashboard-artists-heading"
    >
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="dashboard-artists-heading">Artiștii tăi</h2>
            <Link href="/artists" class="studio-secondary">Toți artiștii</Link>
        </div>
        <table
            v-if="artists.length"
            class="block w-full text-left lg:table lg:table-fixed"
            aria-labelledby="dashboard-artists-heading"
            role="table"
        >
            <thead
                class="sr-only lg:not-sr-only lg:table-header-group"
                role="rowgroup"
            >
                <tr role="row">
                    <th
                        scope="col"
                        class="w-[26%] pr-3 pb-2"
                        role="columnheader"
                    >
                        Artist
                    </th>
                    <th
                        scope="col"
                        class="w-[8%] pr-3 pb-2"
                        role="columnheader"
                    >
                        Piese
                    </th>
                    <th
                        scope="col"
                        class="w-[8%] pr-3 pb-2"
                        role="columnheader"
                    >
                        Kituri
                    </th>
                    <th
                        scope="col"
                        class="w-[12%] pr-3 pb-2"
                        role="columnheader"
                    >
                        Deschideri
                    </th>
                    <th
                        scope="col"
                        class="w-[19%] pr-3 pb-2"
                        role="columnheader"
                    >
                        Clipuri de la fani
                    </th>
                    <th
                        scope="col"
                        class="w-[11%] pr-3 pb-2"
                        role="columnheader"
                    >
                        Campanii
                    </th>
                    <th scope="col" class="w-[16%] pb-2" role="columnheader">
                        Vizualizări măsurate
                    </th>
                </tr>
            </thead>
            <tbody
                class="block divide-y divide-line border-t border-line lg:table-row-group"
                role="rowgroup"
            >
                <tr
                    v-for="artist in artists"
                    :key="artist.id"
                    class="grid grid-cols-3 gap-x-3 gap-y-2 py-3 lg:table-row lg:[&>*]:py-3 lg:[&>*:not(:last-child)]:pr-3"
                    role="row"
                >
                    <th
                        scope="row"
                        class="col-span-full min-w-0 text-left"
                        role="rowheader"
                    >
                        <Link
                            :href="`/artists/${artist.id}`"
                            class="flex items-center gap-2.5 wrap-anywhere hover:text-artist"
                        >
                            <ArtistAvatar
                                :name="artist.name"
                                class="size-10 text-xs"
                            />
                            {{ artist.name }}
                        </Link>
                    </th>
                    <td class="min-w-0 font-semibold tabular-nums" role="cell">
                        <span
                            class="studio-text-secondary block font-normal lg:hidden"
                            aria-hidden="true"
                            >Piese</span
                        >
                        {{ count(artist.songs_count) }}
                    </td>
                    <td class="min-w-0 font-semibold tabular-nums" role="cell">
                        <span
                            class="studio-text-secondary block font-normal lg:hidden"
                            aria-hidden="true"
                            >Kituri</span
                        >
                        {{ count(artist.kits_count) }}
                    </td>
                    <td class="min-w-0 font-semibold tabular-nums" role="cell">
                        <span
                            class="studio-text-secondary block font-normal lg:hidden"
                            aria-hidden="true"
                            >Deschideri</span
                        >
                        {{ count(artist.kit_opens) }}
                    </td>
                    <td class="min-w-0 font-semibold tabular-nums" role="cell">
                        <span
                            class="studio-text-secondary block font-normal lg:hidden"
                            aria-hidden="true"
                            >Clipuri de la fani</span
                        >
                        <span class="flex items-center gap-1.5">
                            <span
                                v-if="artist.fan_clips"
                                class="h-2 rounded-sm bg-chart-fan"
                                aria-hidden="true"
                                :style="{
                                    width: `calc((100% - 2.25rem) * ${artist.fan_clips / fanScale})`,
                                }"
                            ></span>
                            {{ count(artist.fan_clips) }}
                        </span>
                    </td>
                    <td class="min-w-0 font-semibold tabular-nums" role="cell">
                        <span
                            class="studio-text-secondary block font-normal lg:hidden"
                            aria-hidden="true"
                            >Campanii</span
                        >
                        {{ count(artist.campaigns_count) }}
                    </td>
                    <td class="min-w-0 font-semibold tabular-nums" role="cell">
                        <span
                            class="studio-text-secondary block font-normal lg:hidden"
                            aria-hidden="true"
                            >Vizualizări măsurate</span
                        >
                        {{ metricCount(artist.measured_views) }}
                        <time
                            v-if="artist.metrics_at"
                            :datetime="artist.metrics_at"
                            class="studio-text-secondary block font-normal"
                            >{{ localTime(artist.metrics_at) }}</time
                        >
                    </td>
                </tr>
            </tbody>
        </table>
        <p v-else class="studio-text-secondary">
            Niciun artist în repertoriu încă.
        </p>
    </section>
</template>
