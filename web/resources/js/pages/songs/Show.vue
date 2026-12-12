<script setup lang="ts">
import { Head, Link, useForm, usePoll } from '@inertiajs/vue3';
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import StudioHeader from '@/components/StudioHeader.vue';
import DeleteSong from '@/components/studio/DeleteSong.vue';
import LotBoard from '@/components/studio/LotBoard.vue';
import {
    clockTime,
    type SongStatus as Status,
    type StudioBatch,
} from '@/components/studio/song';
import SongCover from '@/components/studio/SongCover.vue';
import SongInsights from '@/components/studio/SongInsights.vue';
import type { SongInsightsData } from '@/components/studio/songInsights';
import SongStageBadge from '@/components/studio/SongStageBadge.vue';
import SongStatus from '@/components/studio/SongStatus.vue';

type Section = 'refren' | 'strofa';
type Lyric = {
    id: string;
    start: number;
    end: number;
    text: string;
    section: Section | null;
};
type EditableLyric = Omit<Lyric, 'start' | 'end' | 'section'> & {
    start: string;
    end: string;
    section: Section;
};

const props = defineProps<{
    can_delete_songs: boolean;
    has_kit: boolean;
    song: {
        id: number;
        title: string;
        artist: string;
        status: Status;
        duration: number;
        is_stage: boolean;
        is_demo: boolean;
        prep_step: string | null;
        lyrics_source: string | null;
        import_source: {
            youtube_id: string;
            youtube_title: string | null;
            channel: string | null;
            searched: boolean;
        } | null;
        error: string | null;
    };
    lyrics: Lyric[];
    footages: {
        id: number;
        label: string;
        origin: string;
        thumbnail_url: string | null;
    }[];
    audio_url: string;
    batch: StudioBatch | null;
    insights: SongInsightsData;
}>();

function editableLyrics(lyrics: Lyric[]): EditableLyric[] {
    return lyrics.map(({ id, start, end, text, section }) => ({
        id,
        start: start.toFixed(2),
        end: end.toFixed(2),
        text,
        section: section ?? 'strofa',
    }));
}

const form = useForm({ lyrics: editableLyrics(props.lyrics) });
const generateForm = useForm<{ batch?: string }>({});
const songUrl = computed(() => `/songs/${props.song.id}`);
const saving = computed(() => form.processing || generateForm.processing);
const chorusCount = computed(
    () => form.lyrics.filter((row) => row.section === 'refren').length,
);
const workInProgress = computed(() =>
    ['nou', 'pregatire', 'analiza'].includes(props.song.status),
);
const showLot = computed(
    () =>
        !!props.batch ||
        props.song.status === 'analiza' ||
        props.song.status === 'gata',
);
const kitIssuedHere = ref(false);
const workflow = ['Pregătire', 'Versuri', 'Lot', 'Kit'];
const currentStep = computed(() => {
    if (props.song.status === 'analiza') return 2;
    if (props.has_kit || kitIssuedHere.value) return 3;
    if (showLot.value) return 2;
    if (props.song.status === 'versuri') return 1;
    return 0;
});
const shouldPoll = computed(
    () => workInProgress.value || !!props.batch?.pending,
);
const poll = usePoll(
    2000,
    { only: ['song', 'lyrics', 'batch', 'footages', 'has_kit'] },
    { autoStart: false, keepAlive: true },
);
const preparationSteps = {
    descarcare: 'Descarcă sunetul din link',
    imagini: 'Preia cadre din videoclip',
    import: 'Verifică sunetul și fișierele',
    cautare: 'Caută versurile pe internet',
    transcriere: 'Transcrie versurile din audio',
    refren: 'Pregătește secțiunile pentru verificare',
};
const observedSteps = ref(new Set<string>());
watch(
    () => props.song.prep_step,
    (step) => {
        if (step) observedSteps.value.add(step);
    },
    { immediate: true },
);

function syncPoll() {
    if (shouldPoll.value && !document.hidden) {
        poll.start();
    } else {
        poll.stop();
    }
}

function resetLyrics() {
    form.lyrics = editableLyrics(props.lyrics);
    form.defaults();
}

onMounted(() => {
    document.addEventListener('visibilitychange', syncPoll);
    syncPoll();
});
onUnmounted(() => document.removeEventListener('visibilitychange', syncPoll));
watch(shouldPoll, syncPoll);
watch(
    () => props.song.status,
    (status) => {
        if (status === 'versuri') {
            resetLyrics();
        } else {
            clearRowPlayback();
        }
    },
);

function generate() {
    generateForm.post(`${songUrl.value}/generate`, { preserveScroll: true });
}

function saveLyrics(thenGenerate = false) {
    if (saving.value) {
        return;
    }
    if (thenGenerate && !form.isDirty) {
        generate();
        return;
    }

    form.transform(({ lyrics }) => ({
        lyrics: lyrics.map((row) => ({
            ...row,
            start: row.start.trim().replace(',', '.'),
            end: row.end.trim().replace(',', '.'),
        })),
    })).post(`${songUrl.value}/lyrics`, {
        preserveScroll: true,
        onSuccess: () => {
            resetLyrics();
            if (thenGenerate) {
                generate();
            }
        },
    });
}

function normalizeTime(row: EditableLyric, field: 'start' | 'end') {
    const value = row[field].trim().replace(',', '.');
    const seconds = Number(value);
    if (value !== '' && Number.isFinite(seconds)) {
        row[field] = seconds.toFixed(2);
    }
}

function rowError(index: number) {
    const prefix = `lyrics.${index}`;
    return Object.entries(form.errors).find(
        ([key]) => key === prefix || key.startsWith(`${prefix}.`),
    )?.[1];
}

const audio = ref<HTMLAudioElement>();
const rowPlayback = shallowRef<{ id: string; end: number }>();
const playbackError = ref('');
let playbackFrame = 0;

function clearRowPlayback() {
    cancelAnimationFrame(playbackFrame);
    rowPlayback.value = undefined;
}

function checkPlaybackEnd() {
    const player = audio.value;
    const playback = rowPlayback.value;
    if (player && playback && player.currentTime >= playback.end) {
        clearRowPlayback();
        player.pause();
        player.currentTime = playback.end;
    }
}

function followPlayback() {
    checkPlaybackEnd();
    if (audio.value && rowPlayback.value) {
        playbackFrame = requestAnimationFrame(followPlayback);
    }
}

async function playRow(row: EditableLyric) {
    const player = audio.value;
    if (!player) {
        return;
    }
    if (rowPlayback.value?.id === row.id) {
        player.pause();
        clearRowPlayback();
        return;
    }

    playbackError.value = '';
    const start = Number(row.start.replace(',', '.'));
    const end = Number(row.end.replace(',', '.'));
    if (
        row.start.trim() === '' ||
        !Number.isFinite(end) ||
        start < 0 ||
        !(start < end)
    ) {
        playbackError.value =
            'Verifică timpul de început și de sfârșit al rândului.';
        return;
    }

    clearRowPlayback();
    const playback = { id: row.id, end };
    rowPlayback.value = playback;
    try {
        player.currentTime = start;
        await player.play();
        if (rowPlayback.value === playback) {
            followPlayback();
        }
    } catch {
        if (rowPlayback.value === playback) {
            clearRowPlayback();
            playbackError.value =
                'Nu am putut reda rândul. Verifică dacă fișierul audio se poate asculta.';
        }
    }
}

function deleteRow(index: number, row: EditableLyric) {
    if (rowPlayback.value?.id === row.id) {
        audio.value?.pause();
        clearRowPlayback();
    }
    form.lyrics.splice(index, 1);
    form.clearErrors();
}

onUnmounted(clearRowPlayback);

const fieldClass =
    'min-h-11 w-full min-w-0 rounded-lg border border-white/15 bg-night/70 px-2.5 text-base text-ink sm:text-sm';
const tonedButton =
    'min-h-11 rounded-xl border border-white/15 bg-night/40 px-3 py-2 text-sm font-bold text-ink transition-colors hover:border-artist/45 hover:bg-raised hover:text-artist disabled:opacity-50';
const lyricGrid =
    'lg:grid-cols-[2.75rem_minmax(0,1fr)_4.75rem_4.75rem_8.25rem_2.75rem]';
const cover = computed(() => props.footages[0]?.thumbnail_url ?? null);
</script>

<template>
    <Head :title="song.title" />
    <StudioHeader :song-title="song.title">
        <DeleteSong
            v-if="can_delete_songs"
            :song-id="song.id"
            :title="song.title"
        />
    </StudioHeader>

    <main class="studio-ambient studio-shell pt-5 pb-16 sm:pt-8">
        <div
            class="studio-song-hero relative isolate flex min-w-0 items-center gap-3 overflow-hidden rounded-3xl border border-white/15 p-4 sm:min-h-60 sm:gap-7 sm:p-8"
        >
            <img
                v-if="cover"
                :src="cover"
                alt=""
                class="absolute inset-0 -z-20 size-full scale-110 object-cover object-[center_45%] opacity-65 blur-2xl"
            />
            <div
                class="studio-hero-wash absolute inset-0 -z-10"
                aria-hidden="true"
            ></div>
            <SongCover
                :title="song.title"
                :url="cover"
                class="w-18 text-3xl sm:w-32 sm:text-5xl"
            />
            <div class="min-w-0">
                <h1
                    class="text-[clamp(1.9rem,5.6vw,4.75rem)] leading-[1.02] font-extrabold tracking-tight wrap-break-word"
                >
                    {{ song.title }}
                </h1>
                <p
                    class="mt-1.5 text-base wrap-break-word text-muted sm:text-xl"
                >
                    {{ song.artist }}
                </p>
                <div class="mt-3 flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <SongStatus :status="song.status" :batch="batch" />
                    <SongStageBadge v-if="song.is_stage" />
                    <span
                        v-if="song.is_demo"
                        class="rounded-full border border-line px-2.5 py-0.5 text-[13px] leading-5 font-semibold text-muted"
                        >Piesă demo</span
                    >
                    <span
                        v-if="song.duration > 0"
                        class="rounded-full border border-white/15 bg-night/55 px-2.5 py-0.5 font-mono text-[13px] leading-5 text-ink tabular-nums"
                        >{{ clockTime(song.duration) }}</span
                    >
                </div>
                <p
                    v-if="song.import_source"
                    class="mt-2 max-w-3xl text-[13px] wrap-break-word text-muted"
                >
                    Sunet luat de pe YouTube:
                    <a
                        :href="`https://www.youtube.com/watch?v=${song.import_source.youtube_id}`"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="inline-block min-h-11 content-center rounded font-semibold text-artist underline underline-offset-4"
                        >{{
                            song.import_source.youtube_title ??
                            song.import_source.youtube_id
                        }}</a
                    >
                    <template v-if="song.import_source.channel">
                        · {{ song.import_source.channel }}
                    </template>
                    <template v-if="song.import_source.searched">
                        · găsit prin căutare. Verifică dacă e versiunea corectă.
                    </template>
                </p>
            </div>
        </div>

        <ol
            class="mt-4 grid grid-cols-4 studio-panel px-2 py-4 sm:mt-5 sm:px-7 sm:py-5"
            aria-label="Etapele piesei"
        >
            <li
                v-for="(step, index) in workflow"
                :key="step"
                :aria-current="index === currentStep ? 'step' : undefined"
                class="relative flex min-w-0 flex-col items-center gap-2 text-xs font-bold sm:text-sm"
                :class="index <= currentStep ? 'text-ink' : 'text-muted'"
            >
                <span
                    v-if="index < workflow.length - 1"
                    class="absolute top-[15px] left-1/2 h-0.5 w-full sm:top-[17px]"
                    :class="
                        index < currentStep ? 'bg-artist/70' : 'bg-white/15'
                    "
                    aria-hidden="true"
                ></span>
                <span
                    aria-hidden="true"
                    class="relative z-10 grid size-8 shrink-0 place-items-center rounded-full border text-xs leading-none sm:size-9"
                    :class="
                        index === currentStep
                            ? 'studio-current-step border-2 border-artist bg-night text-artist'
                            : index < currentStep
                              ? 'border-artist bg-artist text-on-artist'
                              : 'border-white/15 bg-night'
                    "
                >
                    {{ index < currentStep ? '✓' : index + 1 }}
                </span>
                {{ step }}
                <span v-if="index < currentStep" class="sr-only"
                    >finalizat</span
                >
            </li>
        </ol>

        <section
            v-if="workInProgress && song.status !== 'analiza'"
            class="mt-6 max-w-2xl studio-panel p-4 sm:p-6"
            aria-labelledby="preparation-heading"
        >
            <div class="flex items-center justify-between gap-2">
                <h2
                    id="preparation-heading"
                    class="text-2xl font-extrabold tracking-tight"
                >
                    Pregătirea piesei
                </h2>
                <span
                    v-if="!song.prep_step"
                    class="shrink-0 rounded-full bg-raised px-2.5 py-0.5 text-[13px] text-muted"
                    >În coadă</span
                >
            </div>
            <p class="sr-only" aria-live="polite">
                {{
                    song.prep_step
                        ? preparationSteps[
                              song.prep_step as keyof typeof preparationSteps
                          ]
                        : 'Piesa este în coadă. Pregătirea pornește automat.'
                }}
            </p>
            <ol class="mt-3 divide-y divide-line border-t border-line">
                <li
                    v-for="(label, step) in preparationSteps"
                    :key="step"
                    class="flex min-h-9 items-center gap-2 text-sm"
                    :class="
                        song.prep_step === step
                            ? 'font-semibold text-artist'
                            : 'text-muted'
                    "
                    :aria-current="song.prep_step === step ? 'step' : undefined"
                >
                    <span
                        class="grid w-4 shrink-0 place-items-center"
                        aria-hidden="true"
                    >
                        <span
                            v-if="song.prep_step === step"
                            class="size-2 rounded-full bg-artist motion-safe:animate-pulse"
                        />
                        <span v-else>{{
                            observedSteps.has(step) ? '✓' : '·'
                        }}</span>
                    </span>
                    <span>{{ label }}</span>
                    <span
                        v-if="
                            observedSteps.has(step) && song.prep_step !== step
                        "
                        class="sr-only"
                        >finalizat</span
                    >
                </li>
            </ol>
        </section>

        <section
            v-else-if="song.status === 'eroare'"
            class="mt-6 max-w-2xl rounded-2xl border border-red-300/25 bg-surface p-4 sm:p-6"
        >
            <h2 class="text-2xl font-extrabold tracking-tight">
                Piesa are nevoie de atenție
            </h2>
            <p
                class="mt-1 max-w-prose text-[15px] wrap-break-word text-red-200"
                role="alert"
            >
                {{ song.error }}
            </p>
            <Link
                href="/studio"
                :class="tonedButton"
                class="mt-3 inline-flex items-center"
                >Înapoi la studio</Link
            >
        </section>

        <section
            v-else-if="song.status === 'versuri'"
            class="mt-6 sm:mt-8"
            aria-labelledby="lyrics-heading"
        >
            <h2
                id="lyrics-heading"
                class="text-2xl font-extrabold tracking-tight sm:text-3xl"
            >
                Verifică versurile
            </h2>
            <p class="mt-1 max-w-prose text-[15px] leading-relaxed text-muted">
                <template v-if="song.lyrics_source === 'transcriere'"
                    >Versurile au fost transcrise din piesă.
                </template>
                <template v-else-if="song.lyrics_source === 'lrc'"
                    >Versuri importate din LRC.
                </template>
                <template v-else-if="song.lyrics_source === 'internet'">
                    Versuri găsite pe internet (LRCLIB). Când transcrierea este
                    disponibilă, Seed verifică versurile pe audio și înlocuiește
                    pasajele care diferă.
                </template>
                Verifică textul și timpii.
            </p>

            <div
                class="sticky top-16 z-20 mt-3 bg-night/85 py-2 backdrop-blur-xl"
            >
                <div
                    class="flex min-w-0 flex-wrap items-center justify-between gap-2 studio-panel p-2.5 sm:px-3"
                >
                    <audio
                        ref="audio"
                        :src="audio_url"
                        aria-label="Piesa audio"
                        class="h-11 w-full min-w-0 sm:max-w-sm"
                        controls
                        preload="metadata"
                        @pause="clearRowPlayback"
                        @ended="clearRowPlayback"
                        @timeupdate="checkPlaybackEnd"
                    ></audio>
                    <div
                        class="flex flex-wrap gap-1.5 text-[13px] font-semibold"
                        aria-live="polite"
                    >
                        <span
                            class="rounded-full bg-raised px-2.5 py-0.5 text-muted"
                            >{{ form.lyrics.length }}
                            {{
                                form.lyrics.length === 1 ? 'rând' : 'rânduri'
                            }}</span
                        >
                        <span
                            class="rounded-full bg-artist/10 px-2.5 py-0.5 text-artist"
                            >{{ chorusCount }} în refren</span
                        >
                        <span
                            v-if="form.isDirty"
                            class="rounded-full bg-raised px-2.5 py-0.5 text-muted"
                            >Corecturi nesalvate</span
                        >
                    </div>
                </div>
                <p
                    v-if="playbackError"
                    class="mt-1 text-sm text-red-200"
                    role="alert"
                >
                    {{ playbackError }}
                </p>
            </div>

            <form class="mt-1" @submit.prevent="saveLyrics()">
                <fieldset :disabled="saving" class="min-w-0">
                    <div
                        class="hidden items-center gap-2 px-2 pb-1 text-[13px] font-semibold text-muted lg:grid"
                        :class="lyricGrid"
                        aria-hidden="true"
                    >
                        <span></span><span>Vers</span><span>Început (s)</span
                        ><span>Sfârșit (s)</span><span>Secțiune</span>
                    </div>
                    <ol
                        class="grid gap-2 [&_:is(button,input)]:scroll-mt-52 [&_:is(button,input)]:scroll-mb-28"
                    >
                        <li
                            v-for="(row, index) in form.lyrics"
                            :key="row.id"
                            class="grid min-w-0 grid-cols-[2.75rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem] items-end gap-2 rounded-xl border p-2 transition-colors hover:border-artist/30 lg:items-center lg:py-1.5"
                            :class="[
                                lyricGrid,
                                rowPlayback?.id === row.id
                                    ? 'border-artist/50 bg-artist/5'
                                    : 'border-line bg-surface',
                            ]"
                        >
                            <button
                                type="button"
                                class="grid size-11 place-items-center rounded-lg border border-line bg-raised text-artist hover:bg-night"
                                :aria-label="
                                    rowPlayback?.id === row.id
                                        ? `Oprește rândul ${index + 1}`
                                        : `Ascultă rândul ${index + 1}`
                                "
                                @click="playRow(row)"
                            >
                                <span aria-hidden="true">{{
                                    rowPlayback?.id === row.id ? 'Ⅱ' : '▶'
                                }}</span>
                            </button>
                            <input
                                v-model="row.text"
                                type="text"
                                class="col-span-3 lg:col-span-1"
                                :class="fieldClass"
                                :aria-label="`Textul rândului ${index + 1}`"
                                required
                            />
                            <label
                                class="col-start-2 min-w-0 text-[13px] text-muted lg:col-start-auto"
                            >
                                <span class="lg:sr-only">Început (s)</span>
                                <input
                                    v-model="row.start"
                                    type="text"
                                    inputmode="decimal"
                                    class="mt-1 tabular-nums lg:mt-0"
                                    :class="fieldClass"
                                    :aria-label="`Începutul rândului ${index + 1} în secunde`"
                                    required
                                    @blur="normalizeTime(row, 'start')"
                                />
                            </label>
                            <label class="min-w-0 text-[13px] text-muted">
                                <span class="lg:sr-only">Sfârșit (s)</span>
                                <input
                                    v-model="row.end"
                                    type="text"
                                    inputmode="decimal"
                                    class="mt-1 tabular-nums lg:mt-0"
                                    :class="fieldClass"
                                    :aria-label="`Sfârșitul rândului ${index + 1} în secunde`"
                                    required
                                    @blur="normalizeTime(row, 'end')"
                                />
                            </label>
                            <div
                                role="group"
                                :aria-label="`Secțiunea rândului ${index + 1}`"
                                class="col-span-3 col-start-2 row-start-3 inline-flex w-fit rounded-lg border border-line bg-night/60 lg:col-span-1 lg:col-start-auto lg:row-start-auto"
                            >
                                <button
                                    v-for="section in [
                                        'strofa',
                                        'refren',
                                    ] as const"
                                    :key="section"
                                    type="button"
                                    :aria-pressed="row.section === section"
                                    class="min-h-11 rounded-lg px-2.5 text-[13px] font-semibold"
                                    :class="
                                        row.section === section
                                            ? 'bg-artist/10 text-artist'
                                            : 'text-muted hover:text-ink'
                                    "
                                    @click="row.section = section"
                                >
                                    {{
                                        section === 'refren'
                                            ? 'Refren'
                                            : 'Strofă'
                                    }}
                                </button>
                            </div>
                            <button
                                type="button"
                                class="col-start-4 row-start-2 grid size-11 place-items-center rounded-lg text-muted hover:bg-raised hover:text-red-200 disabled:opacity-40 lg:col-start-auto lg:row-start-auto"
                                :aria-label="`Șterge rândul ${index + 1}`"
                                :disabled="form.lyrics.length < 2"
                                @click="deleteRow(index, row)"
                            >
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="1.6"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                    aria-hidden="true"
                                    class="size-5"
                                >
                                    <path
                                        d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"
                                    />
                                </svg>
                            </button>
                            <p
                                v-if="rowError(index)"
                                class="col-span-full text-sm wrap-break-word text-red-200"
                                role="alert"
                            >
                                {{ rowError(index) }}
                            </p>
                        </li>
                    </ol>
                </fieldset>

                <div
                    class="sticky bottom-0 z-20 bg-night/85 py-2 backdrop-blur-xl"
                >
                    <div class="studio-panel p-2.5 sm:px-3">
                        <p
                            v-if="
                                form.errors.lyrics || generateForm.errors.batch
                            "
                            class="mb-2 text-sm text-red-200"
                            role="alert"
                        >
                            {{
                                form.errors.lyrics || generateForm.errors.batch
                            }}
                        </p>
                        <div
                            class="flex flex-wrap items-center justify-end gap-2"
                        >
                            <button
                                type="submit"
                                :class="tonedButton"
                                :disabled="saving || !form.isDirty"
                            >
                                {{
                                    form.processing
                                        ? 'Se salvează…'
                                        : 'Salvează corecturile'
                                }}
                            </button>
                            <button
                                type="submit"
                                class="studio-primary"
                                :disabled="saving"
                                @click.prevent="saveLyrics(true)"
                            >
                                Versurile sunt bune · generează lotul
                            </button>
                        </div>
                    </div>
                </div>
            </form>

            <section
                v-if="footages.length"
                class="mt-8"
                aria-labelledby="footage-heading"
            >
                <h2
                    id="footage-heading"
                    class="text-2xl font-extrabold tracking-tight"
                >
                    Imagini și filmări
                </h2>
                <ul
                    class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6"
                >
                    <li
                        v-for="footage in footages"
                        :key="footage.id"
                        class="min-w-0 overflow-hidden studio-panel transition-colors hover:border-ai/45"
                    >
                        <img
                            v-if="footage.thumbnail_url"
                            :src="footage.thumbnail_url"
                            class="aspect-video w-full object-cover"
                            loading="lazy"
                            alt=""
                        />
                        <div
                            v-else
                            class="grid aspect-video place-items-center bg-raised text-[13px] font-semibold text-muted"
                        >
                            Filmare
                        </div>
                        <p class="p-3 text-[13px] wrap-break-word">
                            {{ footage.label }}
                        </p>
                        <p
                            v-if="footage.origin === 'ai_image'"
                            class="px-3 pb-3 text-[13px] text-ai"
                        >
                            Imagine generată cu AI
                        </p>
                    </li>
                </ul>
            </section>
        </section>

        <SongInsights
            v-if="
                lyrics.length &&
                ['versuri', 'analiza', 'gata'].includes(song.status)
            "
            :insights="insights"
            part="map"
            class="mt-6 sm:mt-8"
        />

        <LotBoard
            v-if="showLot"
            :key="song.id"
            class="mt-6 sm:mt-8"
            :song-id="song.id"
            :generating="song.status === 'analiza'"
            :toned-button="tonedButton"
            @kit-issued="kitIssuedHere = true"
        >
            <div>
                <button
                    v-if="song.status === 'gata'"
                    type="button"
                    :class="tonedButton"
                    :disabled="saving"
                    @click="generate"
                >
                    Generează alt lot
                </button>
                <p
                    v-if="generateForm.errors.batch"
                    class="mt-2 text-sm text-red-200"
                    role="alert"
                >
                    {{ generateForm.errors.batch }}
                </p>
            </div>
        </LotBoard>

        <SongInsights
            v-if="
                lyrics.length &&
                ['versuri', 'analiza', 'gata'].includes(song.status)
            "
            :insights="insights"
            part="numbers"
            class="mt-8 sm:mt-10"
        />
    </main>
</template>

<style scoped>
.studio-song-hero {
    background: linear-gradient(120deg, #21143b, #382653 68%, #412344);
    box-shadow: 0 16px 40px rgb(7 3 19 / 0.3);
}

.studio-hero-wash {
    background:
        linear-gradient(90deg, #130b26ed 0%, #130b26cc 48%, #130b2673 100%),
        linear-gradient(0deg, #130b2699, transparent 75%);
}

.studio-current-step {
    animation: studio-step-pulse 2200ms ease-out infinite;
}

@keyframes studio-step-pulse {
    0%,
    100% {
        box-shadow: 0 0 0 4px rgb(200 247 58 / 0.12);
    }
    50% {
        box-shadow: 0 0 0 7px rgb(200 247 58 / 0.19);
    }
}
</style>
