<script setup lang="ts">
import { Head } from '@inertiajs/vue3';

defineProps<{ token: string; fromQr: boolean }>();
</script>

<template>
    <Head title="Kitul fanului" />
    <main class="mx-auto max-w-lg px-5 py-10">
        <h1 class="text-4xl font-extrabold">Kitul fanului</h1>
    </main>
</template>
