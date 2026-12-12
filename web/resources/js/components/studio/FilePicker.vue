<script setup lang="ts">
import { ref } from 'vue';

defineProps<{
    id: string;
    accept: string;
    selection?: string;
    hintId: string;
    multiple?: boolean;
    required?: boolean;
}>();
const emit = defineEmits<{ change: [Event]; clear: [] }>();
const input = ref<HTMLInputElement>();

function clear() {
    if (input.value) {
        input.value.value = '';
        input.value.focus();
    }
    emit('clear');
}
</script>

<template>
    <div
        class="flex min-w-0 items-center rounded-xl border border-dashed border-ai/35 bg-night/65 transition-colors hover:border-artist/50"
    >
        <div
            class="relative flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl px-2 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-artist"
        >
            <input
                :id="id"
                ref="input"
                type="file"
                :accept="accept"
                :aria-describedby="hintId"
                :multiple="multiple"
                :required="required"
                class="absolute inset-0 z-10 size-full cursor-pointer opacity-0"
                @change="emit('change', $event)"
            />
            <span
                class="shrink-0 rounded-lg bg-artist/12 px-2 py-1 text-[13px] font-bold text-artist"
                aria-hidden="true"
            >
                {{ multiple ? 'Alege fișiere' : 'Alege fișier' }}
            </span>
            <span
                class="truncate text-[13px] text-muted"
                :title="selection"
                aria-live="polite"
            >
                {{
                    selection ||
                    (multiple ? 'Niciun fișier' : 'Niciun fișier ales')
                }}
            </span>
        </div>
        <button
            v-if="selection"
            type="button"
            class="grid size-11 shrink-0 place-items-center rounded-xl border-l border-line text-xl text-muted transition-colors hover:bg-raised hover:text-ink"
            :aria-label="
                multiple
                    ? 'Elimină toate imaginile și filmările'
                    : `Elimină ${selection}`
            "
            @click="clear"
        >
            <span aria-hidden="true">×</span>
        </button>
    </div>
</template>
