import { createInertiaApp, router } from '@inertiajs/vue3';

const appName = import.meta.env.VITE_APP_NAME || 'Seed';

if (typeof document !== 'undefined') {
    const root = document.documentElement;
    const festivalPages = root.dataset.festivalPages?.split(' ') ?? [];

    router.on('navigate', ({ detail: { page } }) => {
        root.classList.toggle('palette-festival', page.component === 'Welcome');
        root.classList.toggle(
            'theme-festival',
            festivalPages.includes(page.component),
        );
    });
}

void createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    withApp: (app) => {
        app.directive('focus', {
            mounted: (el: HTMLElement, shouldFocus) => {
                if (shouldFocus.value !== false) {
                    el.focus();
                }
            },
        });
    },
    progress: {
        color: 'var(--color-artist)',
    },
});
