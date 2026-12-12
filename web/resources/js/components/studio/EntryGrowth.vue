<script setup lang="ts">
import { computed } from 'vue';
import { count } from './charts/format';
import GrowthLine from './charts/GrowthLine.vue';
import {
    measurementChange,
    spansLocalDays,
    type TrackedPost,
    useMeasurementTime,
} from './postGrowth';

const props = defineProps<{ post?: TrackedPost }>();
const localTime = useMeasurementTime();
const change = computed(() =>
    props.post ? measurementChange(props.post, 'views') : null,
);
const showDate = computed(() =>
    props.post
        ? spansLocalDays(props.post.first.at, props.post.latest.at)
        : false,
);
</script>

<template>
    <div v-if="post" class="min-w-0 border-t border-line pt-3">
        <p v-if="post.measurements === 1" class="studio-text-secondary">
            O singură măsurătoare până acum.
        </p>
        <template v-else>
            <p class="studio-text-secondary font-semibold">
                Evoluția vizualizărilor
            </p>
            <p
                class="studio-text-secondary mt-1 flex flex-wrap gap-x-3 gap-y-1"
            >
                <span v-if="change" class="font-semibold text-ink">
                    {{ change }} de la
                    <time :datetime="post.first.at">{{
                        localTime(post.first.at, showDate)
                    }}</time>
                    până la
                    <time :datetime="post.latest.at">{{
                        localTime(post.latest.at, showDate)
                    }}</time>
                </span>
                <span>{{ count(post.measurements) }} măsurători</span>
            </p>
            <GrowthLine
                class="mt-2"
                :code="post.code"
                metric="views"
                :points="post.points"
            />
        </template>
    </div>
</template>
