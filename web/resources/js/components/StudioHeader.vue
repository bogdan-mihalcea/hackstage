<script setup lang="ts">
import { Link, usePage } from '@inertiajs/vue3';
import { computed } from 'vue';

defineProps<{ songTitle?: string }>();

const page = usePage();
const sections = [
    {
        href: '/dashboard',
        label: 'Panou',
        icon: 'M4 13h7V4H4z M13 20h7V11h-7z M13 4h7v4h-7z M4 16h7v4H4z',
    },
    {
        href: '/artists',
        label: 'Artiști',
        icon: 'M15 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1 M21 20v-1a4 4 0 0 0-3-3.9 M9 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7 M16 4.2a3.5 3.5 0 0 1 0 6.6',
    },
    {
        href: '/studio',
        label: 'Piese',
        icon: 'M9 17V6l11-2v11 M9 17c0 1.4-1.3 2.5-3 2.5S3 18.4 3 17s1.3-2.5 3-2.5S9 15.6 9 17 M20 15c0 1.4-1.3 2.5-3 2.5s-3-1.1-3-2.5 1.3-2.5 3-2.5 3 1.1 3 2.5',
    },
    {
        href: '/campaigns',
        label: 'Campanii',
        icon: 'M4 10v5h5l10 4V6L9 10H4z M8 15l2 5h3l-2-4 M22 11v3',
    },
];
const current = computed(() => {
    if (page.component === 'Dashboard') return '/dashboard';
    if (page.component.startsWith('artists/')) return '/artists';
    if (page.component.startsWith('campaigns/')) return '/campaigns';
    return '/studio';
});
</script>

<template>
    <header class="studio-toolbar">
        <div class="toolbar-content studio-shell">
            <nav
                class="flex min-w-0 items-center gap-1.5 sm:gap-3"
                aria-label="Poziție în studio"
            >
                <Link
                    href="/dashboard"
                    class="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg text-[17px] font-semibold"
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
                    class="h-5 w-px shrink-0 bg-line"
                    aria-hidden="true"
                />
                <Link
                    v-if="songTitle"
                    href="/studio"
                    class="inline-flex min-h-11 shrink-0 items-center rounded-lg px-1 text-muted hover:text-ink"
                >
                    Studio
                </Link>
                <template v-if="songTitle">
                    <span class="shrink-0 text-muted" aria-hidden="true"
                        >›</span
                    >
                    <span
                        class="min-w-0 truncate font-medium"
                        :title="songTitle"
                        aria-current="page"
                        >{{ songTitle }}</span
                    >
                </template>
            </nav>
            <nav class="studio-navigation" aria-label="Administrare">
                <Link
                    v-for="section in sections"
                    :key="section.href"
                    :href="section.href"
                    :aria-current="
                        current === section.href ? 'page' : undefined
                    "
                    class="studio-nav-link"
                >
                    <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="1.75"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                    >
                        <path :d="section.icon" />
                    </svg>
                    {{ section.label }}
                </Link>
            </nav>
            <div v-if="$slots.default" class="justify-self-end">
                <slot />
            </div>
        </div>
    </header>
</template>

<style scoped>
.studio-toolbar {
    --toolbar-background: var(--color-night);

    position: sticky;
    z-index: 30;
    top: 0;
    border-bottom: 1px solid var(--color-line);
}

.studio-toolbar::before {
    position: absolute;
    z-index: -1;
    inset: 0;
    background: var(--toolbar-background);
    content: '';
}

.toolbar-content {
    display: grid;
    min-height: 51px;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.5rem;
}

.studio-navigation {
    display: flex;
    align-items: center;
    gap: 0.25rem;
}

.studio-nav-link {
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 999px;
    color: var(--color-muted);
    transition:
        color 150ms ease,
        background-color 150ms ease;
}

.studio-nav-link svg {
    display: none;
    width: 24px;
    height: 24px;
}

.studio-nav-link:hover,
.studio-nav-link[aria-current='page'] {
    color: var(--color-ink);
}

.studio-nav-link[aria-current='page'] {
    font-weight: 600;
}

@media (width >= 900px) {
    .toolbar-content {
        grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
        gap: 1rem;
    }

    .studio-nav-link {
        min-height: 36px;
        padding-inline: 0.875rem;
    }

    .studio-nav-link[aria-current='page'] {
        background: var(--fill);
    }
}

@media (width < 900px) {
    .studio-navigation {
        position: fixed;
        inset-inline: 0;
        bottom: calc(env(safe-area-inset-bottom) + 8px);
        width: min(92vw, 360px);
        margin-inline: auto;
        padding: 4px;
        border: 1px solid var(--color-line);
        border-radius: 28px;
        background: var(--toolbar-background);
    }

    .studio-nav-link {
        min-width: 44px;
        min-height: 44px;
        flex: 1;
        flex-direction: column;
        gap: 2px;
        font-size: 0.6875rem;
        line-height: 0.8125rem;
    }

    .studio-nav-link svg {
        display: block;
    }

    .studio-nav-link[aria-current='page'] {
        color: var(--color-artist);
    }
}

@supports (backdrop-filter: blur(20px)) {
    @media (prefers-reduced-transparency: no-preference) {
        .studio-toolbar {
            --toolbar-background: color-mix(
                in srgb,
                var(--color-night) 72%,
                transparent
            );
        }

        .studio-toolbar::before {
            backdrop-filter: saturate(180%) blur(20px);
        }

        @media (width < 900px) {
            .studio-navigation {
                backdrop-filter: saturate(180%) blur(20px);
            }
        }
    }
}
</style>
