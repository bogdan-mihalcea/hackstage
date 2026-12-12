<script setup lang="ts">
import { Link } from '@inertiajs/vue3';

defineProps<{ songTitle?: string }>();
</script>

<template>
    <header
        class="sticky top-0 z-30 border-b border-white/10 bg-night/85 backdrop-blur-xl"
    >
        <div
            class="studio-shell grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 py-1.5 sm:gap-x-5"
        >
            <nav
                class="flex min-w-0 items-center gap-2 sm:gap-4"
                aria-label="Navigare în studio"
            >
                <Link
                    href="/"
                    class="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md font-display text-xl font-extrabold tracking-tight"
                    aria-label="Seed, acasă"
                >
                    <svg viewBox="0 0 32 32" aria-hidden="true" class="size-7">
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
                <span
                    class="h-6 w-px shrink-0 bg-white/15"
                    aria-hidden="true"
                />
                <Link
                    v-if="songTitle"
                    href="/studio"
                    class="inline-flex min-h-11 shrink-0 items-center rounded-lg px-1 text-sm font-semibold text-muted transition-colors hover:bg-raised hover:text-artist sm:px-2"
                >
                    Studio
                </Link>
                <template v-if="songTitle">
                    <span class="shrink-0 text-muted/70" aria-hidden="true"
                        >›</span
                    >
                    <span
                        class="min-w-0 truncate text-sm font-semibold text-ink"
                        :title="songTitle"
                        aria-current="page"
                        >{{ songTitle }}</span
                    >
                </template>
                <span
                    v-else
                    class="rounded-full border border-artist/25 bg-artist/8 px-3 py-1 text-sm font-semibold text-artist"
                    aria-current="page"
                    >Studio</span
                >
            </nav>
            <slot />
        </div>
    </header>
</template>
