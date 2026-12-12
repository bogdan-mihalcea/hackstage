<script setup lang="ts">
import { Head, Link, useForm } from '@inertiajs/vue3';
import { computed, ref } from 'vue';
import StudioHeader from '@/components/StudioHeader.vue';
import ArtistAvatar from '@/components/artists/ArtistAvatar.vue';
import ArtistFields from '@/components/artists/ArtistFields.vue';
import ArtistNumbers from '@/components/artists/ArtistNumbers.vue';
import type { Artist, ArtistInput } from '@/components/artists/roster';
import RankedBars from '@/components/studio/charts/RankedBars.vue';
import { count } from '@/components/studio/charts/format';
import { useMeasurementTime } from '@/components/studio/postGrowth';

const props = defineProps<{ artists: Artist[] }>();
const form = useForm<ArtistInput>({ name: '', genre: '', note: '' });
const mobileFormOpen = ref(false);
const localTime = useMeasurementTime();
const ranked = computed(() =>
    props.artists
        .filter((artist) => artist.fan_clips > 0)
        .map((artist) => ({ label: artist.name, count: artist.fan_clips }))
        .sort((a, b) => b.count - a.count),
);

function submit() {
    form.post('/artists', { onError: () => (mobileFormOpen.value = true) });
}
</script>

<template>
    <Head title="Artiști" />
    <StudioHeader />
    <main class="studio-shell pt-6 pb-16 sm:pt-9">
        <header
            class="studio-ring relative isolate grid gap-2 overflow-hidden studio-panel p-5 sm:p-8"
        >
            <h1>Artiști</h1>
            <p class="studio-label text-sm text-artist sm:text-base">
                {{ count(artists.length) }}
                {{ artists.length === 1 ? 'artist' : 'artiști' }}
            </p>
        </header>

        <div
            class="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-6"
        >
            <section
                class="min-w-0 lg:order-last"
                aria-labelledby="new-artist-heading"
            >
                <button
                    v-if="artists.length"
                    type="button"
                    class="studio-pill flex min-h-12 w-full items-center justify-between gap-2 border border-(--color-green-line) px-4 text-left lg:hidden"
                    :class="
                        mobileFormOpen
                            ? 'bg-surface text-artist'
                            : 'bg-artist text-on-artist'
                    "
                    aria-controls="new-artist-form"
                    :aria-expanded="mobileFormOpen"
                    :disabled="form.processing"
                    @click="mobileFormOpen = !mobileFormOpen"
                >
                    Artist nou
                    <span aria-hidden="true" class="text-xl">{{
                        mobileFormOpen ? '−' : '+'
                    }}</span>
                </button>
                <div
                    id="new-artist-form"
                    class="min-w-0 studio-panel p-4 sm:p-5 lg:block"
                    :class="
                        artists.length
                            ? mobileFormOpen
                                ? 'mt-2 lg:mt-0'
                                : 'hidden'
                            : undefined
                    "
                >
                    <h2
                        id="new-artist-heading"
                        class="mb-4"
                        :class="
                            artists.length
                                ? 'sr-only lg:not-sr-only'
                                : undefined
                        "
                    >
                        Artist nou
                    </h2>
                    <form class="grid gap-4" @submit.prevent="submit">
                        <fieldset
                            class="grid min-w-0 gap-3"
                            :disabled="form.processing"
                        >
                            <ArtistFields :form="form" />
                        </fieldset>
                        <button
                            class="studio-primary"
                            type="submit"
                            :disabled="form.processing"
                        >
                            {{
                                form.processing
                                    ? 'Se adaugă…'
                                    : 'Adaugă artistul'
                            }}
                        </button>
                    </form>
                </div>
            </section>

            <div class="grid min-w-0 gap-4">
                <section
                    v-if="ranked.length >= 2"
                    class="studio-panel p-4 sm:p-5"
                    aria-labelledby="ranked-artists"
                >
                    <h2 id="ranked-artists" class="mb-3">
                        Clipuri de la fani pe artist
                    </h2>
                    <RankedBars
                        :rows="ranked"
                        color="bg-chart-fan"
                        empty="Încă nu au fost trimise clipuri de la fani."
                    />
                </section>
                <ul
                    v-if="artists.length"
                    class="grid grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))] gap-3"
                >
                    <li
                        v-for="artist in artists"
                        :key="artist.id"
                        class="studio-song-row min-w-0 studio-panel transition-colors"
                    >
                        <Link
                            :href="`/artists/${artist.id}`"
                            class="flex h-full flex-col gap-4 rounded-2xl p-4 focus-visible:-outline-offset-2 sm:p-5"
                        >
                            <div class="flex min-w-0 items-center gap-3">
                                <ArtistAvatar
                                    :name="artist.name"
                                    class="size-12 text-sm"
                                />
                                <div class="min-w-0 flex-1">
                                    <h2>{{ artist.name }}</h2>
                                    <p
                                        v-if="artist.genre"
                                        class="text-sm wrap-anywhere text-muted"
                                    >
                                        {{ artist.genre }}
                                    </p>
                                </div>
                                <span
                                    aria-hidden="true"
                                    class="shrink-0 text-lg text-artist"
                                    >→</span
                                >
                            </div>
                            <ArtistNumbers
                                :artist="artist"
                                class="border-y border-line py-3"
                            />
                            <p
                                v-if="artist.latest_activity_at"
                                class="mt-auto text-xs text-muted"
                            >
                                Ultima activitate
                                <time :datetime="artist.latest_activity_at">{{
                                    localTime(artist.latest_activity_at, true)
                                }}</time>
                            </p>
                        </Link>
                    </li>
                </ul>
                <p v-else class="studio-panel p-5 text-sm text-muted">
                    Niciun artist încă. Adaugă primul artist sau încarcă o
                    piesă.
                </p>
            </div>
        </div>
    </main>
</template>
