<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import { computed, ref } from 'vue';
import { count } from './charts/format';
import type { DashboardSong } from './dashboard';
import SongCover from './SongCover.vue';
import SongStatus from './SongStatus.vue';

const props = defineProps<{ songs: DashboardSong[] }>();
const columns = [
    { key: 'title', label: 'Piesă', width: 'lg:w-[24%]', sortable: true },
    { key: 'artist', label: 'Artist', width: 'lg:w-[15%]', sortable: true },
    { key: 'status', label: 'Stare', width: 'lg:w-[17%]', sortable: true },
    { key: 'lot', label: 'Lot', width: 'lg:w-[10%]', sortable: false },
    { key: 'kit', label: 'Kit', width: 'lg:w-[11%]', sortable: false },
    {
        key: 'kit_opens',
        label: 'Deschideri',
        width: 'lg:w-[11%]',
        sortable: true,
    },
    {
        key: 'fan_clips',
        label: 'Clipuri de la fani',
        width: 'lg:w-[12%]',
        sortable: true,
    },
] as const;
type SortKey = Extract<(typeof columns)[number], { sortable: true }>['key'];
const filter = ref('');
const sortKey = ref<SortKey>();
const direction = ref<'ascending' | 'descending'>('ascending');
const collator = new Intl.Collator('ro-RO', {
    numeric: true,
    sensitivity: 'base',
});

function searchKey(value: string) {
    return value
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .toLocaleLowerCase('ro-RO');
}

function sortBy(key: SortKey) {
    if (sortKey.value === key) {
        direction.value =
            direction.value === 'ascending' ? 'descending' : 'ascending';
        return;
    }

    sortKey.value = key;
    direction.value =
        typeof props.songs[0]?.[key] === 'number' ? 'descending' : 'ascending';
}

const filteredSongs = computed(() => {
    const term = searchKey(filter.value.trim());
    const matches = term
        ? props.songs.filter(
              ({ title, artist }) =>
                  searchKey(title).includes(term) ||
                  searchKey(artist).includes(term),
          )
        : props.songs;
    const key = sortKey.value;
    if (!key) return matches;

    const order = direction.value === 'ascending' ? 1 : -1;
    return matches.toSorted((a, b) => {
        const first = a[key];
        const second = b[key];
        const comparison =
            typeof first === 'number' && typeof second === 'number'
                ? first - second
                : collator.compare(String(first), String(second));
        return order * comparison;
    });
});
</script>

<template>
    <section
        class="min-w-0 studio-panel p-4 sm:p-5"
        aria-labelledby="dashboard-songs-heading"
    >
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="dashboard-songs-heading">Piese</h2>
            <Link href="/studio" class="studio-secondary"
                >Deschide studioul</Link
            >
        </div>
        <template v-if="songs.length">
            <label for="dashboard-song-filter" class="studio-label mb-1 block">
                Caută piesă sau artist
            </label>
            <input
                id="dashboard-song-filter"
                v-model="filter"
                type="search"
                class="mb-3 w-full sm:max-w-xs"
            />
            <p class="studio-text-secondary mb-1 lg:hidden">Sortează după</p>
            <table
                class="block w-full text-left lg:table lg:table-fixed"
                aria-labelledby="dashboard-songs-heading"
                role="table"
            >
                <thead class="block lg:table-header-group" role="rowgroup">
                    <tr
                        class="flex flex-wrap gap-1 pb-2 lg:table-row"
                        role="row"
                    >
                        <th
                            v-for="column in columns"
                            :key="column.key"
                            :class="[
                                column.width,
                                column.sortable ? '' : 'sr-only lg:not-sr-only',
                            ]"
                            :aria-sort="
                                sortKey === column.key ? direction : undefined
                            "
                            class="text-muted lg:pr-2 lg:pb-2"
                            scope="col"
                            role="columnheader"
                        >
                            <button
                                v-if="column.sortable"
                                type="button"
                                class="flex min-h-11 cursor-pointer items-center gap-1 rounded-lg bg-(--fill) px-2.5 py-1 text-left text-ink hover:opacity-88 lg:min-h-9 lg:bg-transparent lg:px-0 lg:text-muted"
                                :class="{
                                    'font-semibold lg:text-ink':
                                        sortKey === column.key,
                                }"
                                @click="sortBy(column.key)"
                            >
                                {{ column.label }}
                                <span aria-hidden="true">{{
                                    sortKey === column.key
                                        ? direction === 'ascending'
                                            ? '↑'
                                            : '↓'
                                        : '↕'
                                }}</span>
                            </button>
                            <template v-else>{{ column.label }}</template>
                        </th>
                    </tr>
                </thead>
                <tbody
                    class="block divide-y divide-line border-t border-line lg:table-row-group"
                    role="rowgroup"
                >
                    <tr
                        v-for="song in filteredSongs"
                        :key="song.id"
                        class="grid grid-cols-2 items-start gap-x-3 gap-y-2 py-3 lg:table-row lg:[&>*]:py-3 lg:[&>*:not(:last-child)]:pr-3"
                        role="row"
                    >
                        <th
                            scope="row"
                            class="col-span-full min-w-0 text-left lg:align-middle"
                            role="rowheader"
                        >
                            <Link
                                :href="`/songs/${song.id}`"
                                class="flex items-center gap-2.5 wrap-anywhere hover:text-artist"
                            >
                                <SongCover
                                    :title="song.title"
                                    :url="song.cover_url"
                                    class="w-9 text-xs"
                                />
                                {{ song.title }}
                            </Link>
                        </th>
                        <td class="min-w-0 wrap-anywhere" role="cell">
                            <span
                                class="studio-text-secondary block font-normal lg:hidden"
                                aria-hidden="true"
                                >Artist</span
                            >
                            <Link
                                v-if="song.artist_id"
                                :href="`/artists/${song.artist_id}`"
                                class="hover:text-artist hover:underline"
                                >{{ song.artist }}</Link
                            >
                            <span v-else>{{ song.artist || '—' }}</span>
                        </td>
                        <td class="min-w-0" role="cell">
                            <span
                                class="studio-text-secondary mb-0.5 block lg:hidden"
                                aria-hidden="true"
                                >Stare</span
                            >
                            <SongStatus
                                :status="song.status"
                                :batch="song.batch"
                            />
                        </td>
                        <td
                            class="min-w-0 font-semibold tabular-nums"
                            role="cell"
                        >
                            <span
                                class="studio-text-secondary block font-normal lg:hidden"
                                aria-hidden="true"
                                >Lot</span
                            >
                            <template v-if="song.batch">
                                <span class="block"
                                    >Lot {{ count(song.batch.number) }}</span
                                >
                                <span
                                    class="studio-text-secondary block font-normal"
                                    >{{ count(song.batch.rendered) }} /
                                    {{ count(song.batch.total) }} clipuri</span
                                >
                            </template>
                            <span v-else>—</span>
                        </td>
                        <td class="min-w-0" role="cell">
                            <span
                                class="studio-text-secondary mb-0.5 block lg:hidden"
                                aria-hidden="true"
                                >Kit</span
                            >
                            <span
                                class="studio-tag"
                                :class="song.has_kit && 'studio-tag--fan'"
                                >{{
                                    song.has_kit ? 'Kit activ' : 'Fără kit'
                                }}</span
                            >
                        </td>
                        <td
                            class="min-w-0 font-semibold tabular-nums"
                            role="cell"
                        >
                            <span
                                class="studio-text-secondary block font-normal lg:hidden"
                                aria-hidden="true"
                                >Deschideri</span
                            >
                            {{ count(song.kit_opens) }}
                        </td>
                        <td
                            class="min-w-0 font-semibold tabular-nums"
                            role="cell"
                        >
                            <span
                                class="studio-text-secondary block font-normal lg:hidden"
                                aria-hidden="true"
                                >Clipuri de la fani</span
                            >
                            {{ count(song.fan_clips) }}
                        </td>
                    </tr>
                </tbody>
            </table>
            <p
                v-if="!filteredSongs.length"
                class="studio-text-secondary mt-3"
                role="status"
            >
                Nicio piesă nu corespunde căutării.
            </p>
        </template>
        <p v-else class="studio-text-secondary">Nicio piesă în studio încă.</p>
    </section>
</template>
