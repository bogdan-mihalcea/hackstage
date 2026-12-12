<script setup lang="ts">
import { computed, ref } from 'vue';
import { count } from './charts/format';
import GrowthLine from './charts/GrowthLine.vue';
import {
    type GrowthMetric,
    type TrackedPost,
    metricCount,
    metricLabels,
    spansLocalDays,
    useMeasurementTime,
} from './postGrowth';

const props = defineProps<{ posts: TrackedPost[] }>();
const metric = ref<GrowthMetric>('views');
const localTime = useMeasurementTime();

const postsWithGrowth = computed(() =>
    props.posts.map((post) => {
        const first = post.first[metric.value];
        const latest = post.latest[metric.value];
        const delta =
            post.measurements > 1 && first !== null && latest !== null
                ? latest - first
                : null;

        return {
            ...post,
            change:
                delta === null
                    ? null
                    : delta === 0
                      ? 'fără schimbare'
                      : `${delta > 0 ? '+' : ''}${count(delta)} ${metricLabels[metric.value].toLowerCase()}`,
            showDate: spansLocalDays(post.first.at, post.latest.at),
        };
    }),
);
</script>

<template>
    <p v-if="!posts.length" class="studio-text-secondary">
        Nicio postare măsurată încă.
    </p>
    <template v-else>
        <div
            role="group"
            aria-label="Indicator pentru grafice"
            class="studio-segments mb-4"
        >
            <button
                v-for="(label, key) in metricLabels"
                :key="key"
                type="button"
                :aria-pressed="metric === key"
                class="studio-pill"
                @click="metric = key"
            >
                {{ label }}
            </button>
        </div>
        <div class="grid gap-3" :class="{ 'lg:grid-cols-2': posts.length > 1 }">
            <article
                v-for="post in postsWithGrowth"
                :key="post.code"
                class="studio-tile grid min-w-0 content-start gap-3 p-3 sm:p-4"
            >
                <header
                    class="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1"
                >
                    <span class="studio-tag studio-tag--fan">{{
                        post.code
                    }}</span>
                    <p
                        class="min-w-0 flex-1 basis-32 font-semibold wrap-anywhere"
                        :title="post.post_title ?? undefined"
                    >
                        {{ post.post_title || 'Postare TikTok' }}
                    </p>
                    <a
                        :href="post.post_url"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="studio-text-secondary shrink-0 font-semibold underline underline-offset-4"
                        >Deschide postarea</a
                    >
                </header>
                <dl class="grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4">
                    <div
                        v-for="(label, key) in metricLabels"
                        :key="key"
                        class="flex min-w-0 flex-col gap-0.5"
                    >
                        <dt class="wrap-anywhere">
                            {{ label }}
                        </dt>
                        <dd class="studio-value order-first">
                            {{ metricCount(post.latest[key]) }}
                        </dd>
                    </div>
                </dl>
                <div
                    class="studio-text-secondary grid gap-x-4 gap-y-1 sm:flex sm:flex-wrap sm:items-baseline"
                >
                    <p v-if="post.measurements === 1" class="text-muted">
                        O singură măsurătoare până acum.
                    </p>
                    <p
                        v-else-if="post.change !== null"
                        class="font-semibold text-ink"
                    >
                        {{ post.change }} de la
                        <time :datetime="post.first.at">{{
                            localTime(post.first.at, post.showDate)
                        }}</time>
                        până la
                        <time :datetime="post.latest.at">{{
                            localTime(post.latest.at, post.showDate)
                        }}</time>
                    </p>
                    <p class="text-muted">
                        {{ count(post.measurements) }}
                        {{
                            post.measurements === 1
                                ? 'măsurătoare'
                                : 'măsurători'
                        }}
                        · ultima la
                        <time :datetime="post.latest.at">{{
                            localTime(post.latest.at)
                        }}</time>
                    </p>
                </div>
                <GrowthLine
                    :code="post.code"
                    :metric="metric"
                    :points="post.points"
                />
            </article>
        </div>
    </template>
</template>
