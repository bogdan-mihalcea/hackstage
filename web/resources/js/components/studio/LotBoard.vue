<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { aiModeLabel, useLot } from './useLot';
import VariantCard from './VariantCard.vue';

const props = defineProps<{
    songId: number;
    generating: boolean;
    tonedButton: string;
}>();

const { lot, error, unavailable, visible, pending, refresh, applyApproval } =
    useLot(props.songId, () => props.generating);

const batch = computed(() =>
    lot.value?.song.status === 'analiza' ? null : lot.value?.batch,
);
const total = computed(() => lot.value?.variants.length ?? 0);
const ready = computed(
    () =>
        lot.value?.variants.filter((variant) =>
            variant.versions.some(
                (version) => version.render_status === 'gata',
            ),
        ).length ?? 0,
);
const pendingCorrections = ref(new Set<number>());
const pollTick = ref(0);
const title = computed(() => {
    if (batch.value && total.value === 6 && ready.value === total.value) {
        return 'Lotul e gata';
    }

    return batch.value && !pending.value
        ? 'Lotul are clipuri cu erori'
        : 'Lotul se randează';
});

watch(
    () =>
        visible.value &&
        (pending.value || pendingCorrections.value.size > 0) &&
        !unavailable.value,
    (poll, _, onCleanup) => {
        if (poll) {
            const timer = window.setInterval(() => {
                pollTick.value++;
                void refresh();
            }, 2000);
            onCleanup(() => window.clearInterval(timer));
        }
    },
);

function setCorrectionPending(variantId: number, pending: boolean) {
    if (pending) {
        pendingCorrections.value.add(variantId);
    } else {
        pendingCorrections.value.delete(variantId);
    }
}

function time(seconds: number): string {
    const whole = Math.floor(seconds);
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

const playing = shallowRef<HTMLVideoElement>();

function play(player: HTMLVideoElement) {
    if (playing.value !== player) {
        playing.value?.pause();
        playing.value = player;
    }
}

onBeforeUnmount(() => playing.value?.pause());
</script>

<template>
    <section aria-labelledby="lot-heading">
        <div class="rounded-3xl border border-line bg-surface p-5 sm:p-6">
            <div class="gap-4 sm:flex sm:items-center sm:justify-between">
                <div aria-live="polite">
                    <h1
                        id="lot-heading"
                        class="text-3xl font-extrabold tracking-tight sm:text-4xl"
                    >
                        {{ unavailable ? error : title }}
                    </h1>
                    <template v-if="batch">
                        <p class="mt-3 text-sm text-muted">
                            Lotul {{ batch.number }} · {{ ready }} din
                            {{ total }} clipuri randate
                        </p>
                        <p class="mt-1 text-sm font-bold text-ai">
                            {{ aiModeLabel(batch.ai_mode) }}
                        </p>
                    </template>
                    <p v-else-if="!error" class="mt-3 text-sm text-muted">
                        {{
                            lot || generating
                                ? 'AI-ul alege fragmentele.'
                                : 'Se încarcă lotul…'
                        }}
                    </p>
                    <p
                        v-if="error && !unavailable"
                        class="mt-3 text-sm text-fan"
                    >
                        {{ error }}
                    </p>
                </div>
                <slot v-if="!unavailable" />
            </div>
            <button
                v-if="error && !unavailable"
                type="button"
                class="mt-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-artist"
                :class="tonedButton"
                @click="refresh()"
            >
                Reîncarcă lotul
            </button>
        </div>

        <div v-if="batch && lot" :key="batch.batch_id" class="mt-8 space-y-8">
            <section
                v-for="fragment in lot.fragments"
                :key="fragment.id"
                :aria-labelledby="`fragment-${fragment.id}`"
            >
                <div class="mb-4 space-y-1">
                    <h2
                        :id="`fragment-${fragment.id}`"
                        class="font-display text-2xl font-bold"
                    >
                        {{ fragment.kind === 'refren' ? 'Refren' : 'Vers' }}
                        <span class="text-base text-ai tabular-nums">
                            {{ time(fragment.start) }}–{{ time(fragment.end) }}
                        </span>
                    </h2>
                    <p class="text-sm break-words text-muted">
                        {{ fragment.reason }}
                    </p>
                    <p class="text-sm break-words text-muted">
                        <span class="font-bold text-fan"
                            >Ce filmează fanul</span
                        >
                        · {{ fragment.fan_prompt }}
                    </p>
                </div>
                <div class="grid items-start gap-4 md:grid-cols-3">
                    <VariantCard
                        v-for="variant in lot.variants.filter(
                            (item) => item.fragment_id === fragment.id,
                        )"
                        :key="variant.id"
                        :variant="variant"
                        :toned-button="tonedButton"
                        :poll-tick="pollTick"
                        @play="play"
                        @refresh="refresh(true)"
                        @approved="applyApproval"
                        @correction-pending="
                            setCorrectionPending(variant.id, $event)
                        "
                    />
                </div>
            </section>
        </div>
    </section>
</template>
