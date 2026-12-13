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
        { label: 'Clipuri montate', dot: 'bg-ai', value: totals.engine_clips },
        { label: 'Kituri active', dot: 'bg-artist', value: totals.kits },
        { label: 'Deschideri de kit', dot: 'bg-fan', value: totals.kit_opens },
        { label: 'Clipuri de la fani', dot: 'bg-fan', value: totals.fan_clips },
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
        <header class="dashboard-poster">
            <p class="poster-credit">Imagine generată cu AI</p>
            <div
                class="grid min-w-0 gap-3 min-[900px]:grid-cols-[minmax(0,1fr)_auto] min-[900px]:items-end"
            >
                <div class="min-w-0">
                    <h1>{{ label.name }}</h1>
                    <p class="poster-counts">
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
                <div class="poster-actions flex min-w-0 flex-wrap gap-2">
                    <Link href="/studio" class="studio-primary"
                        >Piesă nouă</Link
                    >
                    <Link href="/artists" class="studio-secondary"
                        >Artist nou</Link
                    >
                    <Link href="/campaigns" class="studio-secondary">
                        Campanie nouă
                    </Link>
                </div>
            </div>
        </header>

        <dl
            class="studio-stat-strip grid grid-cols-2 studio-panel px-4 sm:px-2"
            :class="
                kpis.length === 5
                    ? 'sm:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.35fr)]'
                    : 'sm:grid-cols-4'
            "
        >
            <div
                v-for="item in kpis"
                :key="item.label"
                class="flex min-w-0 flex-col gap-1 py-3.5 sm:px-3 sm:py-0"
            >
                <dt class="flex items-start gap-1.5 wrap-anywhere">
                    <span
                        class="mt-1.5 size-1.5 shrink-0 rounded-full"
                        :class="item.dot"
                        aria-hidden="true"
                    ></span>
                    {{ item.label }}
                </dt>
                <dd class="studio-value order-first text-[28px] leading-[34px]">
                    {{ count(item.value) }}
                </dd>
                <dd
                    v-if="'measuredAt' in item && item.measuredAt"
                    class="studio-text-secondary pl-3"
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
            <ul class="divide-y divide-line">
                <li v-for="item in attention" :key="item.key">
                    <Link
                        :href="item.href"
                        class="group grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg py-2"
                    >
                        <span
                            class="flex min-w-0 flex-col gap-x-3 wrap-anywhere sm:flex-row sm:items-baseline"
                        >
                            <span
                                class="font-semibold group-hover:text-artist"
                                >{{ item.title }}</span
                            >
                            <span class="studio-text-secondary">{{
                                item.label
                            }}</span>
                        </span>
                        <span aria-hidden="true" class="text-lg text-muted"
                            >›</span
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

<style scoped>
.dashboard-poster {
    --color-ink: #fafaf7;
    --color-artist: #42ff30;
    --color-on-artist: #0c0c0d;
    --fill: #272729;

    display: grid;
    min-width: 0;
    min-height: clamp(12rem, 19vw, 15rem);
    align-content: space-between;
    gap: clamp(1.5rem, 4vw, 3rem);
    padding: clamp(0.875rem, 2.5vw, 2rem);
    border-radius: 20px;
    background:
        linear-gradient(
            180deg,
            transparent,
            rgb(12 12 13 / 0.68) 3.75rem,
            #0c0c0d
        ),
        #0c0c0d url('/images/landing/festival-crowd.webp') 58% 47% / cover;
    color: var(--color-ink);
}

.dashboard-poster h1 {
    font-size: clamp(2.375rem, 5vw, 4.5rem);
    font-weight: 900;
    line-height: 0.97;
    letter-spacing: -0.055em;
    text-wrap: balance;
}

.poster-counts {
    margin-top: 0.5rem;
    color: #e2e2e1;
    overflow-wrap: anywhere;
}

.poster-credit {
    justify-self: end;
    padding: 0.125rem 0.4375rem;
    border-radius: 5px;
    background: #0c0c0d;
    color: #fafaf7;
    font-size: 0.6875rem;
    line-height: 1.125rem;
}

.poster-actions :focus-visible {
    outline-color: #fafaf7;
}

@media (width < 380px) {
    .poster-actions .studio-primary {
        flex-basis: 100%;
    }

    .poster-actions .studio-secondary {
        flex: auto;
        padding-inline: 0.5rem;
    }
}

@media (width >= 900px) {
    .dashboard-poster {
        background:
            linear-gradient(
                90deg,
                rgb(12 12 13 / 0.94),
                rgb(12 12 13 / 0.22) 70%,
                transparent
            ),
            linear-gradient(
                0deg,
                #0c0c0d,
                rgb(12 12 13 / 0.36) 70%,
                transparent
            ),
            #0c0c0d url('/images/landing/festival-crowd.webp') center 43% /
                cover;
    }
}

@media (prefers-reduced-motion: reduce) {
    .poster-actions :is(.studio-primary, .studio-secondary) {
        transition: none;
    }

    .poster-actions
        :is(.studio-primary, .studio-secondary):active:not(:disabled) {
        scale: none;
    }
}
</style>
