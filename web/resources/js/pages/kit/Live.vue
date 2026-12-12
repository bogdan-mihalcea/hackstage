<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';

type WallClip = {
    id: number;
    video_url: string;
    poster_url: string;
    ready_at: string | null;
};

type LivePayload = {
    kit: { title: string; artist: string; ai_label: string };
    campaign: {
        partner_name: string;
        title: string;
        reward: string;
        hashtag: string | null;
    } | null;
    path: {
        opens: number;
        uploads: number;
        ready: number;
        saved: number;
        qr_opens: number;
        browser_opens: number;
        shares: number;
    };
    wall: WallClip[];
    top: {
        code: string;
        post_author: string | null;
        views: number | null;
        likes: number | null;
        measured_at: string | null;
        status: string;
    }[];
    updated_at: string;
};

type Tile = WallClip & { videoFailed: boolean };

const initial = defineProps<LivePayload>();
const live = shallowRef<LivePayload>(initial);
const tiles = ref<Tile[]>(initial.wall.map(asTile));
const reducedMotion = ref(true);

const steps = computed(() => [
    { label: 'Deschideri de kit', count: live.value.path.opens },
    { label: 'Filmări trimise', count: live.value.path.uploads },
    { label: 'Clipuri gata', count: live.value.path.ready },
    { label: 'Salvate', count: live.value.path.saved },
]);

const otherCounts = computed(() => [
    { label: 'Scanări QR', count: live.value.path.qr_opens },
    { label: 'Deschideri din browser', count: live.value.path.browser_opens },
    { label: 'Apăsări pe Distribuie', count: live.value.path.shares },
]);

const numbers = new Intl.NumberFormat('ro-RO', { useGrouping: 'always' });
const clock = new Intl.DateTimeFormat('ro-RO', {
    hour: '2-digit',
    minute: '2-digit',
});

function asTile(clip: WallClip): Tile {
    return { ...clip, videoFailed: false };
}

let pollUrl: URL;
let timer: number | undefined;
let request: AbortController | undefined;
let motionPreference: MediaQueryList;

async function refresh() {
    if (document.hidden || request) return;

    const pending = new AbortController();
    request = pending;
    try {
        const response = await fetch(pollUrl, {
            signal: pending.signal,
            headers: { Accept: 'application/json' },
            cache: 'no-store',
        });
        if (!response.ok) return;

        const next = (await response.json()) as LivePayload;
        if (pending.signal.aborted) return;

        const previous = new Map(tiles.value.map((clip) => [clip.id, clip]));
        tiles.value = next.wall.map((clip) => {
            const tile = previous.get(clip.id);
            // Keep the loaded media when the only change is the signature.
            return tile?.ready_at === clip.ready_at ? tile : asTile(clip);
        });
        live.value = next;
    } catch {
        // Keep the last snapshot until the next successful refresh.
    } finally {
        if (request === pending) request = undefined;
    }
}

function stopPolling() {
    window.clearInterval(timer);
    request?.abort();
    request = undefined;
}

function syncVisibility() {
    stopPolling();
    if (document.hidden) return;

    void refresh();
    timer = window.setInterval(() => void refresh(), 5000);
}

function syncMotion() {
    reducedMotion.value = motionPreference.matches;
}

function recoverVideo(clip: Tile) {
    const latest = live.value.wall.find((item) => item.id === clip.id);
    const expires = new URL(clip.video_url).searchParams.get('expires');

    if (latest) clip.poster_url = latest.poster_url;
    if (
        expires &&
        Date.now() >= Number(expires) * 1000 &&
        latest &&
        latest.video_url !== clip.video_url
    ) {
        clip.video_url = latest.video_url;
        return;
    }

    clip.videoFailed = true;
}

onMounted(() => {
    pollUrl = new URL(window.location.href);
    pollUrl.searchParams.set('json', '1');
    motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    syncMotion();
    syncVisibility();
    motionPreference.addEventListener('change', syncMotion);
    document.addEventListener('visibilitychange', syncVisibility);
});

onBeforeUnmount(() => {
    stopPolling();
    motionPreference.removeEventListener('change', syncMotion);
    document.removeEventListener('visibilitychange', syncVisibility);
});
</script>

<template>
    <Head :title="`Zidul live · ${live.kit.title}`" />
    <main
        lang="ro"
        class="mx-auto min-h-screen max-w-[1800px] px-4 py-6 sm:px-7 lg:px-11 lg:py-[clamp(1rem,3vh,2.25rem)]"
    >
        <header class="flex flex-wrap items-end justify-between gap-5">
            <div class="min-w-0 flex-1 basis-80">
                <p class="text-lg font-bold text-artist sm:text-xl">
                    {{ live.kit.artist }}
                </p>
                <h1
                    class="mt-1 text-[clamp(2.5rem,4.2vw,4.75rem)] leading-[1.05] font-extrabold tracking-tight wrap-break-word"
                >
                    {{ live.kit.title }}
                </h1>
            </div>
            <div
                v-if="live.campaign"
                class="max-w-full rounded-2xl border border-fan/25 bg-surface px-5 py-3 sm:max-w-md"
            >
                <p class="text-sm font-bold text-fan sm:text-base">
                    {{ live.campaign.partner_name }}
                    <span v-if="live.campaign.hashtag">
                        · {{ live.campaign.hashtag }}
                    </span>
                </p>
                <p
                    class="mt-1 font-display text-xl font-extrabold wrap-break-word sm:text-2xl"
                >
                    Premiu · {{ live.campaign.reward }}
                </p>
            </div>
        </header>

        <section
            aria-labelledby="path-heading"
            class="mt-5 rounded-3xl border border-line bg-surface p-4 sm:px-6 lg:mt-[clamp(1rem,2.4vh,1.75rem)]"
        >
            <div class="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="path-heading" class="text-xl font-extrabold">
                    Parcursul fanilor
                </h2>
                <p class="text-sm text-muted">
                    Actualizat la
                    <time :datetime="live.updated_at" class="tabular-nums">
                        {{ clock.format(new Date(live.updated_at)) }}
                    </time>
                </p>
            </div>
            <ol class="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-8">
                <li
                    v-for="(step, index) in steps"
                    :key="step.label"
                    class="relative rounded-xl bg-raised px-3 py-2 sm:px-4"
                >
                    <p
                        class="font-display text-[clamp(2.25rem,5.25vh,4.125rem)] leading-none font-extrabold text-fan tabular-nums"
                    >
                        {{ numbers.format(step.count) }}
                    </p>
                    <p class="mt-1 text-sm font-bold sm:text-base xl:text-lg">
                        {{ step.label }}
                    </p>
                    <span
                        v-if="index < steps.length - 1"
                        aria-hidden="true"
                        class="absolute top-1/2 -right-7 hidden -translate-y-1/2 text-2xl text-muted sm:block"
                        >→</span
                    >
                </li>
            </ol>
            <dl
                class="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm sm:text-base"
            >
                <div
                    v-for="item in otherCounts"
                    :key="item.label"
                    class="flex items-baseline gap-2"
                >
                    <dt class="text-muted">{{ item.label }}</dt>
                    <dd class="font-bold tabular-nums">
                        {{ numbers.format(item.count) }}
                    </dd>
                </div>
            </dl>
        </section>

        <div
            class="mt-5 grid items-start gap-5 lg:mt-[clamp(1rem,2.4vh,1.75rem)]"
            :class="{
                'lg:grid-cols-[minmax(0,1fr)_minmax(19rem,0.42fr)]':
                    live.campaign,
            }"
        >
            <section aria-labelledby="wall-heading" class="min-w-0">
                <h2
                    id="wall-heading"
                    class="font-display text-3xl leading-tight font-extrabold text-fan xl:text-4xl"
                >
                    Zidul live
                </h2>
                <ul
                    v-if="tiles.length"
                    class="wall-grid mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3"
                >
                    <li
                        v-for="clip in tiles"
                        :key="clip.id"
                        class="aspect-[9/16] overflow-hidden rounded-xl border border-line bg-surface"
                    >
                        <img
                            v-if="reducedMotion || clip.videoFailed"
                            :src="clip.poster_url"
                            alt="Posterul unui clip de fan"
                            class="block size-full object-cover"
                        />
                        <video
                            v-else
                            :src="clip.video_url"
                            :poster="clip.poster_url"
                            aria-label="Clip de fan"
                            class="block size-full object-cover"
                            muted
                            playsinline
                            loop
                            autoplay
                            @error="recoverVideo(clip)"
                        />
                    </li>
                </ul>
                <p
                    v-else
                    class="mt-3 rounded-2xl border border-line bg-surface px-5 py-8 text-lg text-muted"
                >
                    Niciun clip cu acord de afișare încă.
                </p>
                <p class="mt-3 max-w-3xl text-sm text-muted">
                    Zidul arată doar clipurile pentru care fanii și-au dat
                    acordul. Fiecare clip poartă eticheta «Montaj asistat de
                    AI».
                </p>
            </section>

            <section
                v-if="live.campaign"
                aria-labelledby="top-heading"
                class="min-w-0 rounded-3xl border border-line bg-surface px-4 py-3 sm:px-5 lg:py-4"
            >
                <h2
                    id="top-heading"
                    class="text-2xl font-extrabold xl:text-3xl"
                >
                    Clasament TikTok
                </h2>
                <ol v-if="live.top.length" class="mt-2 divide-y divide-line">
                    <li
                        v-for="(entry, rank) in live.top"
                        :key="entry.code"
                        class="flex gap-3 py-2 xl:py-3"
                    >
                        <span
                            class="min-w-6 text-lg font-bold text-fan tabular-nums"
                            >{{ rank + 1 }}</span
                        >
                        <div class="min-w-0 flex-1">
                            <p class="font-bold wrap-break-word sm:text-lg">
                                {{ entry.post_author || entry.code }}
                                <span
                                    v-if="entry.post_author"
                                    class="ml-1 text-sm font-medium whitespace-nowrap text-muted"
                                    >{{ entry.code }}</span
                                >
                            </p>
                            <p class="text-sm text-muted xl:text-base">
                                Vizualizări:
                                <strong class="text-ink tabular-nums">{{
                                    entry.views === null
                                        ? 'nemăsurate'
                                        : numbers.format(entry.views)
                                }}</strong>
                                <span>
                                    · Aprecieri:
                                    {{
                                        entry.likes === null
                                            ? 'nemăsurate'
                                            : numbers.format(entry.likes)
                                    }}</span
                                >
                            </p>
                            <p
                                v-if="entry.measured_at"
                                class="text-sm text-muted"
                            >
                                Citite la
                                <time :datetime="entry.measured_at">{{
                                    clock.format(new Date(entry.measured_at))
                                }}</time>
                            </p>
                        </div>
                    </li>
                </ol>
                <p v-else class="mt-3 text-muted">Nicio înscriere încă.</p>
            </section>
        </div>
    </main>
</template>

<style scoped>
@media (min-width: 64rem) {
    .wall-grid {
        /* Reserve space for the heading, counts and consent note on the projector. */
        --tile-height: clamp(8rem, calc((100vh - 29rem) / 2), 16.25rem);
        grid-template-columns: repeat(
            6,
            minmax(0, calc(var(--tile-height) * 9 / 16))
        );
    }
}
</style>
