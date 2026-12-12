<script setup lang="ts">
import { Head, Link, useForm } from '@inertiajs/vue3';
import { onBeforeUnmount, ref } from 'vue';
import StudioHeader from '@/components/StudioHeader.vue';

type SongStatus =
    | 'nou'
    | 'pregatire'
    | 'versuri'
    | 'analiza'
    | 'gata'
    | 'eroare';

defineProps<{
    transcription_available: boolean;
    songs: {
        id: number;
        title: string;
        artist: string;
        status: SongStatus;
        error: string | null;
        is_demo: boolean;
    }[];
}>();

const states: Record<SongStatus, { label: string; tone: string }> = {
    nou: { label: 'Nouă', tone: 'bg-raised text-muted' },
    pregatire: { label: 'Se pregătește', tone: 'bg-raised text-muted' },
    versuri: { label: 'Verifică versurile', tone: 'bg-artist/10 text-artist' },
    analiza: { label: 'AI-ul alege fragmentele', tone: 'bg-ai/15 text-ai' },
    gata: { label: 'Lot gata', tone: 'bg-raised text-ink' },
    eroare: { label: 'Eroare', tone: 'bg-fan/10 text-fan' },
};

const form = useForm({
    title: '',
    artist: '',
    audio: null as File | null,
    lrc: null as File | null,
    lyrics_text: '',
    footage: [] as File[],
    labels: [] as string[],
}).transform((data) => ({
    ...data,
    lyrics_text: data.lrc ? '' : data.lyrics_text,
}));
const demo = useForm({});
const previews = ref<(string | null)[]>([]);
const materialLimitMessage = ref('');
const inputClass =
    'block min-h-11 w-full min-w-0 rounded-xl border border-line bg-night/60 px-3 py-2 text-sm text-ink placeholder:text-muted/70';
const fileInputClass =
    'block min-h-11 w-full min-w-0 rounded-xl border border-line bg-night/60 p-1 text-sm text-muted file:mr-2 file:min-h-9 file:rounded-lg file:border-0 file:bg-raised file:px-3 file:font-semibold file:text-ink';

function chooseFile(event: Event, field: 'audio' | 'lrc') {
    const input = event.target as HTMLInputElement;
    form[field] = input.files?.[0] ?? null;
    form.clearErrors(field);
    if (field === 'lrc') {
        form.clearErrors('lyrics_text');
    }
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
    <div class="min-h-screen bg-night text-ink">
        <div class="border-b border-line">
            <StudioHeader />
        </div>
        <main class="mx-auto max-w-6xl px-4 pt-9 pb-16 sm:px-6 sm:pt-12">
            <h1 class="text-4xl font-extrabold tracking-tight sm:text-5xl">
                Studioul tău
            </h1>

            <div
                class="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]"
            >
                <section aria-labelledby="songs-heading" class="min-w-0">
                    <h2
                        id="songs-heading"
                        class="text-2xl font-bold tracking-tight"
                    >
                        Piesele tale
                    </h2>
                    <ul v-if="songs.length" class="mt-4 grid gap-3">
                        <li
                            v-for="song in songs"
                            :key="song.id"
                            class="min-w-0"
                        >
                            <Link
                                :href="`/songs/${song.id}`"
                                class="block rounded-2xl border border-line bg-surface p-4 hover:border-artist/40 hover:bg-raised/50 sm:p-5"
                            >
                                <div
                                    class="flex flex-wrap items-start justify-between gap-3"
                                >
                                    <div class="min-w-0">
                                        <h3
                                            class="text-lg font-bold break-words"
                                        >
                                            {{ song.title }}
                                        </h3>
                                        <p
                                            class="mt-1 text-sm break-words text-muted"
                                        >
                                            {{ song.artist }}
                                        </p>
                                    </div>
                                    <span
                                        class="rounded-full px-3 py-1 text-xs font-semibold"
                                        :class="states[song.status].tone"
                                    >
                                        {{ states[song.status].label }}
                                    </span>
                                </div>
                                <p
                                    v-if="song.error"
                                    class="mt-3 text-sm break-words text-fan"
                                >
                                    {{ song.error }}
                                </p>
                                <p
                                    v-else-if="song.is_demo"
                                    class="mt-3 text-xs font-semibold text-muted"
                                >
                                    Piesă demo
                                </p>
                            </Link>
                        </li>
                    </ul>
                    <p
                        v-else
                        class="mt-4 rounded-2xl border border-dashed border-line p-5 text-sm text-muted"
                    >
                        Încă nu ai piese în studio.
                    </p>
                    <form
                        class="mt-4"
                        @submit.prevent="
                            demo.post('/songs/demo', { preserveScroll: true })
                        "
                    >
                        <button
                            type="submit"
                            class="min-h-11 rounded-full border border-line bg-surface px-5 text-sm font-semibold text-ink hover:bg-raised disabled:opacity-50"
                            :disabled="demo.processing || form.processing"
                        >
                            {{
                                demo.processing
                                    ? 'Se încarcă piesa demo…'
                                    : 'Încarcă piesa demo'
                            }}
                        </button>
                    </form>
                </section>

                <section
                    class="min-w-0 rounded-3xl border border-line bg-surface p-4 sm:p-6"
                    aria-labelledby="upload-heading"
                >
                    <h2
                        id="upload-heading"
                        class="text-2xl font-bold tracking-tight"
                    >
                        Piesă nouă
                    </h2>

                    <form
                        class="mt-5 grid gap-5"
                        @submit.prevent="
                            form.post('/songs', { forceFormData: true })
                        "
                    >
                        <fieldset
                            class="grid min-w-0 gap-5"
                            :disabled="form.processing || demo.processing"
                        >
                            <div class="grid gap-5 sm:grid-cols-2">
                                <div class="min-w-0">
                                    <label
                                        for="song-title"
                                        class="mb-2 block text-sm font-semibold"
                                        >Titlu</label
                                    >
                                    <input
                                        id="song-title"
                                        v-model="form.title"
                                        type="text"
                                        maxlength="255"
                                        :class="inputClass"
                                        required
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
                                        class="mb-2 block text-sm font-semibold"
                                        >Artist</label
                                    >
                                    <input
                                        id="song-artist"
                                        v-model="form.artist"
                                        type="text"
                                        maxlength="255"
                                        :class="inputClass"
                                        required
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
                            <div class="min-w-0">
                                <label
                                    for="song-audio"
                                    class="mb-2 block text-sm font-semibold"
                                    >Fișier audio</label
                                >
                                <input
                                    id="song-audio"
                                    type="file"
                                    accept=".mp3,.wav,.m4a,.aac"
                                    :class="fileInputClass"
                                    aria-describedby="song-audio-hint"
                                    required
                                    @change="chooseFile($event, 'audio')"
                                />
                                <p
                                    id="song-audio-hint"
                                    class="mt-1 text-xs text-muted"
                                >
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
                            <div class="min-w-0">
                                <label
                                    for="song-lrc"
                                    class="mb-2 block text-sm font-semibold"
                                    >Fișier cu versuri</label
                                >
                                <input
                                    id="song-lrc"
                                    type="file"
                                    accept=".lrc,.txt"
                                    :class="fileInputClass"
                                    aria-describedby="song-lrc-hint"
                                    @change="chooseFile($event, 'lrc')"
                                />
                                <p
                                    id="song-lrc-hint"
                                    class="mt-1 text-xs leading-relaxed text-muted"
                                >
                                    {{
                                        transcription_available
                                            ? 'Fișier .lrc cu timpi pe rând. Fără el, Seed transcrie piesa și tu verifici versurile.'
                                            : 'Fișier .lrc cu timpi pe rând; timpii pe cuvânt sunt folosiți dacă există.'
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
                                v-if="transcription_available && !form.lrc"
                                class="min-w-0"
                            >
                                <label
                                    for="song-lyrics-text"
                                    class="mb-2 block text-sm font-semibold"
                                    >Versurile piesei (opțional)</label
                                >
                                <textarea
                                    id="song-lyrics-text"
                                    v-model="form.lyrics_text"
                                    :class="inputClass"
                                    rows="4"
                                    maxlength="10000"
                                    aria-describedby="song-lyrics-text-hint"
                                ></textarea>
                                <p
                                    id="song-lyrics-text-hint"
                                    class="mt-1 text-xs text-muted"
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
                                    class="mb-2 block text-sm font-semibold"
                                    >Imagini și filmări</label
                                >
                                <input
                                    id="song-footage"
                                    type="file"
                                    accept=".jpg,.jpeg,.png,.webp,.mp4,.mov"
                                    :class="fileInputClass"
                                    aria-describedby="song-footage-hint"
                                    multiple
                                    @change="addMaterials"
                                />
                                <p
                                    id="song-footage-hint"
                                    class="mt-1 text-xs text-muted"
                                >
                                    Între 4 și 12 fișiere · maximum 100 MB
                                    fiecare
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
                                    class="mt-3 grid gap-2"
                                >
                                    <li
                                        v-for="(file, index) in form.footage"
                                        :key="index"
                                        class="grid min-w-0 grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-start gap-2 rounded-xl border border-line bg-night/40 p-2"
                                    >
                                        <img
                                            v-if="previews[index]"
                                            :src="previews[index]"
                                            alt=""
                                            class="size-11 rounded-lg object-cover"
                                        />
                                        <span
                                            v-else
                                            class="grid size-11 place-items-center rounded-lg bg-raised text-muted"
                                            aria-hidden="true"
                                            >▷</span
                                        >
                                        <div class="min-w-0">
                                            <input
                                                v-model="form.labels[index]"
                                                :aria-label="`Etichetă pentru ${file.name}`"
                                                :class="inputClass"
                                                placeholder="Etichetă"
                                                maxlength="255"
                                            />
                                            <p
                                                class="mt-1 truncate text-xs text-muted"
                                                :title="file.name"
                                            >
                                                {{ file.name }}
                                            </p>
                                            <p
                                                v-if="
                                                    errorFor(
                                                        `footage.${index}`,
                                                    ) ||
                                                    errorFor(`labels.${index}`)
                                                "
                                                class="mt-1 text-sm text-fan"
                                                role="alert"
                                            >
                                                {{
                                                    errorFor(
                                                        `footage.${index}`,
                                                    ) ||
                                                    errorFor(`labels.${index}`)
                                                }}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            class="grid size-11 place-items-center rounded-lg text-xl text-muted hover:bg-raised hover:text-ink"
                                            :aria-label="`Elimină ${file.name}`"
                                            @click="removeMaterial(index)"
                                        >
                                            <span aria-hidden="true">×</span>
                                        </button>
                                    </li>
                                </ul>
                            </div>
                        </fieldset>

                        <div v-if="form.progress" class="grid gap-1">
                            <p
                                id="upload-progress-label"
                                class="text-sm text-muted"
                                aria-live="polite"
                            >
                                Se încarcă ·
                                {{ form.progress.percentage ?? 0 }}%
                            </p>
                            <progress
                                class="h-2 w-full accent-artist"
                                aria-labelledby="upload-progress-label"
                                :value="form.progress.percentage ?? 0"
                                max="100"
                            />
                        </div>
                        <p
                            v-if="errorFor('upload')"
                            class="text-sm text-fan"
                            role="alert"
                        >
                            {{ errorFor('upload') }}
                        </p>
                        <button
                            type="submit"
                            class="min-h-12 justify-self-start rounded-full bg-artist px-6 text-sm font-extrabold text-on-artist hover:bg-artist/90 disabled:opacity-50"
                            :disabled="form.processing || demo.processing"
                        >
                            {{
                                form.processing
                                    ? 'Se încarcă piesa…'
                                    : 'Încarcă piesa'
                            }}
                        </button>
                    </form>
                </section>
            </div>
        </main>
    </div>
</template>
