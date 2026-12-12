<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import { count } from './charts/format';
import type { DashboardCampaign } from './dashboard';
import { metricCount, useMeasurementTime } from './postGrowth';

defineProps<{ campaigns: DashboardCampaign[] }>();
const localTime = useMeasurementTime();
</script>

<template>
    <section
        class="min-w-0 studio-panel p-4 sm:p-5"
        aria-labelledby="dashboard-campaigns-heading"
    >
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="dashboard-campaigns-heading">Campanii</h2>
            <Link href="/campaigns" class="studio-secondary"
                >Pornește o campanie</Link
            >
        </div>
        <ul v-if="campaigns.length" class="divide-y divide-line">
            <li v-for="campaign in campaigns" :key="campaign.id">
                <Link
                    :href="`/campaigns/${campaign.id}`"
                    class="group grid min-h-11 min-w-0 items-center gap-x-4 gap-y-3 rounded-xl py-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto]"
                >
                    <div class="min-w-0">
                        <span
                            class="studio-tag"
                            :class="campaign.is_active && 'studio-tag--artist'"
                            >{{
                                campaign.is_active
                                    ? 'Activă'
                                    : campaign.status === 'inchisa'
                                      ? 'Închisă'
                                      : 'Încheiată'
                            }}</span
                        >
                        <p
                            class="mt-1.5 font-semibold wrap-anywhere group-hover:underline"
                        >
                            {{ campaign.title }}
                        </p>
                        <p class="studio-text-secondary wrap-anywhere">
                            {{ campaign.artist }} · {{ campaign.song_title }}
                        </p>
                        <p
                            v-if="campaign.partner_name"
                            class="studio-text-secondary mt-0.5 wrap-anywhere"
                        >
                            {{ campaign.partner_name }}
                        </p>
                    </div>
                    <dl
                        class="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_minmax(0,1fr)]"
                    >
                        <div>
                            <dt>Premiu</dt>
                            <dd class="wrap-anywhere">{{ campaign.reward }}</dd>
                        </div>
                        <div>
                            <dt>Termen</dt>
                            <dd>
                                <time
                                    v-if="campaign.ends_at"
                                    :datetime="campaign.ends_at"
                                    >{{
                                        localTime(campaign.ends_at, true)
                                    }}</time
                                >
                                <span v-else>Fără termen</span>
                            </dd>
                        </div>
                        <div>
                            <dt>Înscrieri</dt>
                            <dd class="font-semibold tabular-nums">
                                {{ count(campaign.entries_count) }}
                            </dd>
                        </div>
                        <div>
                            <dt>Vizualizări măsurate</dt>
                            <dd class="font-semibold tabular-nums">
                                {{ metricCount(campaign.measured_views) }}
                                <time
                                    v-if="campaign.metrics_at"
                                    :datetime="campaign.metrics_at"
                                    class="studio-text-secondary block font-normal"
                                    >{{
                                        localTime(campaign.metrics_at, true)
                                    }}</time
                                >
                            </dd>
                        </div>
                    </dl>
                    <span
                        class="hidden text-lg text-muted lg:block"
                        aria-hidden="true"
                        >›</span
                    >
                </Link>
            </li>
        </ul>
        <p v-else class="studio-text-secondary">
            Nicio campanie încă. Aprobă un clip, apoi pornește o campanie de pe
            kitul lui.
        </p>
    </section>
</template>
