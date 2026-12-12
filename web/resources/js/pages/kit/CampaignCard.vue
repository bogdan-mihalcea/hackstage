<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import {
    KitApiError,
    type Campaign,
    type CampaignEntry,
    type ClipStatus,
    type EntrySubmission,
    type TikTokVideo,
    type kitApi,
} from './api';

const props = defineProps<{
    campaign: Campaign;
    clipId: number;
    status: ClipStatus;
    tiktokReturn?: 'conectat' | 'esec';
    api: ReturnType<typeof kitApi>;
}>();

const account = props.status.tiktok;
const entry = shallowRef(props.status.entry);
const videos = shallowRef<TikTokVideo[] | null>(null);
const selectedId = ref<string | null>(null);
const postUrl = ref('');
const loadingVideos = ref(false);
const videoError = ref('');
const actionError = ref('');
const copyNotice = ref('');
const busy = ref(false);
let statusTimer: number | undefined;
let refreshing = false;
let mounted = false;

const entryStatuses: Record<CampaignEntry['status'], string> = {
    trimisa: 'Trimisă, în verificare',
    verificata: 'Verificată',
    respinsa: 'Respinsă',
    castigatoare: 'Câștigătoare',
};
const metricsLabels = {
    views: 'Vizualizări',
    likes: 'Aprecieri',
    comments: 'Comentarii',
    shares: 'Distribuiri',
} as const;
const dateFormat = new Intl.DateTimeFormat('ro-RO', { dateStyle: 'medium' });
const timeFormat = new Intl.DateTimeFormat('ro-RO', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
});

function countText(count: number | null) {
    return count?.toLocaleString('ro-RO') ?? 'nemăsurate';
}

function hideThumbnail(event: Event) {
    (event.currentTarget as HTMLImageElement).style.display = 'none';
}

async function copyHashtag() {
    if (!props.campaign.hashtag) return;
    try {
        await navigator.clipboard.writeText(props.campaign.hashtag);
        copyNotice.value = 'Hashtag copiat.';
    } catch {
        copyNotice.value = 'Poți selecta și copia hashtagul de mai sus.';
    }
}

async function connect() {
    if (busy.value) return;
    busy.value = true;
    actionError.value = '';
    try {
        const { url } = await props.api.connectTikTok(props.clipId);
        if (mounted) window.location.assign(url);
    } catch (error) {
        actionError.value =
            error instanceof KitApiError
                ? error.message
                : 'Conectarea nu a reușit. Încearcă din nou.';
    } finally {
        busy.value = false;
    }
}

async function loadVideos() {
    if (loadingVideos.value) return;
    loadingVideos.value = true;
    videoError.value = '';
    try {
        const result = await props.api.tiktokVideos(props.clipId);
        videos.value = result.videos.sort(
            (left, right) =>
                (right.created_at ? Date.parse(right.created_at) : 0) -
                (left.created_at ? Date.parse(left.created_at) : 0),
        );
        if (!videos.value.some((video) => video.id === selectedId.value)) {
            selectedId.value =
                videos.value.find((video) => video.suggested)?.id ?? null;
        }
    } catch (error) {
        videoError.value =
            error instanceof KitApiError
                ? error.message
                : 'Nu am putut încărca postările.';
    } finally {
        loadingVideos.value = false;
    }
}

async function enter(submission: EntrySubmission) {
    if (busy.value) return;
    busy.value = true;
    actionError.value = '';
    try {
        entry.value = await props.api.enterCampaign(props.clipId, submission);
        if (mounted) scheduleStatusRefresh();
    } catch (error) {
        actionError.value =
            error instanceof KitApiError
                ? error.message
                : 'Nu am putut trimite înscrierea. Încearcă din nou.';
    } finally {
        busy.value = false;
    }
}

async function refreshEntry() {
    if (!entry.value || document.hidden || refreshing) return;
    refreshing = true;
    try {
        const status = await props.api.status(props.clipId);
        if (status.entry) entry.value = status.entry;
    } catch {
        // Keep the last reading and retry on the next refresh.
    } finally {
        refreshing = false;
    }
}

function scheduleStatusRefresh() {
    window.clearInterval(statusTimer);
    if (entry.value && !document.hidden) {
        statusTimer = window.setInterval(() => void refreshEntry(), 30000);
    }
}

function visibilityChanged() {
    scheduleStatusRefresh();
    void refreshEntry();
}

onMounted(() => {
    mounted = true;
    document.addEventListener('visibilitychange', visibilityChanged);
    scheduleStatusRefresh();
    if (props.campaign.entry_open && account && !entry.value) {
        void loadVideos();
    }
});

onBeforeUnmount(() => {
    mounted = false;
    window.clearInterval(statusTimer);
    document.removeEventListener('visibilitychange', visibilityChanged);
});
</script>

<template>
    <section
        class="mt-5 grid gap-3 rounded-2xl border border-fan/35 bg-fan/10 p-4"
    >
        <h3 class="text-xl font-extrabold">Concurs</h3>
        <p v-if="!entry && !campaign.entry_open" class="text-sm text-muted">
            Înscrierile s-au închis.
        </p>
        <template v-else>
            <p
                v-if="
                    tiktokReturn === 'esec' ||
                    (tiktokReturn === 'conectat' && !account)
                "
                role="alert"
                class="text-sm font-semibold text-fan"
            >
                Conectarea nu a reușit. Încearcă din nou.
            </p>
            <template v-if="entry">
                <p
                    v-if="tiktokReturn === 'conectat' && account"
                    role="status"
                    class="text-sm font-bold text-fan"
                >
                    Cont conectat: {{ account.display_name }}
                </p>
                <div>
                    <p class="text-sm text-muted">Codul tău de concurs</p>
                    <p
                        class="font-display text-4xl font-extrabold tracking-wider text-fan"
                    >
                        {{ entry.code }}
                    </p>
                    <p class="mt-1 text-sm font-bold">
                        {{ entryStatuses[entry.status] }}
                    </p>
                </div>
                <div class="flex items-center gap-3">
                    <img
                        v-if="entry.post.thumbnail_url"
                        :key="entry.post.thumbnail_url"
                        :src="entry.post.thumbnail_url"
                        alt=""
                        referrerpolicy="no-referrer"
                        class="h-16 w-12 shrink-0 rounded-lg object-cover"
                        @error="hideThumbnail"
                    />
                    <div class="min-w-0 text-sm wrap-break-word">
                        <p v-if="entry.post.author" class="font-bold">
                            {{ entry.post.author }}
                        </p>
                        <p v-if="entry.post.title" class="text-muted">
                            {{ entry.post.title }}
                        </p>
                    </div>
                </div>
                <template v-if="entry.metrics">
                    <dl class="grid grid-cols-2 gap-3 text-sm">
                        <div
                            v-for="(label, name) in metricsLabels"
                            :key="name"
                            class="rounded-xl bg-surface p-2.5"
                        >
                            <dt class="text-muted">{{ label }}</dt>
                            <dd class="font-bold tabular-nums">
                                {{ countText(entry.metrics[name]) }}
                            </dd>
                        </div>
                    </dl>
                    <p class="text-xs text-muted">
                        măsurat la
                        {{
                            timeFormat.format(
                                new Date(entry.metrics.measured_at),
                            )
                        }}
                    </p>
                </template>
                <p v-else class="text-sm text-muted">Vizualizări: nemăsurate</p>
            </template>
            <template v-else>
                <p class="font-semibold">{{ campaign.reward }}</p>
                <div v-if="campaign.hashtag">
                    <div class="flex flex-wrap items-center gap-x-3">
                        <span class="font-bold break-all text-fan">{{
                            campaign.hashtag
                        }}</span>
                        <button
                            type="button"
                            class="min-h-11 font-bold underline underline-offset-4"
                            @click="copyHashtag"
                        >
                            Copiază
                        </button>
                    </div>
                    <p
                        v-if="copyNotice"
                        role="status"
                        class="text-xs text-muted"
                    >
                        {{ copyNotice }}
                    </p>
                </div>
                <ol
                    class="list-decimal space-y-1 pl-5 text-sm leading-relaxed text-muted"
                >
                    <li>
                        Salvează clipul și postează-l pe TikTok{{
                            campaign.hashtag ? ` cu ${campaign.hashtag}` : ''
                        }}.
                    </li>
                    <li>Conectează-ți contul TikTok.</li>
                    <li>Alege postarea.</li>
                </ol>
                <template v-if="!account">
                    <p class="text-xs leading-relaxed text-muted">
                        Seed citește doar numele contului și cifrele postării
                        înscrise (vizualizări, like-uri, comentarii,
                        distribuiri).
                    </p>
                    <button
                        type="button"
                        class="min-h-12 rounded-full bg-fan px-3 font-bold text-night disabled:opacity-60"
                        :disabled="busy"
                        @click="connect"
                    >
                        {{ busy ? 'Deschid TikTok…' : 'Conectează TikTok' }}
                    </button>
                </template>
                <template v-else>
                    <p role="status" class="text-sm font-bold text-fan">
                        Cont conectat: {{ account.display_name }}
                    </p>
                    <p
                        v-if="loadingVideos"
                        role="status"
                        class="text-sm text-muted"
                    >
                        Încarc postările…
                    </p>
                    <div v-else-if="videoError">
                        <p role="alert" class="text-sm">{{ videoError }}</p>
                        <button
                            type="button"
                            class="min-h-11 text-sm font-bold underline underline-offset-4 disabled:opacity-60"
                            :disabled="busy"
                            @click="loadVideos"
                        >
                            Încearcă din nou
                        </button>
                    </div>
                    <template v-else-if="videos">
                        <p
                            v-if="videos.length === 0"
                            class="text-sm text-muted"
                        >
                            Nu văd nicio postare publică pe contul ăsta.
                            Postează clipul, apoi reîncarcă lista.
                        </p>
                        <fieldset
                            v-else
                            aria-label="Postările tale de pe TikTok"
                            class="grid max-h-80 min-w-0 gap-2 overflow-y-auto"
                            :disabled="busy"
                        >
                            <label
                                v-for="video in videos"
                                :key="video.id"
                                class="flex cursor-pointer items-center gap-2 rounded-xl border bg-surface p-2 text-sm focus-within:border-fan"
                                :class="
                                    selectedId === video.id
                                        ? 'border-fan'
                                        : 'border-line'
                                "
                            >
                                <input
                                    v-model="selectedId"
                                    type="radio"
                                    name="tiktok-video"
                                    :value="video.id"
                                    class="size-4 shrink-0 accent-fan"
                                />
                                <img
                                    v-if="video.cover_image_url"
                                    :key="video.cover_image_url"
                                    :src="video.cover_image_url"
                                    alt=""
                                    referrerpolicy="no-referrer"
                                    class="h-14 w-10 shrink-0 rounded-md object-cover"
                                    @error="hideThumbnail"
                                />
                                <span class="grid min-w-0 gap-0.5">
                                    <span
                                        class="line-clamp-2 font-semibold wrap-break-word"
                                        >{{
                                            video.title.trim() ||
                                            'Fără descriere'
                                        }}</span
                                    >
                                    <span
                                        v-if="video.created_at"
                                        class="text-xs text-muted"
                                        >{{
                                            dateFormat.format(
                                                new Date(video.created_at),
                                            )
                                        }}</span
                                    >
                                    <span class="text-xs text-muted">
                                        Vizualizări:
                                        {{ countText(video.views) }} ·
                                        Aprecieri: {{ countText(video.likes) }}
                                    </span>
                                    <span
                                        v-if="video.suggested"
                                        class="text-xs font-bold text-fan"
                                        >Pare clipul tău</span
                                    >
                                </span>
                            </label>
                        </fieldset>
                        <button
                            type="button"
                            class="min-h-11 justify-self-start text-sm font-bold underline underline-offset-4 disabled:opacity-60"
                            :disabled="busy"
                            @click="loadVideos"
                        >
                            Reîncarcă lista
                        </button>
                    </template>
                    <button
                        type="button"
                        class="min-h-12 rounded-full bg-fan px-3 font-bold text-night disabled:opacity-60"
                        :disabled="
                            !selectedId || busy || loadingVideos || !!videoError
                        "
                        @click="selectedId && enter({ video_id: selectedId })"
                    >
                        Înscrie postarea
                    </button>
                    <details>
                        <summary class="cursor-pointer py-2 text-sm font-bold">
                            Nu găsești postarea? Lipește linkul
                        </summary>
                        <form
                            class="mt-2 grid gap-2"
                            @submit.prevent="
                                enter({ post_url: postUrl.trim() })
                            "
                        >
                            <label class="grid gap-1 text-sm font-semibold">
                                Linkul postării
                                <input
                                    v-model="postUrl"
                                    type="url"
                                    required
                                    autocomplete="off"
                                    placeholder="https://www.tiktok.com/…"
                                    class="min-h-11 min-w-0 rounded-xl border border-line bg-surface px-3 text-base"
                                />
                            </label>
                            <button
                                type="submit"
                                class="min-h-11 rounded-full border border-line bg-raised px-3 text-sm font-bold disabled:opacity-60"
                                :disabled="busy || !postUrl.trim()"
                            >
                                Înscrie din link
                            </button>
                        </form>
                    </details>
                </template>
                <p
                    v-if="actionError"
                    role="alert"
                    class="text-sm font-semibold text-fan"
                >
                    {{ actionError }}
                </p>
            </template>
        </template>
    </section>
</template>
