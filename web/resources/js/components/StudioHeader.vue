<script setup lang="ts">
import { Link, usePage } from '@inertiajs/vue3';
import { computed } from 'vue';

defineProps<{ songTitle?: string }>();

const page = usePage();
const sections = [
    { href: '/dashboard', label: 'Panou' },
    { href: '/artists', label: 'Artiști' },
    { href: '/studio', label: 'Piese' },
    { href: '/campaigns', label: 'Campanii' },
];
const current = computed(() => {
    if (page.component === 'Dashboard') return '/dashboard';
    if (page.component.startsWith('artists/')) return '/artists';
    if (page.component.startsWith('campaigns/')) return '/campaigns';
    return '/studio';
});
</script>

<template>
    <header
        class="sticky top-0 z-30 border-b border-(--color-green-line) bg-night"
    >
        <div
            class="studio-shell grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-0.5 py-1.5 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:gap-x-5"
        >
            <nav
                class="flex min-w-0 items-center gap-2 sm:gap-4"
                aria-label="Poziție în studio"
            >
                <Link
                    href="/dashboard"
                    class="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full font-display text-base font-black tracking-tight"
                    aria-label="Seed, Panou"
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
                    v-if="songTitle"
                    class="h-6 w-px shrink-0 bg-(--color-green-line)"
                    aria-hidden="true"
                />
                <Link
                    v-if="songTitle"
                    href="/studio"
                    class="studio-pill inline-flex min-h-11 shrink-0 items-center px-1 text-artist transition-colors hover:bg-raised sm:px-2"
                >
                    Studio
                </Link>
                <template v-if="songTitle">
                    <span class="shrink-0 text-muted" aria-hidden="true"
                        >›</span
                    >
                    <span
                        class="studio-label min-w-0 truncate text-sm text-ink"
                        :title="songTitle"
                        aria-current="page"
                        >{{ songTitle }}</span
                    >
                </template>
            </nav>
            <nav
                class="col-span-full row-start-2 flex min-w-0 items-center gap-1 overflow-x-auto sm:col-span-1 sm:col-start-2 sm:row-start-1"
                aria-label="Administrare"
            >
                <Link
                    v-for="section in sections"
                    :key="section.href"
                    :href="section.href"
                    :aria-current="
                        current === section.href ? 'page' : undefined
                    "
                    class="studio-pill inline-flex min-h-11 shrink-0 items-center px-3 transition-colors"
                    :class="
                        current === section.href
                            ? 'bg-artist text-on-artist'
                            : 'text-muted hover:bg-raised hover:text-ink'
                    "
                >
                    {{ section.label }}
                </Link>
            </nav>
            <slot />
        </div>
    </header>
</template>
