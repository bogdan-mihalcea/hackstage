<script setup lang="ts">
import { Head, Link, useForm, usePoll } from '@inertiajs/vue3';
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import StudioHeader from '@/components/StudioHeader.vue';
import DeleteSong from '@/components/studio/DeleteSong.vue';
import LotBoard from '@/components/studio/LotBoard.vue';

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
    song: {
        id: number;
        title: string;
        artist: string;
        status: 'nou' | 'pregatire' | 'versuri' | 'analiza' | 'gata' | 'eroare';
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
    batch: {
        number: number;
        rendered: number;
        total: number;
        pending: number;
    } | null;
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
const poll = usePoll(
    2000,
    { only: ['song', 'lyrics', 'batch', 'footages'] },
    { autoStart: false, keepAlive: true },
);
const progress = computed(() => {
    if (props.song.status === 'nou' && props.song.prep_step === 'descarcare') {
        return {
            title: 'Piesa se pregătește',
            detail: 'Descarc sunetul piesei din link.',
        };
    }

    if (props.song.prep_step === 'imagini') {
        return {
            title: 'Piesa se pregătește',
            detail: 'Iau cadre din videoclipul piesei.',
        };
    }

    if (props.song.prep_step === 'transcriere') {
        return {
            title: 'Piesa se pregătește',
            detail: 'Transcriu piesa… poate dura până la un minut.',
        };
    }

    if (props.song.prep_step === 'cautare') {
        return {
            title: 'Piesa se pregătește',
            detail: 'Caut versurile piesei pe internet.',
        };
    }

    return props.song.status === 'nou'
        ? {
              title: 'Piesa este în coadă',
              detail: 'Pregătirea pornește automat.',
          }
        : {
              title: 'Piesa se pregătește',
              detail:
                  props.song.prep_step === 'refren'
                      ? 'Se citesc secțiunile din fișierul LRC.'
                      : 'Se verifică fișierul audio și se importă versurile din LRC.',
          };
});

function syncPoll() {
    if (workInProgress.value && !document.hidden) {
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
watch(workInProgress, syncPoll);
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
    'min-h-11 w-full min-w-0 rounded-lg border border-line bg-night/60 px-3 text-sm text-ink';
const tonedButton =
    'min-h-11 rounded-full border border-line bg-raised px-5 py-2 text-sm font-bold text-ink hover:bg-surface disabled:opacity-50';
</script>

<template>
    <Head :title="song.title" />
    <div class="min-h-screen bg-night text-ink">
        <div class="border-b border-line">
            <StudioHeader back-to-studio />
        </div>
        <main class="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
            <div class="mb-6">
                <p class="font-display text-xl font-bold break-words">
                    {{ song.title }}
                </p>
                <p class="mt-1 text-sm break-words text-muted">
                    {{ song.artist }}
                </p>
                <p
                    v-if="song.import_source"
                    class="mt-1 text-sm break-words text-muted"
                >
                    Sunet luat de pe YouTube:
                    <a
                        :href="`https://www.youtube.com/watch?v=${song.import_source.youtube_id}`"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="font-semibold text-artist underline"
                        >{{
                            song.import_source.youtube_title ??
                            song.import_source.youtube_id
                        }}</a
                    >
                    <template v-if="song.import_source.channel">
                        · {{ song.import_source.channel }}
                    </template>
                    <template v-if="song.import_source.searched">
                        · găsit prin căutare — verifică dacă e versiunea corectă
                    </template>
                </p>
                <DeleteSong
                    v-if="can_delete_songs"
                    :song-id="song.id"
                    :title="song.title"
                />
            </div>

            <section
                v-if="workInProgress && song.status !== 'analiza'"
                class="max-w-3xl rounded-3xl border border-line bg-surface p-5 sm:p-8"
                aria-live="polite"
            >
                <div class="flex items-start gap-4">
                    <span
                        class="mt-1 size-5 shrink-0 rounded-full border-2 border-current border-r-transparent text-artist motion-safe:animate-spin"
                        aria-hidden="true"
                    ></span>
                    <div class="min-w-0">
                        <h1
                            class="text-2xl font-extrabold tracking-tight sm:text-3xl"
                        >
                            {{ progress.title }}
                        </h1>
                        <p class="mt-2 text-sm leading-relaxed text-muted">
                            {{ progress.detail }}
                        </p>
                    </div>
                </div>
            </section>

            <section
                v-else-if="song.status === 'eroare'"
                class="max-w-3xl rounded-3xl border border-line bg-surface p-5 sm:p-8"
            >
                <h1 class="text-2xl font-extrabold tracking-tight">
                    Piesa are nevoie de atenție
                </h1>
                <p class="mt-3 break-words text-fan" role="alert">
                    {{ song.error }}
                </p>
                <Link
                    href="/studio"
                    class="mt-5 inline-flex min-h-11 items-center rounded-full border border-line bg-raised px-5 text-sm font-bold hover:bg-surface"
                >
                    Înapoi la studio
                </Link>
            </section>

            <section v-else-if="song.status === 'versuri'">
                <h1 class="text-3xl font-extrabold tracking-tight sm:text-5xl">
                    Verifică versurile
                </h1>
                <p class="mt-3 text-sm leading-relaxed text-muted sm:text-base">
                    <template v-if="song.lyrics_source === 'transcriere'">
                        Versurile au fost transcrise din piesă.
                    </template>
                    <template v-else-if="song.lyrics_source === 'lrc'">
                        Versuri importate din LRC.
                    </template>
                    <template v-else-if="song.lyrics_source === 'internet'">
                        Versuri găsite pe internet (LRCLIB). Când transcrierea
                        este disponibilă, versurile sunt verificate pe sunetul
                        piesei, cu textul transcris în pasajele care diferă.
                    </template>
                    Verifică textul și timpii.
                </p>
                <audio
                    ref="audio"
                    :src="audio_url"
                    aria-label="Piesa audio"
                    class="mt-5 w-full max-w-lg min-w-0"
                    controls
                    preload="metadata"
                    @pause="clearRowPlayback"
                    @ended="clearRowPlayback"
                    @timeupdate="checkPlaybackEnd"
                ></audio>
                <p
                    v-if="playbackError"
                    class="mt-2 text-sm text-fan"
                    role="alert"
                >
                    {{ playbackError }}
                </p>

                <form class="mt-6" @submit.prevent="saveLyrics()">
                    <div
                        class="flex flex-wrap gap-2 text-xs font-semibold"
                        aria-live="polite"
                    >
                        <span class="rounded-full bg-raised px-3 py-1.5">
                            {{ form.lyrics.length }}
                            {{ form.lyrics.length === 1 ? 'rând' : 'rânduri' }}
                        </span>
                        <span
                            class="rounded-full bg-artist/10 px-3 py-1.5 text-artist"
                        >
                            {{ chorusCount }} în refren
                        </span>
                        <span
                            v-if="form.isDirty"
                            class="rounded-full bg-raised px-3 py-1.5 text-muted"
                        >
                            Corecturi nesalvate
                        </span>
                    </div>

                    <fieldset :disabled="saving" class="mt-3 min-w-0">
                        <ol class="grid gap-3">
                            <li
                                v-for="(row, index) in form.lyrics"
                                :key="row.id"
                                class="grid min-w-0 items-start gap-3 rounded-2xl border p-3 sm:p-4 lg:grid-cols-[minmax(0,1fr)_auto]"
                                :class="
                                    rowPlayback?.id === row.id
                                        ? 'border-artist/50 bg-artist/5'
                                        : 'border-line bg-surface'
                                "
                            >
                                <div
                                    class="grid min-w-0 grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-2"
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
                                            rowPlayback?.id === row.id
                                                ? 'Ⅱ'
                                                : '▶'
                                        }}</span>
                                    </button>
                                    <input
                                        v-model="row.text"
                                        type="text"
                                        :class="fieldClass"
                                        :aria-label="`Textul rândului ${index + 1}`"
                                        required
                                    />
                                </div>
                                <div
                                    class="grid min-w-0 grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap"
                                >
                                    <label
                                        class="min-w-0 text-xs text-muted sm:w-24"
                                    >
                                        Început (s)
                                        <input
                                            v-model="row.start"
                                            type="text"
                                            inputmode="decimal"
                                            class="mt-1 tabular-nums"
                                            :class="fieldClass"
                                            :aria-label="`Începutul rândului ${index + 1} în secunde`"
                                            required
                                            @blur="normalizeTime(row, 'start')"
                                        />
                                    </label>
                                    <label
                                        class="min-w-0 text-xs text-muted sm:w-24"
                                    >
                                        Sfârșit (s)
                                        <input
                                            v-model="row.end"
                                            type="text"
                                            inputmode="decimal"
                                            class="mt-1 tabular-nums"
                                            :class="fieldClass"
                                            :aria-label="`Sfârșitul rândului ${index + 1} în secunde`"
                                            required
                                            @blur="normalizeTime(row, 'end')"
                                        />
                                    </label>
                                    <div
                                        role="group"
                                        :aria-label="`Secțiunea rândului ${index + 1}`"
                                        class="col-span-2 inline-flex w-fit flex-wrap rounded-lg border border-line bg-night/60"
                                    >
                                        <button
                                            v-for="section in [
                                                'strofa',
                                                'refren',
                                            ] as const"
                                            :key="section"
                                            type="button"
                                            :aria-pressed="
                                                row.section === section
                                            "
                                            class="min-h-11 rounded-lg px-3 text-xs font-semibold"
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
                                        class="col-span-2 min-h-11 justify-self-start rounded-lg px-3 text-sm font-semibold text-muted hover:bg-raised hover:text-fan disabled:opacity-40"
                                        :aria-label="`Șterge rândul ${index + 1}`"
                                        :disabled="form.lyrics.length < 2"
                                        @click="deleteRow(index, row)"
                                    >
                                        Șterge
                                    </button>
                                </div>
                                <p
                                    v-if="rowError(index)"
                                    class="text-sm break-words text-fan lg:col-span-2"
                                    role="alert"
                                >
                                    {{ rowError(index) }}
                                </p>
                            </li>
                        </ol>
                    </fieldset>

                    <section
                        v-if="footages.length"
                        class="mt-8"
                        aria-labelledby="footage-heading"
                    >
                        <h2 id="footage-heading" class="text-xl font-bold">
                            Imagini și filmări
                        </h2>
                        <ul
                            class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6"
                        >
                            <li
                                v-for="footage in footages"
                                :key="footage.id"
                                class="min-w-0 overflow-hidden rounded-xl border border-line bg-surface"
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
                                    class="grid aspect-video place-items-center bg-raised text-xs font-semibold text-muted"
                                >
                                    Filmare
                                </div>
                                <p class="p-2 text-xs break-words">
                                    {{ footage.label }}
                                </p>
                                <p
                                    v-if="footage.origin === 'ai_image'"
                                    class="px-2 pb-2 text-xs text-ai"
                                >
                                    Imagine generată cu AI
                                </p>
                            </li>
                        </ul>
                    </section>

                    <div class="mt-8 border-t border-line pt-5">
                        <p
                            v-if="
                                form.errors.lyrics || generateForm.errors.batch
                            "
                            class="mb-3 text-sm text-fan"
                            role="alert"
                        >
                            {{
                                form.errors.lyrics || generateForm.errors.batch
                            }}
                        </p>
                        <div class="flex flex-wrap items-center gap-3">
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
                                class="min-h-12 rounded-full bg-artist px-5 py-2 text-sm font-extrabold text-on-artist hover:bg-artist/90 disabled:opacity-50"
                                :disabled="saving"
                                @click.prevent="saveLyrics(true)"
                            >
                                Versurile sunt bune · generează lotul
                            </button>
                        </div>
                    </div>
                </form>
            </section>

            <LotBoard
                v-if="showLot"
                :key="song.id"
                :class="song.status === 'eroare' ? 'mt-6' : undefined"
                :song-id="song.id"
                :generating="song.status === 'analiza'"
                :toned-button="tonedButton"
            >
                <button
                    v-if="song.status === 'gata'"
                    type="button"
                    class="mt-5 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-artist sm:mt-0"
                    :class="tonedButton"
                    :disabled="saving"
                    @click="generate"
                >
                    Generează alt lot
                </button>
                <p
                    v-if="generateForm.errors.batch"
                    class="mt-3 text-sm text-fan"
                    role="alert"
                >
                    {{ generateForm.errors.batch }}
                </p>
            </LotBoard>
        </main>
    </div>
</template>
