<script setup lang="ts">
import { useForm } from '@inertiajs/vue3';
import { nextTick, ref, useId } from 'vue';

const props = defineProps<{
    songId: number;
    title: string;
    compact?: boolean;
}>();
const form = useForm<{ delete_song?: string }>({});
const open = ref(false);
const trigger = ref<HTMLButtonElement>();
const cancel = ref<HTMLButtonElement>();
const confirmationId = useId();
const button =
    'inline-flex min-h-11 items-center justify-center rounded-xl px-3 text-sm font-semibold transition-colors disabled:opacity-50';

async function show() {
    open.value = true;
    await nextTick();
    cancel.value?.focus();
}

async function close() {
    if (form.processing) {
        return;
    }
    open.value = false;
    form.clearErrors();
    await nextTick();
    trigger.value?.focus();
}

function destroy() {
    form.delete(`/songs/${props.songId}`, {
        errorBag: 'deleteSong',
        preserveScroll: true,
        onError: () => void nextTick(() => cancel.value?.focus()),
    });
}
</script>

<template>
    <button
        v-if="!open"
        ref="trigger"
        type="button"
        :class="[
            button,
            compact ? 'mt-2 mr-2 size-11 self-start px-0' : 'px-2 sm:px-3',
        ]"
        class="text-muted hover:bg-red-400/10 hover:text-red-200"
        :aria-label="`Șterge piesa „${title}”`"
        :title="compact ? 'Șterge piesa' : undefined"
        @click="show"
    >
        <svg
            v-if="compact"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            class="size-5"
        >
            <path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" />
        </svg>
        <template v-else>Șterge piesa</template>
    </button>
    <div
        v-else
        role="group"
        :aria-labelledby="confirmationId"
        class="col-span-full min-w-0 rounded-xl border border-red-300/30 bg-night p-3 shadow-lg"
        :class="compact ? 'mx-3 mb-3' : 'mb-2 w-full max-w-sm justify-self-end'"
        @keydown.esc.stop.prevent="close"
    >
        <p :id="confirmationId" class="text-sm break-words">
            Ștergi „{{ title }}”? Se șterg și clipurile ei. Nu se poate anula.
        </p>
        <p
            v-if="form.errors.delete_song"
            class="mt-2 text-sm text-red-200"
            role="alert"
        >
            {{ form.errors.delete_song }}
        </p>
        <div class="mt-2 flex flex-wrap gap-2">
            <button
                type="button"
                :class="button"
                class="bg-red-200 text-night hover:bg-red-100"
                :disabled="form.processing"
                @click="destroy"
            >
                {{ form.processing ? 'Se șterge…' : 'Șterge piesa' }}
            </button>
            <button
                ref="cancel"
                type="button"
                :class="button"
                class="border border-line bg-surface hover:bg-raised"
                :disabled="form.processing"
                @click="close"
            >
                Renunță
            </button>
        </div>
    </div>
</template>
