<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import Sticker from '@/components/Sticker.vue';
import KitShare from './KitShare.vue';
import { aiModeLabel, newRequestId, postVariant, rendering } from './useLot';
import type {
    ApprovalReply,
    CorrectionReply,
    CorrectionRequest,
    Refusal,
    Variant,
    Version,
} from './useLot';

const props = defineProps<{
    variant: Variant;
    tonedButton: string;
    pollTick: number;
}>();
const emit = defineEmits<{
    play: [player: HTMLVideoElement];
    refresh: [];
    approved: [approval: ApprovalReply];
    'correction-pending': [pending: boolean];
}>();

const formats = {
    pov: 'POV',
    mesaj: 'Mesaj',
    tranzitie: 'Tranziție',
};
const variantStatuses = {
    propus: { label: 'Propus', tone: 'border-ai/25 bg-ai/15 text-ai' },
    aprobat: {
        label: 'Aprobat',
        tone: 'border-artist/30 bg-artist/15 text-artist',
    },
    exclus: {
        label: 'Exclus',
        tone: 'border-red-300/30 bg-red-400/10 text-red-200',
    },
};
const renderStatuses = {
    in_coada: 'În coadă',
    randare: 'Se randează',
    gata: 'Clipul video nu este disponibil.',
    eroare: 'Randarea a eșuat',
};
const focus =
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-artist';
const button = computed(() => `${props.tonedButton} ${focus}`);
const latestReady = computed(() =>
    props.variant.versions.findLast((item) => item.render_status === 'gata'),
);
const selectedId = ref<number>();
const version = computed(
    () =>
        props.variant.versions.find((item) => item.id === selectedId.value) ??
        latestReady.value ??
        props.variant.versions.at(-1),
);
const approvedVersion = computed(() =>
    props.variant.versions.find(
        (item) => item.id === props.variant.approved_version_id,
    ),
);
const video = ref<HTMLVideoElement>();
const controller = new AbortController();

watch(
    () => version.value?.id,
    () => video.value?.pause(),
    { flush: 'sync' },
);

const correctionOpen = ref(false);
const correctionField = ref<HTMLTextAreaElement>();
const instruction = ref('');
const correctionError = ref('');
const refusal = ref<Refusal>();
const correctionNotice = ref('');
const postingCorrection = ref(false);
const awaitingReply = ref(false);
const correctionVersionId = ref<number>();
let attempt: CorrectionRequest | undefined;

watch(
    () => latestReady.value?.id,
    (id) => {
        // Keep the original base visible until an unacknowledged request is retried.
        if (id !== undefined && !attempt) {
            selectedId.value = id;
        }
    },
);

const correctionPending = computed(
    () =>
        postingCorrection.value ||
        awaitingReply.value ||
        correctionVersionId.value !== undefined,
);
watch(correctionPending, (pending) => emit('correction-pending', pending));
watch(
    () => props.pollTick,
    () => {
        if (awaitingReply.value && attempt) {
            void sendCorrection(attempt);
        }
    },
);

watch([() => props.variant.versions, correctionVersionId], ([versions, id]) => {
    const updated = versions.find((item) => item.id === id);
    if (!updated || rendering(updated)) {
        return;
    }

    selectedId.value =
        updated.render_status === 'gata' ? latestReady.value?.id : updated.id;
    correctionVersionId.value = undefined;
    correctionOpen.value = false;
    correctionNotice.value =
        updated.render_status === 'gata'
            ? `Versiunea v${updated.number} este gata.`
            : '';
});

async function openCorrection() {
    confirming.value = undefined;
    correctionNotice.value = '';
    correctionOpen.value = !correctionOpen.value;
    if (correctionOpen.value) {
        await nextTick();
        correctionField.value?.focus();
    }
}

function submitCorrection() {
    const text = instruction.value.trim();
    const baseId = version.value?.id;
    if (!text || baseId === undefined || correctionPending.value) {
        return;
    }

    if (attempt?.instruction !== text || attempt.base_version_id !== baseId) {
        attempt = {
            instruction: text,
            base_version_id: baseId,
            request_id: newRequestId(),
        };
    }
    selectedId.value = baseId;
    correctionError.value = '';
    refusal.value = undefined;
    void sendCorrection(attempt);
}

async function sendCorrection(request: CorrectionRequest) {
    if (postingCorrection.value) {
        return;
    }

    postingCorrection.value = true;
    const networkError = 'Nu am putut trimite corectura. Încearcă din nou.';
    try {
        const reply = await postVariant<CorrectionReply>(
            props.variant.id,
            'correct',
            request,
            controller.signal,
        );
        if (controller.signal.aborted) {
            return;
        }

        if (!reply.ok) {
            awaitingReply.value = false;
            correctionError.value = reply.message ?? networkError;
            if (reply.message) {
                attempt = undefined;
            }
            return;
        }

        awaitingReply.value = reply.data.status === 'in_lucru';
        if (awaitingReply.value) {
            return;
        }

        attempt = undefined;
        if (reply.data.rejected) {
            refusal.value = reply.data.rejected;
        } else if (reply.data.version_id !== null) {
            correctionVersionId.value = reply.data.version_id;
            instruction.value = '';
            emit('refresh');
        } else {
            correctionError.value = networkError;
            attempt = request;
        }
    } catch {
        awaitingReply.value = false;
        if (!controller.signal.aborted) {
            correctionError.value = networkError;
        }
    } finally {
        postingCorrection.value = false;
    }
}

const confirming = ref<Version>();
const confirmButton = ref<HTMLButtonElement>();
const approving = ref(false);
const approvalError = ref('');

async function confirmApproval(item: Version) {
    correctionOpen.value = false;
    approvalError.value = '';
    confirming.value = item;
    await nextTick();
    confirmButton.value?.focus();
}

function selectVersion(item: Version) {
    if (item.id === version.value?.id) {
        return;
    }

    selectedId.value = item.id;
    correctionOpen.value = false;
    correctionError.value = '';
    refusal.value = undefined;
    confirming.value = undefined;
    approvalError.value = '';
    correctionNotice.value = '';
}

async function approve() {
    if (!confirming.value || approving.value) {
        return;
    }

    approving.value = true;
    approvalError.value = '';
    const error = 'Nu am putut aproba versiunea. Încearcă din nou.';
    try {
        const reply = await postVariant<ApprovalReply>(
            props.variant.id,
            'approve',
            { version_id: confirming.value.id },
            controller.signal,
        );
        if (controller.signal.aborted) {
            return;
        }

        if (reply.ok) {
            confirming.value = undefined;
            emit('approved', reply.data);
        } else {
            approvalError.value = reply.message ?? error;
        }
    } catch {
        if (!controller.signal.aborted) {
            approvalError.value = error;
        }
    } finally {
        approving.value = false;
    }
}

onBeforeUnmount(() => {
    controller.abort();
    video.value?.pause();
    emit('correction-pending', false);
});

function play(event: Event) {
    if (event.currentTarget instanceof HTMLVideoElement) {
        emit('play', event.currentTarget);
    }
}
</script>

<template>
    <article
        v-if="version"
        class="min-w-0 studio-enter studio-panel p-4"
        :class="variant.status === 'aprobat' ? 'studio-approved' : undefined"
        :aria-labelledby="`variant-${variant.id}`"
    >
        <div class="flex min-h-8 flex-wrap items-center justify-between gap-2">
            <h4 :id="`variant-${variant.id}`" class="font-display">
                <Sticker tone="ai" :tilt="variant.format === 'mesaj' ? 3 : -4">
                    {{ formats[variant.format] }}
                </Sticker>
            </h4>
            <span
                class="rounded-full border px-2.5 py-0.5 text-[13px] leading-5 font-bold"
                :class="variantStatuses[variant.status].tone"
                aria-live="polite"
            >
                {{ variantStatuses[variant.status].label }}
            </span>
        </div>

        <div
            v-if="variant.versions.length > 1"
            class="mt-3 flex flex-wrap gap-1.5"
            role="group"
            aria-label="Versiunile clipului"
        >
            <button
                v-for="item in variant.versions"
                :key="item.id"
                type="button"
                class="min-h-11 min-w-11 rounded-lg px-2 text-sm font-bold disabled:opacity-50"
                :class="[
                    focus,
                    item.id === version.id
                        ? 'bg-artist/10 text-artist'
                        : 'bg-raised text-muted hover:text-ink',
                ]"
                :aria-pressed="item.id === version.id"
                :disabled="correctionPending || approving"
                @click="selectVersion(item)"
            >
                v{{ item.number }}
            </button>
        </div>

        <div
            class="mt-4 rounded-2xl bg-linear-to-b from-night/80 via-ai/10 to-night/80 px-2 py-3"
        >
            <div
                class="mx-auto aspect-[9/16] w-full max-w-[14rem] overflow-hidden rounded-xl border border-white/15 bg-night shadow-lg shadow-black/55"
            >
                <video
                    v-if="version.render_status === 'gata' && version.video_url"
                    :key="version.id"
                    ref="video"
                    :src="version.video_url"
                    :poster="version.poster_url ?? undefined"
                    :aria-label="`${formats[variant.format]} · v${version.number}`"
                    class="h-full w-full object-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-artist"
                    controls
                    playsinline
                    preload="none"
                    @play="play"
                ></video>
                <div
                    v-else
                    class="grid h-full place-content-center gap-2 p-4 text-center text-sm wrap-anywhere"
                    :class="rendering(version) ? 'text-muted' : 'text-red-200'"
                    aria-live="polite"
                >
                    <p class="font-semibold">
                        {{ renderStatuses[version.render_status] }}
                    </p>
                    <p v-if="version.message">{{ version.message }}</p>
                </div>
            </div>
        </div>

        <p
            class="mt-3 inline-flex w-fit max-w-full items-start gap-1.5 rounded-lg border border-ai/20 bg-ai/10 px-2.5 py-1 text-[13px] font-semibold text-ai"
        >
            <span aria-hidden="true">✦</span>
            {{ version.plan.ai_label || 'Montaj asistat de AI' }}
        </p>
        <p
            v-if="version.render_ms !== null"
            class="mt-1.5 text-[13px] text-muted"
        >
            Randat în {{ (version.render_ms / 1000).toLocaleString('ro-RO') }} s
        </p>

        <div
            v-if="version.changes"
            class="mt-4 space-y-2 rounded-xl border border-ai/20 bg-ai/8 p-3 text-sm break-words"
        >
            <h4 class="font-bold text-ai">Ce am înțeles</h4>
            <p>{{ version.changes.summary }}</p>
            <ul
                v-if="version.changes.changed.length"
                class="list-disc space-y-1 pl-4"
            >
                <li
                    v-for="(item, index) in version.changes.changed"
                    :key="index"
                >
                    {{ item }}
                </li>
            </ul>
            <details v-if="version.changes.kept.length" class="text-muted">
                <summary
                    class="min-h-11 cursor-pointer content-center rounded font-semibold"
                    :class="focus"
                >
                    Am păstrat {{ version.changes.kept.length }}
                    {{
                        version.changes.kept.length === 1
                            ? 'element'
                            : 'elemente'
                    }}
                </summary>
                <ul class="list-disc space-y-1 pl-4">
                    <li
                        v-for="(item, index) in version.changes.kept"
                        :key="index"
                    >
                        {{ item }}
                    </li>
                </ul>
            </details>
            <div v-if="version.changes.rejected.length" class="text-red-200">
                <p class="font-bold">Ce nu s-a putut aplica</p>
                <ul class="mt-1 list-disc space-y-1 pl-4">
                    <li
                        v-for="(item, index) in version.changes.rejected"
                        :key="index"
                    >
                        {{ item }}
                    </li>
                </ul>
            </div>
            <p class="text-xs font-semibold text-ai">
                {{ aiModeLabel(version.changes.mode) }}
            </p>
        </div>

        <div
            v-if="version.render_status === 'gata'"
            class="mt-4 flex flex-wrap gap-2"
        >
            <button
                type="button"
                :class="button"
                :aria-expanded="correctionOpen"
                :aria-controls="
                    correctionOpen ? `correction-${variant.id}` : undefined
                "
                :disabled="correctionPending || approving"
                @click="openCorrection"
            >
                Corectează
            </button>
            <button
                v-if="version.id !== variant.approved_version_id && !confirming"
                type="button"
                class="studio-primary"
                :class="focus"
                :disabled="correctionPending || approving"
                @click="confirmApproval(version)"
            >
                Aprobă versiunea
            </button>
        </div>

        <form
            v-if="correctionOpen"
            :id="`correction-${variant.id}`"
            class="mt-4 border-t border-line pt-4"
            @submit.prevent="submitCorrection"
        >
            <fieldset :disabled="correctionPending" class="min-w-0 space-y-3">
                <div>
                    <label
                        :for="`instruction-${variant.id}`"
                        class="text-sm font-bold"
                    >
                        Spune ce schimbăm
                    </label>
                    <textarea
                        :id="`instruction-${variant.id}`"
                        ref="correctionField"
                        v-model="instruction"
                        class="mt-1 block min-h-24 w-full min-w-0 rounded-xl border border-white/15 bg-night/75 p-3 text-base text-ink disabled:opacity-50 sm:text-sm"
                        :class="focus"
                        maxlength="500"
                        required
                    ></textarea>
                </div>
                <div
                    class="flex flex-wrap gap-2"
                    role="group"
                    aria-label="Sugestii de corectură"
                >
                    <button
                        v-for="(suggestion, index) in version.suggestions"
                        :key="index"
                        type="button"
                        :class="button"
                        class="max-w-full px-3 text-left text-xs break-words"
                        @click="instruction = suggestion"
                    >
                        {{ suggestion }}
                    </button>
                </div>
                <button
                    type="submit"
                    :class="button"
                    :disabled="!instruction.trim()"
                >
                    Trimite corectura
                </button>
            </fieldset>
            <div class="text-sm break-words text-red-200" aria-live="polite">
                <p v-if="correctionError" class="mt-2">{{ correctionError }}</p>
                <div v-if="refusal" class="mt-2 space-y-1">
                    <p class="font-bold">{{ refusal.summary }}</p>
                    <ul class="list-disc pl-4">
                        <li
                            v-for="(reason, index) in refusal.reasons"
                            :key="index"
                        >
                            {{ reason }}
                        </li>
                    </ul>
                    <p class="text-xs font-semibold text-ai">
                        {{ aiModeLabel(refusal.mode) }}
                    </p>
                </div>
            </div>
        </form>

        <div class="text-sm text-muted" aria-live="polite">
            <p v-if="correctionPending" class="mt-2">Aplic corectura…</p>
            <p v-else-if="correctionNotice" class="sr-only">
                {{ correctionNotice }}
            </p>
        </div>

        <div
            v-if="confirming"
            class="mt-4 space-y-2 rounded-xl border border-artist/25 bg-artist/8 p-3 text-sm"
        >
            <p>
                Aprobi v{{ confirming.number }}? Fanii primesc kitul acestui
                clip.
            </p>
            <div class="flex flex-wrap gap-2">
                <button
                    ref="confirmButton"
                    type="button"
                    class="studio-primary"
                    :class="focus"
                    :disabled="approving"
                    @click="approve"
                >
                    Aprobă
                </button>
                <button
                    type="button"
                    :class="button"
                    :disabled="approving"
                    @click="confirming = undefined"
                >
                    Renunță
                </button>
            </div>
            <div aria-live="polite">
                <p v-if="approving" class="text-muted">Pregătesc kitul…</p>
                <p v-if="approvalError" class="text-red-200">
                    {{ approvalError }}
                </p>
            </div>
        </div>

        <KitShare
            v-if="variant.kit && approvedVersion"
            :url="variant.kit.url"
            :version-number="approvedVersion.number"
            :toned-button="button"
        />
        <p v-if="variant.corrections_count > 0" class="mt-3 text-xs text-muted">
            {{ variant.corrections_count }}
            {{ variant.corrections_count === 1 ? 'corectură' : 'corecturi' }}
            <template v-if="variant.correction_seconds !== null">
                · {{ variant.correction_seconds }} s de la prima corectură la
                aprobare
            </template>
        </p>
    </article>
</template>

<style scoped>
.studio-approved {
    border-color: rgb(200 247 58 / 0.53);
    box-shadow: 0 0 26px rgb(200 247 58 / 0.15);
}
</style>
