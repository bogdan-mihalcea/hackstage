<script setup lang="ts">
import { Head, Link, useForm } from '@inertiajs/vue3';
import { computed, onBeforeUnmount, ref } from 'vue';
import StudioHeader from '@/components/StudioHeader.vue';
import DeleteSong from '@/components/studio/DeleteSong.vue';
import FilePicker from '@/components/studio/FilePicker.vue';
import {
    clockTime,
    type SongStatus as Status,
    type StudioBatch,
} from '@/components/studio/song';
import SongCover from '@/components/studio/SongCover.vue';
import SongStageBadge from '@/components/studio/SongStageBadge.vue';
import SongStatus from '@/components/studio/SongStatus.vue';

type StudioSong = {
    id: number;
    title: string;
    artist: string;
    status: Status;
    error: string | null;
    duration: number;
    is_demo: boolean;
    is_stage: boolean;
    lyrics_source: string | null;
    created_at: string;
    from_link: boolean;
    batch: StudioBatch | null;
    cover_url: string | null;
};

const props = defineProps<{
    can_delete_songs: boolean;
    song_deleted: string | null;
    link_import: boolean;
    transcription_available: boolean;
    prefill_artist: string;
    songs: StudioSong[];
}>();

const audioMode = ref<'file' | 'link'>(props.link_import ? 'link' : 'file');
const mobileFormOpen = ref(!!props.prefill_artist);
const customMaterialsOpen = ref(false);
const importing = computed(
    () => props.link_import && audioMode.value === 'link',
);
const form = useForm({
    title: '',
    artist: props.prefill_artist,
    audio: null as File | null,
    link: '',
    rights: false,
    lrc: null as File | null,
    lyrics_text: '',
    footage: [] as File[],
    labels: [] as string[],
}).transform(({ audio, link, rights, ...data }) => ({
    ...data,
    ...(importing.value ? { link, rights } : { audio }),
    lyrics_text: data.lrc ? '' : data.lyrics_text,
}));
const demo = useForm({});
const previews = ref<(string | null)[]>([]);
const materialLimitMessage = ref('');
const inputClass = 'block w-full min-w-0 py-2';
const fieldLabel = 'mb-1 block text-sm font-semibold';
const fieldHint = 'mt-1 studio-text-secondary';
const workflow = ['Pregătire', 'Versuri', 'Lot', 'Kit'];
const readyLots = computed(
    () => props.songs.filter((song) => lotReady(song)).length,
);
const audioModes = { link: 'Link', file: 'Fișier audio' } as const;

function lotReady(song: StudioSong): boolean {
    return (
        song.status === 'gata' &&
        !!song.batch &&
        song.batch.total > 0 &&
        song.batch.pending === 0 &&
        song.batch.rendered === song.batch.total
    );
}

function completedSteps(song: StudioSong): number {
    if (lotReady(song)) return 3;
    if (song.status === 'analiza' || song.status === 'gata') return 2;
    return song.status === 'versuri' ? 1 : 0;
}

function songMeta(song: StudioSong): string {
    const values: string[] = [];
    if (song.duration > 0) values.push(clockTime(song.duration));
    if (song.batch) {
        const { number, rendered } = song.batch;
        values.push(`Lotul ${number}`);
        values.push(`${rendered} ${rendered === 1 ? 'clip' : 'clipuri'}`);
    }
    if (song.from_link) values.push('Link YouTube');
    return values.join(' · ');
}

function chooseFile(event: Event, field: 'audio' | 'lrc') {
    const input = event.target as HTMLInputElement;
    setFile(field, input.files?.[0] ?? null);
}

function setFile(field: 'audio' | 'lrc', file: File | null) {
    form[field] = file;
    form.clearErrors(field);
    if (field === 'lrc') {
        form.clearErrors('lyrics_text');
    }
}

function submit() {
    form.post(importing.value ? '/songs/import' : '/songs', {
        forceFormData: true,
        onError: (errors) => {
            if (
                Object.keys(errors).some((key) =>
                    /^(lrc|lyrics_text|footage|labels)(\.|$)/.test(key),
                )
            ) {
                customMaterialsOpen.value = true;
            }
        },
    });
}

function addMaterials(event: Event) {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    materialLimitMessage.value =
        form.footage.length + files.length > 12
            ? 'Poți adăuga cel mult 12 imagini sau filmări.'
            : '';

    for (const file of files.slice(0, 12 - form.footage.length)) {
        form.footage.push(file);
        form.labels.push(
            file.name
                .replace(/\.[^.]+$/, '')
                .replace(/[_-]+/g, ' ')
                .replace(/\s+/g, ' ')
                .trim()
                .slice(0, 255),
        );
        previews.value.push(
            /\.(jpe?g|png|webp)$/i.test(file.name)
                ? URL.createObjectURL(file)
                : null,
        );
    }

    form.clearErrors('footage');
    input.value = '';
}

function removeMaterial(index: number) {
    const [preview] = previews.value.splice(index, 1);
    if (preview) {
        URL.revokeObjectURL(preview);
    }
    form.footage.splice(index, 1);
    form.labels.splice(index, 1);
    clearMaterialErrors();
}

function clearMaterials() {
    for (const preview of previews.value) {
        if (preview) URL.revokeObjectURL(preview);
    }
    previews.value = [];
    form.footage = [];
    form.labels = [];
    clearMaterialErrors();
}

function clearMaterialErrors() {
    materialLimitMessage.value = '';
    form.clearErrors(
        'footage',
        ...(Object.keys(form.errors).filter(
            (key) => key.startsWith('footage.') || key.startsWith('labels.'),
        ) as (keyof typeof form.errors)[]),
    );
}

function errorFor(field: string) {
    return (form.errors as Record<string, string>)[field];
}

onBeforeUnmount(() => {
    for (const preview of previews.value) {
        if (preview) {
            URL.revokeObjectURL(preview);
        }
    }
});
</script>

<template>
    <Head title="Studioul tău" />
    <StudioHeader />
    <main class="studio-shell pt-6 pb-16 sm:pt-9">
        <header
            class="flex flex-wrap items-end justify-between gap-x-4 gap-y-2"
        >
            <div class="min-w-0">
                <h1>Studioul tău</h1>
                <p class="mt-1 text-[15px] text-muted">
                    {{ songs.length }}
                    {{
                        songs.length === 1
                            ? 'piesă în studio'
                            : 'piese în studio'
                    }}
                    <template v-if="songs.length">
                        · {{ readyLots }}
                        {{ readyLots === 1 ? 'lot gata' : 'loturi gata' }}
                    </template>
                </p>
            </div>
            <Link
                href="/dashboard"
                class="studio-text-secondary studio-control inline-flex items-center font-semibold underline underline-offset-4 transition-colors hover:text-ink"
            >
                Vezi cifrele în Panou
            </Link>
        </header>

        <div
            class="mt-5 grid items-start gap-5 min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] sm:mt-6"
        >
            <section
                class="min-w-0 min-[900px]:order-last"
                aria-labelledby="upload-heading"
            >
                <button
                    v-if="songs.length"
                    type="button"
                    class="studio-secondary w-full justify-between gap-2 min-[900px]:hidden"
                    aria-controls="new-song-form"
                    :aria-expanded="mobileFormOpen"
                    :disabled="form.processing"
                    @click="mobileFormOpen = !mobileFormOpen"
                >
                    Piesă nouă
                    <span aria-hidden="true" class="text-xl leading-none">{{
                        mobileFormOpen ? '−' : '+'
                    }}</span>
                </button>
                <div
                    id="new-song-form"
                    class="min-w-0 scroll-mt-20 studio-panel p-4 min-[900px]:block sm:p-5"
                    :class="[
                        songs.length && !mobileFormOpen ? 'hidden' : 'block',
                        mobileFormOpen ? 'mt-2 min-[900px]:mt-0' : undefined,
                    ]"
                >
                    <h2
                        id="upload-heading"
                        :class="
                            songs.length
                                ? 'sr-only min-[900px]:not-sr-only'
                                : undefined
                        "
                    >
                        Piesă nouă
                    </h2>
                    <form class="mt-4 grid gap-3" @submit.prevent="submit">
                        <fieldset
                            class="grid min-w-0 gap-3"
                            :disabled="form.processing || demo.processing"
                        >
                            <section
                                class="grid min-w-0 gap-2"
                                aria-labelledby="source-heading"
                            >
                                <h3 id="source-heading">Sursa</h3>
                                <div
                                    v-if="link_import"
                                    role="group"
                                    aria-label="Sursa audio"
                                    class="studio-segments w-full [&>button]:flex-1"
                                >
                                    <button
                                        v-for="(label, mode) in audioModes"
                                        :key="mode"
                                        type="button"
                                        class="studio-pill"
                                        :aria-pressed="audioMode === mode"
                                        @click="audioMode = mode"
                                    >
                                        {{ label }}
                                    </button>
                                </div>
                                <div v-show="!importing" class="min-w-0">
                                    <label for="song-audio" :class="fieldLabel"
                                        >Fișier audio</label
                                    >
                                    <FilePicker
                                        id="song-audio"
                                        accept=".mp3,.wav,.m4a,.aac"
                                        hint-id="song-audio-hint"
                                        :selection="form.audio?.name"
                                        :required="!importing"
                                        @change="chooseFile($event, 'audio')"
                                        @clear="setFile('audio', null)"
                                    />
                                    <p id="song-audio-hint" :class="fieldHint">
                                        MP3, WAV, M4A sau AAC · maximum 60 MB
                                    </p>
                                    <p
                                        v-if="form.errors.audio"
                                        class="mt-1 text-sm text-red-200"
                                        role="alert"
                                    >
                                        {{ form.errors.audio }}
                                    </p>
                                </div>
                                <template v-if="importing">
                                    <div class="min-w-0">
                                        <label
                                            for="song-link"
                                            :class="fieldLabel"
                                            >Linkul piesei</label
                                        >
                                        <input
                                            id="song-link"
                                            v-model="form.link"
                                            type="url"
                                            maxlength="500"
                                            :class="inputClass"
                                            placeholder="https://…"
                                            aria-describedby="song-link-hint"
                                            required
                                        />
                                        <p
                                            id="song-link-hint"
                                            :class="fieldHint"
                                        >
                                            Pentru Spotify și Apple Music,
                                            căutăm piesa pe YouTube după titlu
                                            și artist. Sunetul vine de pe
                                            YouTube.
                                        </p>
                                        <p
                                            v-if="form.errors.link"
                                            class="mt-1 text-sm text-red-200"
                                            role="alert"
                                        >
                                            {{ form.errors.link }}
                                        </p>
                                    </div>
                                    <div>
                                        <label
                                            class="studio-control flex cursor-pointer items-start gap-2 py-2"
                                        >
                                            <input
                                                v-model="form.rights"
                                                type="checkbox"
                                                class="mt-px size-4 shrink-0 accent-ink"
                                                required
                                            />
                                            Confirm că am dreptul să folosesc
                                            această piesă (acordul artistului
                                            sau al casei de discuri).
                                        </label>
                                        <p
                                            v-if="form.errors.rights"
                                            class="mt-1 text-sm text-red-200"
                                            role="alert"
                                        >
                                            {{ form.errors.rights }}
                                        </p>
                                    </div>
                                </template>
                            </section>

                            <section
                                class="min-w-0 border-t border-line pt-3"
                                aria-labelledby="details-heading"
                            >
                                <h3 id="details-heading">Titlu și artist</h3>
                                <p
                                    v-if="importing"
                                    id="song-import-details"
                                    :class="fieldHint"
                                >
                                    Opțional. Le completăm din link dacă le lași
                                    goale.
                                </p>
                                <div class="mt-2 grid grid-cols-2 gap-2">
                                    <div class="min-w-0">
                                        <label
                                            for="song-title"
                                            :class="fieldLabel"
                                            >Titlu</label
                                        >
                                        <input
                                            id="song-title"
                                            v-model="form.title"
                                            type="text"
                                            maxlength="255"
                                            :class="inputClass"
                                            :required="!importing"
                                            :aria-describedby="
                                                importing
                                                    ? 'song-import-details'
                                                    : undefined
                                            "
                                        />
                                        <p
                                            v-if="form.errors.title"
                                            class="mt-1 text-sm text-red-200"
                                            role="alert"
                                        >
                                            {{ form.errors.title }}
                                        </p>
                                    </div>
                                    <div class="min-w-0">
                                        <label
                                            for="song-artist"
                                            :class="fieldLabel"
                                            >Artist</label
                                        >
                                        <input
                                            id="song-artist"
                                            v-model="form.artist"
                                            type="text"
                                            maxlength="255"
                                            :class="inputClass"
                                            :required="!importing"
                                            :aria-describedby="
                                                importing
                                                    ? 'song-import-details'
                                                    : undefined
                                            "
                                        />
                                        <p
                                            v-if="form.errors.artist"
                                            class="mt-1 text-sm text-red-200"
                                            role="alert"
                                        >
                                            {{ form.errors.artist }}
                                        </p>
                                    </div>
                                </div>
                            </section>

                            <section
                                class="min-w-0 border-t border-line pt-3"
                                aria-labelledby="materials-heading"
                            >
                                <h3 id="materials-heading">
                                    Versuri și imagini
                                </h3>
                                <button
                                    v-if="importing"
                                    type="button"
                                    class="studio-control flex w-full items-center justify-between gap-2 py-1 text-left text-[13px] font-semibold text-muted transition-colors hover:text-ink"
                                    aria-controls="custom-materials"
                                    :aria-expanded="customMaterialsOpen"
                                    @click="
                                        customMaterialsOpen =
                                            !customMaterialsOpen
                                    "
                                >
                                    Adaugă versuri sau imagini proprii
                                    (opțional)
                                    <svg
                                        viewBox="0 0 16 16"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="1.5"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                        class="size-4 shrink-0"
                                        :class="{
                                            'rotate-180': customMaterialsOpen,
                                        }"
                                        aria-hidden="true"
                                    >
                                        <path d="m4 6 4 4 4-4" />
                                    </svg>
                                </button>
                                <div
                                    v-show="!importing || customMaterialsOpen"
                                    id="custom-materials"
                                    class="mt-2 grid min-w-0 gap-3"
                                >
                                    <div class="min-w-0">
                                        <label
                                            for="song-lrc"
                                            :class="fieldLabel"
                                            >Fișier cu versuri</label
                                        >
                                        <FilePicker
                                            id="song-lrc"
                                            accept=".lrc,.txt"
                                            hint-id="song-lrc-hint"
                                            :selection="form.lrc?.name"
                                            @change="chooseFile($event, 'lrc')"
                                            @clear="setFile('lrc', null)"
                                        />
                                        <p
                                            id="song-lrc-hint"
                                            :class="fieldHint"
                                        >
                                            {{
                                                transcription_available
                                                    ? 'Fișier .lrc cu timpi pe rând. Fără el, Seed transcrie piesa și tu verifici versurile.'
                                                    : 'Fișier .lrc cu timpi pe rând. Dacă există timpi pe cuvânt, Seed îi folosește.'
                                            }}
                                        </p>
                                        <p
                                            v-if="form.errors.lrc"
                                            class="mt-1 text-sm text-red-200"
                                            role="alert"
                                        >
                                            {{ form.errors.lrc }}
                                        </p>
                                    </div>
                                    <div
                                        v-if="
                                            transcription_available && !form.lrc
                                        "
                                        class="min-w-0"
                                    >
                                        <label
                                            for="song-lyrics-text"
                                            :class="fieldLabel"
                                            >Versurile piesei (opțional)</label
                                        >
                                        <textarea
                                            id="song-lyrics-text"
                                            v-model="form.lyrics_text"
                                            :class="inputClass"
                                            rows="2"
                                            maxlength="10000"
                                            aria-describedby="song-lyrics-text-hint"
                                        ></textarea>
                                        <p
                                            id="song-lyrics-text-hint"
                                            :class="fieldHint"
                                        >
                                            Ajută transcrierea să scrie corect
                                            cuvintele.
                                        </p>
                                        <p
                                            v-if="form.errors.lyrics_text"
                                            class="mt-1 text-sm text-red-200"
                                            role="alert"
                                        >
                                            {{ form.errors.lyrics_text }}
                                        </p>
                                    </div>
                                    <div class="min-w-0">
                                        <label
                                            for="song-footage"
                                            :class="fieldLabel"
                                        >
                                            Imagini și filmări
                                            <span
                                                v-if="importing"
                                                class="font-normal text-muted"
                                                >(opțional)</span
                                            >
                                        </label>
                                        <FilePicker
                                            id="song-footage"
                                            accept=".jpg,.jpeg,.png,.webp,.mp4,.mov"
                                            hint-id="song-footage-hint"
                                            :selection="
                                                form.footage.length
                                                    ? `${form.footage.length} ${form.footage.length === 1 ? 'fișier' : 'fișiere'}`
                                                    : undefined
                                            "
                                            multiple
                                            @change="addMaterials"
                                            @clear="clearMaterials"
                                        />
                                        <p
                                            id="song-footage-hint"
                                            :class="fieldHint"
                                        >
                                            Între 4 și 12 fișiere · maximum 100
                                            MB fiecare
                                            <span v-if="importing" class="block"
                                                >Fără imagini, Seed ia cadre din
                                                videoclipul piesei de pe
                                                YouTube.</span
                                            >
                                        </p>
                                        <p
                                            v-if="
                                                form.errors.footage ||
                                                materialLimitMessage
                                            "
                                            class="mt-1 text-sm text-red-200"
                                            role="alert"
                                        >
                                            {{
                                                form.errors.footage ||
                                                materialLimitMessage
                                            }}
                                        </p>
                                        <p
                                            v-if="errorFor('labels')"
                                            class="mt-1 text-sm text-red-200"
                                            role="alert"
                                        >
                                            {{ errorFor('labels') }}
                                        </p>
                                        <ul
                                            v-if="form.footage.length"
                                            class="mt-2 grid gap-1.5"
                                        >
                                            <li
                                                v-for="(
                                                    file, index
                                                ) in form.footage"
                                                :key="index"
                                                class="studio-tile grid min-w-0 grid-cols-[2rem_minmax(0,1fr)_2.75rem] items-start gap-2 p-1.5"
                                            >
                                                <img
                                                    v-if="previews[index]"
                                                    :src="previews[index]"
                                                    alt=""
                                                    class="mt-1.5 size-8 rounded-md object-cover"
                                                />
                                                <span
                                                    v-else
                                                    class="mt-1.5 grid size-8 place-items-center rounded-md bg-raised text-muted"
                                                    aria-hidden="true"
                                                    >▷</span
                                                >
                                                <div class="min-w-0">
                                                    <input
                                                        v-model="
                                                            form.labels[index]
                                                        "
                                                        :aria-label="`Etichetă pentru ${file.name}`"
                                                        :class="inputClass"
                                                        placeholder="Etichetă"
                                                        maxlength="255"
                                                    />
                                                    <p
                                                        class="mt-1 truncate text-[13px] text-muted"
                                                        :title="file.name"
                                                    >
                                                        {{ file.name }}
                                                    </p>
                                                    <p
                                                        v-if="
                                                            errorFor(
                                                                `footage.${index}`,
                                                            ) ||
                                                            errorFor(
                                                                `labels.${index}`,
                                                            )
                                                        "
                                                        class="mt-1 text-sm text-red-200"
                                                        role="alert"
                                                    >
                                                        {{
                                                            errorFor(
                                                                `footage.${index}`,
                                                            ) ||
                                                            errorFor(
                                                                `labels.${index}`,
                                                            )
                                                        }}
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    class="studio-icon-control grid place-items-center rounded-lg text-xl text-muted hover:bg-(--fill) hover:text-ink"
                                                    :aria-label="`Elimină ${file.name}`"
                                                    @click="
                                                        removeMaterial(index)
                                                    "
                                                >
                                                    <span aria-hidden="true"
                                                        >×</span
                                                    >
                                                </button>
                                            </li>
                                        </ul>
                                    </div>
                                </div>
                            </section>
                        </fieldset>
                        <p
                            v-if="errorFor('upload')"
                            class="text-sm text-red-200"
                            role="alert"
                        >
                            {{ errorFor('upload') }}
                        </p>
                        <button
                            type="submit"
                            class="relative studio-primary overflow-hidden"
                            :disabled="form.processing || demo.processing"
                            aria-live="polite"
                        >
                            {{
                                form.progress
                                    ? `Se încarcă · ${form.progress.percentage ?? 0}%`
                                    : form.processing
                                      ? 'Se încarcă piesa…'
                                      : 'Încarcă piesa'
                            }}
                            <span
                                v-if="form.progress"
                                aria-hidden="true"
                                class="absolute bottom-0 left-0 h-0.5 bg-on-artist/65"
                                :style="{
                                    width: `${form.progress.percentage ?? 0}%`,
                                }"
                            />
                        </button>
                    </form>
                </div>
            </section>

            <section aria-labelledby="songs-heading" class="min-w-0">
                <div
                    class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"
                >
                    <h2 id="songs-heading">Piesele tale</h2>
                    <form
                        @submit.prevent="
                            demo.post('/songs/demo', { preserveScroll: true })
                        "
                    >
                        <button
                            type="submit"
                            class="studio-secondary"
                            :disabled="demo.processing || form.processing"
                        >
                            {{
                                demo.processing
                                    ? 'Se încarcă piesa demo…'
                                    : 'Încarcă piesa demo'
                            }}
                        </button>
                    </form>
                </div>
                <p
                    v-if="song_deleted"
                    class="studio-text-secondary mt-3"
                    role="status"
                >
                    {{ song_deleted }}
                </p>
                <ul
                    v-if="songs.length"
                    class="mt-3 divide-y divide-line studio-panel px-3 sm:px-4"
                >
                    <li
                        v-for="song in songs"
                        :key="song.id"
                        class="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start"
                    >
                        <Link
                            :href="`/songs/${song.id}`"
                            class="group block min-w-0 self-stretch rounded-xl py-4 focus-visible:-outline-offset-2"
                        >
                            <div
                                class="flex min-w-0 items-start gap-3 sm:gap-4"
                            >
                                <SongCover
                                    :title="song.title"
                                    :url="song.cover_url"
                                    class="size-14 text-[17px]"
                                />
                                <div class="min-w-0 flex-1">
                                    <div class="min-w-0">
                                        <h3 class="group-hover:underline">
                                            {{ song.title }}
                                        </h3>
                                        <p
                                            class="studio-text-secondary mt-0.5 wrap-anywhere"
                                        >
                                            {{ song.artist }}
                                        </p>
                                    </div>
                                    <p
                                        v-if="songMeta(song)"
                                        class="mt-1 text-[13px] leading-snug text-muted"
                                    >
                                        {{ songMeta(song) }}
                                    </p>
                                    <div
                                        class="mt-2 flex flex-wrap items-center gap-1.5"
                                    >
                                        <SongStatus
                                            :status="song.status"
                                            :batch="song.batch"
                                        />
                                        <div
                                            v-if="song.is_stage || song.is_demo"
                                            class="flex flex-wrap gap-1.5"
                                        >
                                            <SongStageBadge
                                                v-if="song.is_stage"
                                            />
                                            <span
                                                v-if="song.is_demo"
                                                class="studio-tag"
                                                >Piesă demo</span
                                            >
                                        </div>
                                    </div>
                                    <p
                                        v-if="song.error"
                                        class="mt-1.5 line-clamp-2 text-[13px] wrap-break-word text-red-200"
                                    >
                                        {{ song.error }}
                                    </p>
                                </div>
                            </div>
                            <ol
                                class="mt-4 grid grid-cols-4 gap-1.5 sm:gap-2"
                                aria-label="Etapele piesei"
                            >
                                <li
                                    v-for="(step, index) in workflow"
                                    :key="step"
                                    :title="
                                        index === 3
                                            ? 'Verifică kitul în pagina piesei'
                                            : undefined
                                    "
                                    class="min-w-0 text-[11px] font-semibold sm:text-xs"
                                    :class="
                                        index < completedSteps(song)
                                            ? 'text-ink'
                                            : 'text-muted'
                                    "
                                >
                                    <span
                                        class="mb-1.5 block h-[3px] rounded-full"
                                        aria-hidden="true"
                                        :class="
                                            index < completedSteps(song)
                                                ? 'bg-ink'
                                                : 'bg-(--fill)'
                                        "
                                    />
                                    {{ step }}
                                    <span
                                        v-if="index < completedSteps(song)"
                                        class="sr-only"
                                        >finalizat</span
                                    >
                                    <span
                                        v-else-if="index === 3"
                                        class="sr-only"
                                        >verifică în pagina piesei</span
                                    >
                                </li>
                            </ol>
                        </Link>
                        <DeleteSong
                            v-if="can_delete_songs"
                            :song-id="song.id"
                            :title="song.title"
                            compact
                        />
                    </li>
                </ul>
                <div v-else class="mt-3 studio-panel p-4 sm:p-5">
                    <h3>Încă nu ai piese în studio</h3>
                    <p class="studio-text-secondary mt-1 max-w-prose">
                        <a
                            href="#new-song-form"
                            class="font-semibold text-ink underline underline-offset-4"
                            >Încarcă prima ta piesă</a
                        >
                        sau deschide piesa demo ca să explorezi lotul de
                        clipuri.
                    </p>
                </div>
            </section>
        </div>
    </main>
</template>
