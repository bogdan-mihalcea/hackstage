<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { clockTime } from './song';
import { aiModeLabel, useLot } from './useLot';
import VariantCard from './VariantCard.vue';

const props = defineProps<{
    songId: number;
    generating: boolean;
    tonedButton: string;
}>();
const emit = defineEmits<{ 'kit-issued': [] }>();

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
        <div class="rounded-xl border border-line bg-surface p-4 sm:px-5">
            <div
                class="flex min-h-14 flex-wrap items-center justify-between gap-3"
            >
                <div aria-live="polite">
                    <h2 id="lot-heading" class="text-xl font-bold">
                        {{ unavailable ? error : title }}
                    </h2>
                    <template v-if="batch">
                        <div
                            class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1"
                        >
                            <p class="text-sm text-muted">
                                Lotul {{ batch.number }} · {{ ready }} din
                                {{ total }} clipuri randate
                            </p>
                            <p
                                class="rounded-full bg-ai/10 px-2.5 py-0.5 text-[13px] leading-5 font-semibold text-ai"
                            >
                                {{ aiModeLabel(batch.ai_mode) }}
                            </p>
                        </div>
                    </template>
                    <p v-else-if="!error" class="mt-1 text-sm text-muted">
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

        <div v-if="batch && lot" :key="batch.batch_id" class="mt-5 space-y-6">
            <section
                v-for="fragment in lot.fragments"
                :key="fragment.id"
                :aria-labelledby="`fragment-${fragment.id}`"
            >
                <div class="mb-3 space-y-1 border-b border-line pb-2.5">
                    <h3
                        :id="`fragment-${fragment.id}`"
                        class="flex flex-wrap items-center gap-2 text-lg font-bold"
                    >
                        {{ fragment.kind === 'refren' ? 'Refren' : 'Vers' }}
                        <span
                            class="rounded-full bg-ai/10 px-2.5 py-0.5 font-sans text-[13px] leading-5 font-semibold text-ai tabular-nums"
                        >
                            {{ clockTime(fragment.start) }}–{{
                                clockTime(fragment.end)
                            }}
                        </span>
                    </h3>
                    <p class="max-w-prose text-sm wrap-break-word text-muted">
                        {{ fragment.reason }}
                    </p>
                    <p class="max-w-prose text-sm wrap-break-word text-muted">
                        <span class="font-bold text-fan"
                            >Ce filmează fanul</span
                        >
                        · {{ fragment.fan_prompt }}
                    </p>
                </div>
                <div class="grid items-start gap-3 md:grid-cols-3">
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
                        @approved="
                            applyApproval($event);
                            emit('kit-issued');
                        "
                        @correction-pending="
                            setCorrectionPending(variant.id, $event)
                        "
                    />
                </div>
            </section>
        </div>
    </section>
</template>
