<script setup lang="ts">
import { Link } from '@inertiajs/vue3';

defineProps<{ backToStudio?: boolean }>();
</script>

<template>
    <header
        class="mx-auto flex min-h-17 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6"
    >
        <Link
            href="/"
            class="inline-flex min-h-11 items-center gap-2 font-display text-2xl font-extrabold tracking-tight"
            aria-label="Seed, acasă"
        >
            <svg viewBox="0 0 32 32" aria-hidden="true" class="size-8">
                <rect
                    width="32"
                    height="32"
                    rx="9"
                    fill="var(--color-artist)"
                />
                <path
                    d="M16 24V14m0 4c-5.3 0-7.5-3-7.5-7.2 4.6-.2 7.5 2 7.5 7.2Zm0-2.5c0-4.8 2.4-7.6 7.4-8-0.1 4.8-2.3 7.7-7.4 8Z"
                    fill="var(--color-on-artist)"
                    stroke="var(--color-on-artist)"
                    stroke-width="1.7"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                />
            </svg>
            Seed
        </Link>
        <Link
            v-if="backToStudio"
            href="/studio"
            class="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm font-semibold text-muted hover:bg-surface hover:text-ink"
        >
            Înapoi la studio
        </Link>
    </header>
</template>
