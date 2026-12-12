<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
</script>

<template>
    <Head title="Lansezi o piesă. Primești clipuri." />
    <main class="mx-auto max-w-6xl px-5 py-16">
        <h1 class="text-5xl font-extrabold">
            Lansezi o piesă. Primești
            <span class="text-ai">clipuri.</span>
            <span class="text-fan">Fanii</span> fac restul.
        </h1>
        <Link
            href="/studio"
            class="mt-8 inline-flex min-h-11 items-center rounded-full bg-artist px-6 font-semibold text-on-artist"
        >
            Încearcă piesa demo
        </Link>
    </main>
</template>
