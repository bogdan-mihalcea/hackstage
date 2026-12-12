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
    <div class="flex min-w-0 items-center rounded-xl bg-(--fill)">
        <div
            class="studio-control relative flex min-w-0 flex-1 items-center gap-2 rounded-xl px-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-ink"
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
            <span class="studio-tag shrink-0" aria-hidden="true">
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
            class="studio-icon-control grid shrink-0 place-items-center rounded-full text-xl text-muted transition-colors hover:bg-raised hover:text-ink"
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
