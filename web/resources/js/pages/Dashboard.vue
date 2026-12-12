<script setup lang="ts">
import { Head, Link, router } from '@inertiajs/vue3';
import { computed, onMounted, onUnmounted } from 'vue';
import StudioHeader from '@/components/StudioHeader.vue';
import DashboardArtists from '@/components/studio/DashboardArtists.vue';
import DashboardCampaigns from '@/components/studio/DashboardCampaigns.vue';
import DashboardSongs from '@/components/studio/DashboardSongs.vue';
import StudioOverview from '@/components/studio/StudioOverview.vue';
import { count, useLocalTime } from '@/components/studio/charts/format';
import type {
    AttentionItem,
    DashboardArtist,
    DashboardCampaign,
    DashboardSong,
} from '@/components/studio/dashboard';
import type { Overview } from '@/components/studio/overview';

const props = defineProps<{
    label: { name: string };
    overview: Overview;
    artists: DashboardArtist[];
    songs: DashboardSong[];
    campaigns: DashboardCampaign[];
    attention: AttentionItem[];
}>();

const localTime = useLocalTime();
const activeCampaigns = computed(
    () => props.campaigns.filter((campaign) => campaign.is_active).length,
);
const kpis = computed(() => {
    const { totals, tiktok } = props.overview;
    const tiles = [
        { label: 'Artiști', dot: 'bg-artist', value: props.artists.length },
        { label: 'Piese', dot: 'bg-artist', value: totals.songs },
        { label: 'Clipuri montate', dot: 'bg-ai', value: totals.engine_clips },
        { label: 'Kituri active', dot: 'bg-artist', value: totals.kits },
        { label: 'Deschideri de kit', dot: 'bg-fan', value: totals.kit_opens },
        { label: 'Clipuri de la fani', dot: 'bg-fan', value: totals.fan_clips },
        {
            label: 'Campanii active',
            dot: 'bg-artist',
            value: activeCampaigns.value,
        },
    ];

    return tiktok && tiktok.views !== null
        ? [
              ...tiles,
              {
                  label: 'Vizualizări măsurate pe TikTok',
                  dot: 'bg-fan',
                  value: tiktok.views,
                  measuredAt: tiktok.metrics_at,
              },
          ]
        : tiles;
});

let refresh: number;
onMounted(() => {
    refresh = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
            router.reload({
                only: [
                    'label',
                    'overview',
                    'artists',
                    'songs',
                    'campaigns',
                    'attention',
                ],
            });
        }
    }, 15_000);
});
onUnmounted(() => window.clearInterval(refresh));
</script>

<template>
    <Head title="Panou" />
    <StudioHeader />
    <main class="studio-shell grid gap-5 pt-6 pb-16 sm:gap-6 sm:pt-9">
        <header
            class="studio-ring relative isolate grid min-w-0 gap-4 overflow-hidden studio-panel p-4 sm:p-7 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end"
        >
            <div class="min-w-0">
                <p class="studio-overline mb-2">Panou</p>
                <h1 class="lg:text-left">{{ label.name }}</h1>
                <p class="mt-2 text-sm text-muted sm:text-base">
                    {{ count(artists.length) }}
                    {{ artists.length === 1 ? 'artist' : 'artiști' }} ·
                    {{ count(overview.totals.songs) }}
                    {{ overview.totals.songs === 1 ? 'piesă' : 'piese' }} ·
                    {{ count(activeCampaigns) }}
                    {{
                        activeCampaigns === 1
                            ? 'campanie activă'
                            : 'campanii active'
                    }}
                </p>
            </div>
            <div class="flex min-w-0 flex-wrap gap-2">
                <Link href="/artists" class="studio-secondary">Artist nou</Link>
                <Link href="/studio" class="studio-primary">Piesă nouă</Link>
                <Link href="/campaigns" class="studio-secondary"
                    >Campanie nouă</Link
                >
            </div>
        </header>

        <dl
            class="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3"
            :class="
                kpis.length === 8
                    ? 'xl:grid-cols-[repeat(7,minmax(0,1fr))_minmax(0,1.55fr)]'
                    : 'xl:grid-cols-7'
            "
        >
            <div
                v-for="item in kpis"
                :key="item.label"
                class="flex min-w-0 flex-col gap-1 studio-panel px-3 py-2.5 sm:px-4 sm:py-3"
            >
                <dt
                    class="flex items-baseline gap-1.5 text-sm leading-tight wrap-anywhere text-muted"
                >
                    <span
                        class="size-2 shrink-0 rounded-full"
                        :class="item.dot"
                        aria-hidden="true"
                    ></span>
                    {{ item.label }}
                </dt>
                <dd
                    class="studio-value order-first text-2xl leading-tight tabular-nums sm:text-3xl"
                >
                    {{ count(item.value) }}
                </dd>
                <dd
                    v-if="'measuredAt' in item && item.measuredAt"
                    class="text-xs text-muted"
                >
                    măsurat la
                    <time :datetime="item.measuredAt">{{
                        localTime(item.measuredAt)
                    }}</time>
                </dd>
            </div>
        </dl>

        <DashboardArtists :artists="artists" />

        <section
            v-if="attention.length"
            class="min-w-0 studio-panel p-4 sm:p-5"
            aria-labelledby="dashboard-attention-heading"
        >
            <h2 id="dashboard-attention-heading" class="mb-3">De făcut</h2>
            <ul class="divide-y divide-line border-t border-line">
                <li v-for="item in attention" :key="item.key">
                    <Link
                        :href="item.href"
                        class="group grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg py-2 text-sm hover:bg-raised/50"
                    >
                        <span
                            class="flex min-w-0 flex-col gap-x-3 wrap-anywhere sm:flex-row sm:items-baseline"
                        >
                            <span
                                class="font-semibold group-hover:text-artist"
                                >{{ item.title }}</span
                            >
                            <span class="text-muted">{{ item.label }}</span>
                        </span>
                        <span aria-hidden="true" class="text-lg text-artist"
                            >→</span
                        >
                    </Link>
                </li>
            </ul>
        </section>

        <DashboardCampaigns :campaigns="campaigns" />
        <DashboardSongs :songs="songs" />
        <StudioOverview :overview="overview" />
    </main>
</template>
