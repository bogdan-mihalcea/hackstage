<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
</script>

<template>
    <Head title="Studioul artistului" />
    <main class="mx-auto max-w-6xl px-5 py-16">
        <p class="text-sm font-semibold tracking-widest text-muted">
            BACKSTAGE · STUDIOUL ARTISTULUI
        </p>
        <h1 class="mt-4 text-5xl font-extrabold">
            Din piesă, <span class="text-ai">clipuri.</span> Din fani,
            <span class="text-fan">distribuție.</span>
        </h1>
        <p class="mt-6 text-muted">Studioul se construiește acum.</p>
        <Link
            href="/"
            class="mt-8 inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-6 font-semibold"
        >
            Înapoi la prima pagină
        </Link>
    </main>
</template>
