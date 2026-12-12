<script setup lang="ts">
import type { InertiaForm } from '@inertiajs/vue3';
import { useId } from 'vue';
import type { ArtistInput } from './roster';

const props = defineProps<{
    form: InertiaForm<ArtistInput>;
    editing?: boolean;
}>();
const id = useId();
const fields = [
    { key: 'name', label: 'Nume', max: 255 },
    { key: 'genre', label: 'Gen muzical', max: 60 },
    { key: 'note', label: 'Notă', max: 500 },
] as const;
</script>

<template>
    <div v-for="{ key, label, max } in fields" :key="key" class="min-w-0">
        <label :for="`${id}-${key}`" class="mb-1.5 block">
            {{ label }}
        </label>
        <component
            :is="key === 'note' ? 'textarea' : 'input'"
            :id="`${id}-${key}`"
            :name="key"
            :value="form[key]"
            :maxlength="max"
            :required="key === 'name'"
            :rows="key === 'note' ? 3 : undefined"
            class="block w-full min-w-0 py-2"
            :aria-invalid="!!form.errors[key]"
            :aria-describedby="
                [
                    editing && key === 'name' ? `${id}-rename-hint` : '',
                    form.errors[key] ? `${id}-${key}-error` : '',
                ]
                    .filter(Boolean)
                    .join(' ') || undefined
            "
            @input="props.form[key] = ($event.target as HTMLInputElement).value"
        />
        <p
            v-if="editing && key === 'name'"
            :id="`${id}-rename-hint`"
            class="studio-text-secondary mt-1"
        >
            Kiturile deja emise păstrează numele pe care l-au avut la emitere.
        </p>
        <p
            v-if="form.errors[key]"
            :id="`${id}-${key}-error`"
            role="alert"
            class="mt-1 text-(--color-danger)"
        >
            {{ form.errors[key] }}
        </p>
    </div>
</template>
