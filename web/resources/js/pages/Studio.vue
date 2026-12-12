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
    songs: StudioSong[];
}>();

const audioMode = ref<'file' | 'link'>(props.link_import ? 'link' : 'file');
const mobileFormOpen = ref(false);
const customMaterialsOpen = ref(false);
const importing = computed(
    () => props.link_import && audioMode.value === 'link',
);
const form = useForm({
    title: '',
    artist: '',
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
    'block min-h-11 w-full min-w-0 rounded-lg border border-line bg-night/60 px-2.5 py-2 text-base text-ink placeholder:text-muted/75 sm:text-sm';
const fieldLabel = 'mb-1 block text-sm font-semibold';
const fieldHint = 'mt-1 text-[13px] leading-snug text-muted';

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
    <main class="studio-shell pt-6 pb-12 sm:pt-8">
        <h1
            class="text-[2rem] leading-tight font-extrabold tracking-tight sm:text-4xl"
        >
            Studioul tău
        </h1>

        <div
            class="mt-5 grid items-start gap-6 lg:mt-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:gap-8"
        >
            <section
                class="min-w-0 lg:sticky lg:top-4 lg:order-last lg:max-h-[calc(100dvh-2rem)] lg:scroll-py-3 lg:overflow-y-auto"
                aria-labelledby="upload-heading"
            >
                <button
                    v-if="songs.length"
                    type="button"
                    class="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-4 text-left text-sm font-bold lg:hidden"
                    :class="
                        mobileFormOpen
                            ? 'border border-line bg-surface'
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
                    class="min-w-0 rounded-xl border border-line bg-surface p-3.5 sm:p-5 lg:block"
                    :class="
                        songs.length && !mobileFormOpen ? 'hidden' : 'block'
                    "
                >
                    <h2
                        id="upload-heading"
                        class="text-xl font-bold"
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
                                    <span class="text-artist">1 ·</span> Sursa
                                </h3>
                                <div
                                    v-if="link_import"
                                    role="group"
                                    aria-label="Sursa audio"
                                    class="grid grid-cols-2 gap-1 rounded-lg border border-line bg-night/60 p-0.5"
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
                                            class="grid min-h-11 place-items-center rounded-md px-2 text-sm font-semibold text-muted peer-checked:bg-raised peer-checked:text-artist peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-artist"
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
                                        class="mt-1 text-sm text-fan"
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
                                            class="mt-1 text-sm text-fan"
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
                                            class="mt-1 text-sm text-fan"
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
                                    <span class="text-artist">2 ·</span> Titlu
                                    și artist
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
                                            class="mt-1 text-sm text-fan"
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
                                            class="mt-1 text-sm text-fan"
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
                                    <span class="text-artist">3 ·</span> Versuri
                                    și imagini
                                </h3>
                                <button
                                    v-if="importing"
                                    type="button"
                                    class="mt-1 flex min-h-11 w-full items-center justify-between gap-2 rounded-lg border border-line px-2.5 text-left text-[13px] font-semibold text-muted hover:bg-raised hover:text-ink"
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
                                            class="mt-1 text-sm text-fan"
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
                                            class="mt-1 text-sm text-fan"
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
                                            class="mt-1 text-sm text-fan"
                                            role="alert"
                                        >
                                            {{
                                                form.errors.footage ||
                                                materialLimitMessage
                                            }}
                                        </p>
                                        <p
                                            v-if="errorFor('labels')"
                                            class="mt-1 text-sm text-fan"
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
                                                class="grid min-w-0 grid-cols-[2rem_minmax(0,1fr)_2.75rem] items-start gap-2 rounded-lg border border-line bg-night/40 p-1.5"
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
                                                        class="mt-1 text-sm text-fan"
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
                            class="text-sm text-fan"
                            role="alert"
                        >
                            {{ errorFor('upload') }}
                        </p>
                        <button
                            type="submit"
                            class="relative min-h-11 overflow-hidden rounded-lg bg-artist px-4 text-sm font-extrabold text-on-artist hover:bg-artist/90 disabled:opacity-70"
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
                    class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line pb-2"
                >
                    <h2
                        id="songs-heading"
                        class="flex items-center gap-2 text-xl font-bold"
                    >
                        Piesele tale
                        <span
                            class="rounded-full border border-line bg-raised px-2 py-0.5 font-sans text-[13px] font-semibold text-muted"
                            >{{ songs.length }}</span
                        >
                    </h2>
                    <form
                        @submit.prevent="
                            demo.post('/songs/demo', { preserveScroll: true })
                        "
                    >
                        <button
                            type="submit"
                            class="min-h-11 rounded-lg px-2 text-left text-sm font-semibold text-muted hover:bg-raised hover:text-ink disabled:opacity-50"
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
                <ul v-if="songs.length" class="mt-3 grid gap-2.5">
                    <li
                        v-for="song in songs"
                        :key="song.id"
                        class="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start rounded-xl border border-line bg-surface transition-colors duration-150 focus-within:border-artist/45 hover:border-artist/30"
                    >
                        <Link
                            :href="`/songs/${song.id}`"
                            class="flex min-w-0 items-center gap-3 rounded-xl p-2.5 focus-visible:-outline-offset-2 sm:gap-4 sm:p-3"
                        >
                            <SongCover
                                :title="song.title"
                                :url="song.cover_url"
                                class="w-13 text-xl sm:w-16 sm:text-2xl"
                            />
                            <div
                                class="min-w-0 flex-1 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-2"
                            >
                                <div class="min-w-0">
                                    <h3
                                        class="line-clamp-2 text-lg leading-tight font-bold wrap-break-word"
                                    >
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
                                    class="mt-1 text-[13px] leading-snug text-muted sm:col-span-2"
                                >
                                    {{ songMeta(song) }}
                                </p>
                                <div
                                    class="mt-1.5 flex flex-wrap gap-1.5 sm:contents"
                                >
                                    <SongStatus
                                        :status="song.status"
                                        :batch="song.batch"
                                        class="sm:col-start-2 sm:row-start-1 sm:self-start sm:justify-self-end"
                                    />
                                    <div
                                        v-if="song.is_stage || song.is_demo"
                                        class="flex flex-wrap gap-1.5 sm:col-span-2 sm:mt-1.5"
                                    >
                                        <SongStageBadge v-if="song.is_stage" />
                                        <span
                                            v-if="song.is_demo"
                                            class="rounded-full border border-line px-2.5 py-0.5 text-[13px] leading-5 font-semibold text-muted"
                                            >Piesă demo</span
                                        >
                                    </div>
                                </div>
                                <p
                                    v-if="song.error"
                                    class="mt-1.5 line-clamp-2 text-[13px] wrap-break-word text-fan sm:col-span-2"
                                >
                                    {{ song.error }}
                                </p>
                            </div>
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
                    class="mt-3 rounded-xl border border-dashed border-line bg-surface p-5"
                >
                    <h3 class="text-lg font-bold">
                        Încă nu ai piese în studio
                    </h3>
                    <p class="mt-1 max-w-prose text-sm text-muted">
                        Încarcă prima ta piesă sau deschide piesa demo ca să
                        explorezi lotul de clipuri.
                    </p>
                </div>
            </section>
        </div>
    </main>
</template>
