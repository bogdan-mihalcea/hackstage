<script setup lang="ts">
import { computed } from 'vue';
import { count, seconds, useLocalTime } from './charts/format';
import HourlyColumns from './charts/HourlyColumns.vue';
import RankedBars from './charts/RankedBars.vue';
import SourceSegments from './charts/SourceSegments.vue';
import type { Overview, OverviewEvent } from './overview';
import PostGrowthList from './PostGrowthList.vue';

const props = defineProps<{ overview: Overview }>();
const localTime = useLocalTime();

const card = 'min-w-0 studio-panel p-4 sm:p-5';
const heading = 'mb-4';
const activity = computed(() => {
    const { activity } = props.overview;

    return {
        maximum: Math.max(
            0,
            ...activity.flatMap(({ opens, clips }) => [opens, clips]),
        ),
        opens: activity.map(({ at, opens }) => ({ at, value: opens })),
        clips: activity.map(({ at, clips }) => ({ at, value: clips })),
    };
});
const formats = computed(() => {
    const { pov, mesaj, tranzitie } = props.overview.ai.clips_by_format;

    return [
        { label: 'POV', count: pov },
        { label: 'Mesaj netrimis', count: mesaj },
        { label: 'Tranziție', count: tranzitie },
    ].sort((a, b) => b.count - a.count);
});
const aiCounts = computed(() => {
    const { lots_by_mode: lots, fragments_by_author: fragments } =
        props.overview.ai;

    return [
        { label: 'Loturi cu AI real', value: lots.codex, hide: !lots.codex },
        {
            label: 'Loturi cu AI simulat',
            value: lots.simulat,
            hide: !lots.simulat,
        },
        {
            label: 'Fragmente alese de AI',
            value: fragments.ai,
            hide: !props.overview.totals.lots,
        },
        {
            label: 'Fragmente alese de artist',
            value: fragments.artist,
            hide: !props.overview.totals.lots,
        },
        {
            label: 'Fragmente alese după reguli',
            value: fragments.simulat,
            hide: !fragments.simulat,
        },
    ].filter(({ hide }) => !hide);
});
const aiTimings = computed(() => {
    const timings = props.overview.ai;

    return [
        { label: 'Primul clip în medie', value: timings.first_clip_seconds },
        { label: 'Lotul întreg în medie', value: timings.lot_seconds },
        {
            label: 'Montaj mediu în studio',
            value:
                timings.engine_render.avg_ms === null
                    ? null
                    : timings.engine_render.avg_ms / 1000,
        },
        {
            label: 'Montaj mediu pentru fani',
            value:
                timings.fan_render.avg_ms === null
                    ? null
                    : timings.fan_render.avg_ms / 1000,
        },
    ].filter(
        (item): item is { label: string; value: number } => item.value !== null,
    );
});
const tiktokMetrics = computed(() => {
    const metrics = props.overview.tiktok;
    if (!metrics) return [];

    return [
        { label: 'Aprecieri', value: metrics.likes },
        { label: 'Comentarii', value: metrics.comments },
        { label: 'Distribuiri', value: metrics.shares },
        { label: 'Înscrieri măsurate', value: metrics.entries },
    ].filter(
        (item): item is { label: string; value: number } => item.value !== null,
    );
});
const eventDetails: Record<OverviewEvent, { label: string; color: string }> = {
    lot_ready: { label: 'Lot gata pentru', color: 'bg-ai' },
    version_approved: { label: 'Versiune aprobată pentru', color: 'bg-artist' },
    correction_rendered: { label: 'Corectură montată pentru', color: 'bg-ai' },
    kit_opened: { label: 'Kit deschis pentru', color: 'bg-fan' },
    fan_clip_ready: { label: 'Clip de fan gata pentru', color: 'bg-fan' },
    contest_entry: { label: 'Înscriere în concurs pentru', color: 'bg-fan' },
};
</script>

<template>
    <div class="grid gap-3 sm:gap-4 lg:grid-cols-[minmax(0,4fr)_minmax(0,5fr)]">
        <section :class="card">
            <h2 :class="heading">Drumul fanilor</h2>
            <RankedBars
                :rows="overview.funnel"
                color="bg-chart-fan"
                empty="Încă nu există activitate în kituri."
            />
        </section>

        <section :class="card">
            <h2 :class="heading">Activitate în ultimele 12 ore</h2>
            <div class="grid gap-4">
                <HourlyColumns
                    label="Deschideri de kit"
                    :points="activity.opens"
                    :maximum="activity.maximum"
                />
                <HourlyColumns
                    label="Clipuri de la fani"
                    :points="activity.clips"
                    :maximum="activity.maximum"
                />
            </div>
        </section>
    </div>

    <section :class="card">
        <h2 :class="heading">Postări urmărite pe TikTok</h2>
        <PostGrowthList :posts="overview.posts" />
    </section>

    <div
        class="grid items-start gap-3 sm:gap-4 lg:grid-cols-[minmax(0,4fr)_minmax(0,5fr)]"
    >
        <section :class="card">
            <h2 :class="heading">Ultimele evenimente</h2>
            <ol v-if="overview.recent.length" class="divide-y divide-line">
                <li
                    v-for="(event, index) in overview.recent"
                    :key="`${event.at}-${index}`"
                    class="grid grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-2.5 py-2 text-sm first:pt-0 last:pb-0"
                >
                    <span
                        class="size-2 self-start rounded-full"
                        :class="['mt-[0.4rem]', eventDetails[event.type].color]"
                        aria-hidden="true"
                    ></span>
                    <span class="break-words text-ink"
                        >{{ eventDetails[event.type].label }} „{{
                            event.song_title
                        }}”</span
                    >
                    <time
                        :datetime="event.at"
                        class="text-right text-muted tabular-nums"
                    >
                        <span
                            v-if="event.type === 'fan_clip_ready'"
                            class="block text-xs"
                            >Actualizat</span
                        >
                        {{ localTime(event.at) }}
                    </time>
                </li>
            </ol>
            <p v-else class="text-sm text-muted">Încă nu există evenimente.</p>
        </section>

        <div class="grid min-w-0 gap-3 sm:gap-4">
            <section :class="card">
                <h2 :class="heading">De unde vin fanii</h2>
                <div class="grid gap-4">
                    <SourceSegments
                        label="Deschideri de kit"
                        :sources="[
                            {
                                label: 'Aplicație',
                                count: overview.sources.opens.aplicatie,
                            },
                            {
                                label: 'Browser',
                                count: overview.sources.opens.browser,
                            },
                        ]"
                    />
                    <SourceSegments
                        label="Clipuri de la fani"
                        :sources="[
                            {
                                label: 'Filmat cu camera',
                                count: overview.sources.clips.camera,
                            },
                            {
                                label: 'Ales din galerie',
                                count: overview.sources.clips.fisier,
                            },
                        ]"
                    />
                </div>
            </section>

            <section v-if="overview.tiktok" :class="card">
                <div class="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h2 class="text-xl font-extrabold tracking-tight text-ink">
                        TikTok, măsurat
                    </h2>
                    <p class="text-sm text-muted">
                        măsurat la
                        <time :datetime="overview.tiktok.metrics_at">{{
                            localTime(overview.tiktok.metrics_at)
                        }}</time>
                    </p>
                </div>
                <dl class="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <div
                        v-for="item in tiktokMetrics"
                        :key="item.label"
                        class="flex min-w-0 flex-col gap-1 rounded-xl border border-line bg-night/45 p-2.5"
                    >
                        <dt class="text-sm leading-tight text-muted">
                            {{ item.label }}
                        </dt>
                        <dd
                            class="studio-value order-first text-lg leading-tight tabular-nums"
                        >
                            {{ count(item.value) }}
                        </dd>
                    </div>
                </dl>
            </section>
        </div>
    </div>
    <section :class="card">
        <h2 :class="heading">Ce a făcut AI-ul</h2>
        <div
            class="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-7"
        >
            <dl
                v-if="aiCounts.length || aiTimings.length"
                class="grid grid-cols-2 content-start gap-2 sm:grid-cols-4"
            >
                <div
                    v-for="item in aiCounts"
                    :key="item.label"
                    class="flex flex-col gap-0.5 rounded-xl border border-line bg-night/45 p-2.5"
                >
                    <dt class="text-sm leading-tight text-muted">
                        {{ item.label }}
                    </dt>
                    <dd
                        class="studio-value order-first text-lg leading-tight tabular-nums"
                    >
                        {{ count(item.value) }}
                    </dd>
                </div>
                <div
                    v-for="item in aiTimings"
                    :key="item.label"
                    class="flex flex-col gap-0.5 rounded-xl border border-line bg-night/45 p-2.5"
                >
                    <dt class="text-sm leading-tight text-muted">
                        {{ item.label }}
                    </dt>
                    <dd
                        class="studio-value order-first text-lg leading-tight tabular-nums"
                    >
                        {{ seconds(item.value) }}
                    </dd>
                </div>
            </dl>
            <div>
                <p class="studio-overline mb-2">Clipuri montate pe format</p>
                <RankedBars
                    :rows="formats"
                    color="bg-chart-ai"
                    empty="Încă nu există clipuri montate."
                />
            </div>
        </div>
    </section>
</template>
