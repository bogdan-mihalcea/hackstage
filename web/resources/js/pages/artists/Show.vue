<script setup lang="ts">
import { Head, Link, useForm } from '@inertiajs/vue3';
import { nextTick, ref } from 'vue';
import StudioHeader from '@/components/StudioHeader.vue';
import ArtistAvatar from '@/components/artists/ArtistAvatar.vue';
import ArtistFields from '@/components/artists/ArtistFields.vue';
import ArtistNumbers from '@/components/artists/ArtistNumbers.vue';
import type {
    Artist,
    ArtistCampaign,
    ArtistInput,
    ArtistSong,
} from '@/components/artists/roster';
import PostGrowthList from '@/components/studio/PostGrowthList.vue';
import SongCover from '@/components/studio/SongCover.vue';
import SongStatus from '@/components/studio/SongStatus.vue';
import { count } from '@/components/studio/charts/format';
import {
    type TrackedPost,
    useMeasurementTime,
} from '@/components/studio/postGrowth';
import { clockTime } from '@/components/studio/song';

const props = defineProps<{
    artist: Artist;
    songs: ArtistSong[];
    campaigns: ArtistCampaign[];
    posts: TrackedPost[];
    can_delete_artists: boolean;
}>();
const editing = ref(false);
const editForm = ref<HTMLFormElement>();
const editButton = ref<HTMLButtonElement>();
const form = useForm<ArtistInput>({ name: '', genre: '', note: '' });
const deletion = useForm<{ delete_artist?: string }>({});
const deleteDialog = ref<HTMLDialogElement>();
const localTime = useMeasurementTime();

async function edit() {
    form.name = props.artist.name;
    form.genre = props.artist.genre ?? '';
    form.note = props.artist.note ?? '';
    form.clearErrors();
    editing.value = true;
    await nextTick();
    editForm.value?.querySelector('input')?.focus();
}

async function closeEdit() {
    editing.value = false;
    await nextTick();
    editButton.value?.focus();
}

function update() {
    form.put(`/artists/${props.artist.id}`, {
        preserveScroll: true,
        onSuccess: closeEdit,
    });
}

function destroy() {
    deletion.delete(`/artists/${props.artist.id}`, {
        errorBag: 'deleteArtist',
        preserveScroll: true,
    });
}
</script>

<template>
    <Head :title="artist.name" />
    <StudioHeader />
    <main class="studio-shell grid gap-6 pt-6 pb-16 sm:gap-8 sm:pt-9">
        <header
            class="studio-ring relative isolate grid min-w-0 gap-4 overflow-hidden studio-panel p-4 sm:p-7"
        >
            <div
                class="flex min-w-0 flex-wrap items-start justify-between gap-4"
            >
                <div class="flex min-w-0 flex-1 items-start gap-3 sm:gap-5">
                    <ArtistAvatar
                        :name="artist.name"
                        class="size-14 text-base sm:size-20 sm:text-xl"
                    />
                    <div class="min-w-0">
                        <h1>{{ artist.name }}</h1>
                        <p
                            v-if="artist.genre"
                            class="mt-1 text-sm wrap-anywhere text-artist"
                        >
                            {{ artist.genre }}
                        </p>
                    </div>
                </div>
                <div class="flex w-full flex-wrap gap-2 sm:w-auto">
                    <button
                        ref="editButton"
                        type="button"
                        class="studio-secondary"
                        aria-controls="edit-artist-form"
                        :aria-expanded="editing"
                        @click="editing ? closeEdit() : edit()"
                        :disabled="form.processing"
                    >
                        Editează
                    </button>
                    <button
                        v-if="can_delete_artists && !artist.songs_count"
                        type="button"
                        class="studio-secondary text-red-200 hover:border-red-200"
                        @click="
                            deletion.clearErrors();
                            deleteDialog?.showModal();
                        "
                    >
                        Șterge artistul
                    </button>
                </div>
            </div>
            <p
                v-if="artist.note"
                class="max-w-prose text-sm wrap-anywhere whitespace-pre-wrap text-ink"
            >
                {{ artist.note }}
            </p>
            <p v-if="artist.latest_activity_at" class="text-xs text-muted">
                Ultima activitate
                <time :datetime="artist.latest_activity_at">{{
                    localTime(artist.latest_activity_at, true)
                }}</time>
            </p>
            <form
                v-show="editing"
                id="edit-artist-form"
                ref="editForm"
                class="grid max-w-lg gap-4 border-t border-line pt-4"
                @submit.prevent="update"
            >
                <fieldset
                    class="grid min-w-0 gap-3"
                    :disabled="form.processing"
                >
                    <ArtistFields :form="form" editing />
                </fieldset>
                <div class="flex flex-wrap gap-2">
                    <button
                        class="studio-primary"
                        type="submit"
                        :disabled="form.processing"
                    >
                        {{
                            form.processing
                                ? 'Se salvează…'
                                : 'Salvează modificările'
                        }}
                    </button>
                    <button
                        class="studio-secondary"
                        type="button"
                        :disabled="form.processing"
                        @click="closeEdit"
                    >
                        Renunță
                    </button>
                </div>
            </form>
            <dialog
                ref="deleteDialog"
                class="m-auto w-[calc(100%-2rem)] max-w-sm studio-panel p-4 text-ink backdrop:bg-black/70"
                aria-labelledby="delete-artist-heading"
                @cancel="deletion.processing && $event.preventDefault()"
            >
                <h2 id="delete-artist-heading">Ștergi „{{ artist.name }}”?</h2>
                <p class="mt-2 text-sm text-muted">Acțiunea este definitivă.</p>
                <p
                    v-if="deletion.errors.delete_artist"
                    class="mt-2 text-sm text-red-200"
                    role="alert"
                >
                    {{ deletion.errors.delete_artist }}
                </p>
                <div class="mt-4 flex flex-wrap gap-2">
                    <button
                        type="button"
                        class="studio-secondary"
                        autofocus
                        :disabled="deletion.processing"
                        @click="deleteDialog?.close()"
                    >
                        Renunță
                    </button>
                    <button
                        type="button"
                        class="studio-pill min-h-11 bg-red-200 px-4 text-night hover:bg-red-100"
                        :disabled="deletion.processing"
                        @click="destroy"
                    >
                        {{
                            deletion.processing
                                ? 'Se șterge…'
                                : 'Șterge artistul'
                        }}
                    </button>
                </div>
            </dialog>
        </header>

        <ArtistNumbers :artist="artist" detailed />

        <section
            class="grid min-w-0 gap-3"
            aria-labelledby="artist-songs-heading"
        >
            <div
                class="flex min-w-0 flex-wrap items-center justify-between gap-2"
            >
                <h2 id="artist-songs-heading">Piese</h2>
                <Link
                    :href="`/studio?artist=${encodeURIComponent(artist.name)}`"
                    class="studio-primary"
                >
                    Piesă nouă pentru {{ artist.name }}
                </Link>
            </div>
            <ul v-if="songs.length" class="grid gap-2">
                <li
                    v-for="song in songs"
                    :key="song.id"
                    class="studio-song-row min-w-0 studio-panel transition-colors"
                >
                    <Link
                        :href="`/songs/${song.id}`"
                        class="flex min-w-0 items-center gap-3 rounded-2xl p-3 focus-visible:-outline-offset-2 sm:gap-4 sm:p-4"
                    >
                        <SongCover
                            :title="song.title"
                            :url="song.cover_url"
                            class="w-14 text-2xl sm:w-16"
                        />
                        <div class="min-w-0 flex-1">
                            <h3>{{ song.title }}</h3>
                            <p
                                v-if="song.batch || song.duration > 0"
                                class="mt-1 text-sm text-muted"
                            >
                                <template v-if="song.duration > 0">{{
                                    clockTime(song.duration)
                                }}</template>
                                <template v-if="song.batch">
                                    <span
                                        v-if="song.duration > 0"
                                        aria-hidden="true"
                                    >
                                        ·
                                    </span>
                                    Lotul {{ song.batch.number }} ·
                                    {{ song.batch.rendered }}/{{
                                        song.batch.total
                                    }}
                                    clipuri
                                </template>
                            </p>
                            <div
                                class="mt-2 flex flex-wrap items-center gap-1.5"
                            >
                                <SongStatus
                                    :status="song.status"
                                    :batch="song.batch"
                                />
                                <span
                                    v-if="song.has_kit"
                                    class="studio-tag border border-artist/45 text-artist"
                                    >Kit emis</span
                                >
                            </div>
                        </div>
                        <span
                            aria-hidden="true"
                            class="shrink-0 text-lg text-artist"
                            >→</span
                        >
                    </Link>
                </li>
            </ul>
            <p v-else class="studio-panel p-4 text-sm text-muted">
                Artistul nu are încă piese în studio.
            </p>
        </section>

        <section
            class="grid min-w-0 gap-3"
            aria-labelledby="artist-campaigns-heading"
        >
            <div class="flex flex-wrap items-center justify-between gap-2">
                <h2 id="artist-campaigns-heading">Campanii</h2>
                <Link href="/campaigns" class="studio-secondary"
                    >Toate campaniile</Link
                >
            </div>
            <ul v-if="campaigns.length" class="grid gap-2">
                <li
                    v-for="campaign in campaigns"
                    :key="campaign.id"
                    class="studio-song-row min-w-0 studio-panel transition-colors"
                >
                    <Link
                        :href="`/campaigns/${campaign.id}`"
                        class="grid gap-3 rounded-2xl p-4 focus-visible:-outline-offset-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center"
                    >
                        <div class="grid min-w-0 gap-1">
                            <span
                                class="studio-tag w-fit border"
                                :class="
                                    campaign.is_active
                                        ? 'border-fan/35 bg-fan/10 text-fan'
                                        : 'border-line text-muted'
                                "
                            >
                                {{
                                    campaign.is_active
                                        ? 'Activă'
                                        : campaign.status === 'inchisa'
                                          ? 'Închisă'
                                          : 'Încheiată'
                                }}
                            </span>
                            <h3>{{ campaign.title }}</h3>
                            <p class="text-sm wrap-anywhere text-muted">
                                {{ campaign.partner_name }}
                            </p>
                        </div>
                        <dl
                            class="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm"
                        >
                            <dt class="text-muted">Premiu</dt>
                            <dd class="wrap-anywhere">{{ campaign.reward }}</dd>
                            <dt class="text-muted">Termen</dt>
                            <dd>
                                <time
                                    v-if="campaign.ends_at"
                                    :datetime="campaign.ends_at"
                                    >{{
                                        localTime(campaign.ends_at, true)
                                    }}</time
                                >
                                <span v-else>Fără termen</span>
                            </dd>
                            <dt class="text-muted">Înscrieri</dt>
                            <dd>{{ count(campaign.entries_count) }}</dd>
                            <template
                                v-if="
                                    campaign.measured_views !== null &&
                                    campaign.metrics_at
                                "
                            >
                                <dt class="text-muted">Vizualizări măsurate</dt>
                                <dd class="text-fan">
                                    {{ count(campaign.measured_views) }}
                                    <span class="text-xs text-muted">
                                        · ultima măsurare
                                        <time :datetime="campaign.metrics_at">{{
                                            localTime(campaign.metrics_at, true)
                                        }}</time></span
                                    >
                                </dd>
                            </template>
                        </dl>
                        <span
                            aria-hidden="true"
                            class="hidden text-lg text-artist sm:inline"
                            >→</span
                        >
                    </Link>
                </li>
            </ul>
            <p v-else class="studio-panel p-4 text-sm text-muted">
                Nicio campanie încă. Aprobă un clip și pornește o campanie de pe
                kitul lui.
            </p>
        </section>

        <section
            v-if="posts.length"
            class="min-w-0"
            aria-labelledby="artist-posts-heading"
        >
            <h2 id="artist-posts-heading" class="mb-3">
                Postări urmărite pe TikTok
            </h2>
            <PostGrowthList :posts="posts" />
        </section>
    </main>
</template>
