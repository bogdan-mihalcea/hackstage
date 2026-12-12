<script setup lang="ts">
import { Head, Link, useForm } from '@inertiajs/vue3';
import { computed, onBeforeUnmount, ref } from 'vue';
import StudioHeader from '@/components/StudioHeader.vue';
import DeleteSong from '@/components/studio/DeleteSong.vue';
import FilePicker from '@/components/studio/FilePicker.vue';
import type { Overview } from '@/components/studio/overview';
import {
    clockTime,
    type SongStatus as Status,
    type StudioBatch,
} from '@/components/studio/song';
import SongCover from '@/components/studio/SongCover.vue';
import SongStageBadge from '@/components/studio/SongStageBadge.vue';
import SongStatus from '@/components/studio/SongStatus.vue';
import StudioOverview from '@/components/studio/StudioOverview.vue';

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
    overview: Overview;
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
const inputClass =
    'block min-h-11 w-full min-w-0 rounded-xl border border-(--color-green-line) bg-night px-3 py-2 text-base text-ink transition-colors placeholder:text-muted hover:border-artist/60 sm:text-sm';
const fieldLabel = 'mb-1 block text-sm font-semibold';
const fieldHint = 'mt-1 text-[13px] leading-snug text-muted';
const workflow = ['Pregătire', 'Versuri', 'Lot', 'Kit'];
const stepBadge =
    'mr-1 inline-grid size-6 place-items-center rounded-full bg-artist/12 align-middle text-xs font-extrabold text-artist ring-1 ring-artist/30';
const readyLots = computed(
    () => props.songs.filter((song) => lotReady(song)).length,
);
const ticker = computed(() => {
    const {
        songs,
        engine_clips: clips,
        fan_clips: fanClips,
    } = props.overview.totals;

    return [
        `${songs} ${songs === 1 ? 'PIESĂ' : 'PIESE'}`,
        `${clips} ${clips === 1 ? 'CLIP MONTAT' : 'CLIPURI MONTATE'}`,
        `${fanClips} ${fanClips === 1 ? 'CLIP DE LA FANI' : 'CLIPURI DE LA FANI'}`,
    ];
});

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
    <main class="studio-shell pt-9 pb-16 sm:pt-10">
        <div class="studio-ring relative isolate overflow-hidden pb-7 sm:pb-8">
            <h1 class="studio-title">
                Studioul <span class="text-artist">tău</span>
            </h1>
            <p class="mt-3 text-sm text-muted sm:mt-4 sm:text-base">
                {{ songs.length }}
                {{ songs.length === 1 ? 'piesă în studio' : 'piese în studio' }}
                <span v-if="songs.length" class="text-artist">
                    · {{ readyLots }}
                    {{ readyLots === 1 ? 'lot gata' : 'loturi gata' }}
                </span>
            </p>
        </div>

        <div class="studio-ticker" aria-hidden="true">
            <div class="studio-ticker-track">
                <div v-for="copy in 4" :key="copy" class="studio-ticker-set">
                    <template v-for="(label, index) in ticker" :key="index">
                        <span v-if="index">▼</span>
                        <span>{{ label }}</span>
                    </template>
                    <span class="studio-ticker-divider">▼</span>
                </div>
            </div>
        </div>

        <StudioOverview v-if="songs.length" :overview="overview" />

        <div
            class="mt-5 grid items-start gap-7 lg:mt-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:gap-9"
        >
            <section
                class="min-w-0 lg:sticky lg:top-20 lg:order-last lg:max-h-[calc(100dvh-6rem)] lg:scroll-py-3 lg:overflow-y-auto lg:rounded-2xl"
                aria-labelledby="upload-heading"
            >
                <button
                    v-if="songs.length"
                    type="button"
                    class="studio-pill flex min-h-12 w-full items-center justify-between gap-2 border border-(--color-green-line) px-4 text-left transition-colors lg:hidden"
                    :class="
                        mobileFormOpen
                            ? 'bg-surface text-artist'
                            : 'bg-artist text-on-artist'
                    "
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
                    class="min-w-0 scroll-mt-20 studio-panel p-4 sm:p-5 lg:block"
                    :class="[
                        songs.length && !mobileFormOpen ? 'hidden' : 'block',
                        mobileFormOpen ? 'mt-2 lg:mt-0' : undefined,
                    ]"
                >
                    <h2
                        id="upload-heading"
                        class="text-2xl font-extrabold tracking-tight"
                        :class="
                            songs.length ? 'sr-only lg:not-sr-only' : undefined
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
                                <h3
                                    id="source-heading"
                                    class="text-base font-bold"
                                >
                                    <span :class="stepBadge">1</span> Sursa
                                </h3>
                                <div
                                    v-if="link_import"
                                    role="group"
                                    aria-label="Sursa audio"
                                    class="grid grid-cols-2 gap-1 rounded-full border border-(--color-green-line) bg-night p-1"
                                >
                                    <label
                                        v-for="(label, mode) in {
                                            link: 'Link',
                                            file: 'Fișier audio',
                                        }"
                                        :key="mode"
                                        class="relative cursor-pointer"
                                    >
                                        <input
                                            v-model="audioMode"
                                            name="song-audio-mode"
                                            type="radio"
                                            :value="mode"
                                            class="peer sr-only"
                                        />
                                        <span
                                            class="studio-pill grid min-h-11 place-items-center px-2 text-center text-muted uppercase transition-colors peer-checked:bg-artist peer-checked:text-on-artist peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-artist"
                                            >{{ label }}</span
                                        >
                                    </label>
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
                                            class="flex min-h-11 cursor-pointer items-start gap-2 rounded-lg border border-line bg-night/40 px-2.5 py-2 text-[13px] leading-snug text-ink"
                                        >
                                            <input
                                                v-model="form.rights"
                                                type="checkbox"
                                                class="mt-px size-4 shrink-0 accent-artist"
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
                                <h3
                                    id="details-heading"
                                    class="text-base font-bold"
                                >
                                    <span :class="stepBadge">2</span> Titlu și
                                    artist
                                    <span
                                        v-if="importing"
                                        class="ml-1 font-sans text-[13px] font-normal text-muted"
                                        >Opțional</span
                                    >
                                </h3>
                                <p
                                    v-if="importing"
                                    id="song-import-details"
                                    :class="fieldHint"
                                >
                                    Le completăm din link dacă le lași goale.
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
                                <h3
                                    id="materials-heading"
                                    class="text-base font-bold"
                                >
                                    <span :class="stepBadge">3</span> Versuri și
                                    imagini
                                </h3>
                                <button
                                    v-if="importing"
                                    type="button"
                                    class="studio-pill mt-1 flex min-h-11 w-full items-center justify-between gap-2 border border-(--color-green-line) px-3 py-2 text-left text-artist hover:bg-raised"
                                    aria-controls="custom-materials"
                                    :aria-expanded="customMaterialsOpen"
                                    @click="
                                        customMaterialsOpen =
                                            !customMaterialsOpen
                                    "
                                >
                                    Adaugă versuri sau imagini proprii
                                    (opțional)
                                    <span
                                        class="text-lg leading-none"
                                        aria-hidden="true"
                                        >{{
                                            customMaterialsOpen ? '−' : '+'
                                        }}</span
                                    >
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
                                                class="grid min-w-0 grid-cols-[2rem_minmax(0,1fr)_2.75rem] items-start gap-2 rounded-xl border border-line bg-night/40 p-1.5 transition-colors hover:border-artist/25 hover:bg-raised/60"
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
                                                    class="grid size-11 place-items-center rounded-lg text-xl text-muted hover:bg-raised hover:text-ink"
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
                    <h2
                        id="songs-heading"
                        class="text-2xl font-extrabold tracking-tight sm:text-3xl"
                    >
                        Piesele tale
                    </h2>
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
                    class="mt-3 rounded-lg border border-artist/25 bg-artist/5 px-3 py-2 text-sm text-artist"
                    role="status"
                >
                    {{ song_deleted }}
                </p>
                <ul v-if="songs.length" class="mt-4 grid gap-4">
                    <li
                        v-for="song in songs"
                        :key="song.id"
                        class="studio-song-row grid min-w-0 studio-enter grid-cols-[minmax(0,1fr)_auto] items-start studio-panel transition-[translate,border-color] hover:-translate-y-0.5"
                    >
                        <Link
                            :href="`/songs/${song.id}`"
                            class="block min-w-0 self-stretch rounded-2xl p-3 focus-visible:-outline-offset-2 sm:p-4"
                        >
                            <div
                                class="flex min-w-0 items-center gap-3 sm:gap-5"
                            >
                                <SongCover
                                    :title="song.title"
                                    :url="song.cover_url"
                                    class="w-18 text-3xl sm:w-26 sm:text-4xl"
                                />
                                <div class="min-w-0 flex-1">
                                    <div class="min-w-0">
                                        <h3 class="studio-row-title">
                                            {{ song.title }}
                                        </h3>
                                        <p
                                            class="mt-0.5 truncate text-sm text-muted"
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
                                                class="studio-tag border border-line text-muted"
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
                                            ? 'text-artist'
                                            : 'text-muted'
                                    "
                                >
                                    <span
                                        class="mb-1.5 block h-1 rounded-full"
                                        aria-hidden="true"
                                        :class="
                                            index < completedSteps(song)
                                                ? 'bg-artist'
                                                : index === 3
                                                  ? 'border border-dashed border-fan/50'
                                                  : 'bg-white/15'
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
                <div
                    v-else
                    class="mt-4 flex flex-wrap items-center gap-5 studio-panel p-5 sm:p-7"
                >
                    <svg
                        viewBox="0 0 96 96"
                        fill="none"
                        class="size-24 shrink-0"
                        aria-hidden="true"
                    >
                        <circle
                            cx="48"
                            cy="48"
                            r="44"
                            fill="var(--color-raised)"
                        />
                        <circle
                            cx="48"
                            cy="48"
                            r="34"
                            stroke="var(--color-ai)"
                            stroke-opacity=".5"
                        />
                        <circle
                            cx="48"
                            cy="48"
                            r="26"
                            stroke="var(--color-ai)"
                            stroke-opacity=".35"
                        />
                        <circle
                            cx="48"
                            cy="48"
                            r="13"
                            fill="var(--color-artist)"
                        />
                        <circle
                            cx="48"
                            cy="48"
                            r="3"
                            fill="var(--color-night)"
                        />
                        <path
                            d="M74 12v16m-8-8h16"
                            stroke="var(--color-fan)"
                            stroke-width="2"
                            stroke-linecap="round"
                        />
                    </svg>
                    <div class="min-w-0 sm:flex-1">
                        <h3 class="text-xl font-extrabold">
                            Încă nu ai piese în studio
                        </h3>
                        <p class="mt-1 max-w-prose text-sm text-muted">
                            <a
                                href="#new-song-form"
                                class="inline-flex min-h-11 items-center rounded font-semibold text-artist underline underline-offset-4"
                                >Încarcă prima ta piesă</a
                            >
                            sau deschide piesa demo ca să explorezi lotul de
                            clipuri.
                        </p>
                    </div>
                </div>
            </section>
        </div>
    </main>
</template>

<style scoped>
.studio-title {
    font-size: clamp(2.125rem, 5vw, 4.25rem);
    text-wrap: initial;
}

.studio-row-title {
    font-size: clamp(1.05rem, 1.8vw, 1.5rem);
}

.studio-ticker {
    container-type: inline-size;
    overflow: hidden;
    border-radius: 0.375rem;
    background: var(--color-artist);
    color: var(--color-on-artist);
    font: 700 0.6875rem/1.5 var(--font-display);
    letter-spacing: 0.055em;
}

.studio-ticker-track {
    display: flex;
    width: max-content;
    animation: studio-ticker-scroll 34s linear infinite;
}

.studio-ticker-set {
    display: flex;
    min-width: max(32rem, 50cqw);
    align-items: center;
    justify-content: space-around;
    gap: 0.375rem;
    padding: 0.625rem 0.5rem;
}

@keyframes studio-ticker-scroll {
    to {
        transform: translateX(-50%);
    }
}

@media (prefers-reduced-motion: reduce) {
    .studio-ticker-track {
        width: 100%;
        animation: none;
    }

    .studio-ticker-set {
        width: 100%;
        min-width: 0;
        flex-wrap: wrap;
        justify-content: center;
        column-gap: 0.5rem;
        font-size: 0.625rem;
    }

    .studio-ticker-set:not(:first-child),
    .studio-ticker-divider {
        display: none;
    }
}
</style>
