import { createInertiaApp, router } from '@inertiajs/vue3';

const appName = import.meta.env.VITE_APP_NAME || 'Seed';

if (typeof document !== 'undefined') {
    const root = document.documentElement;
    const studioPages = root.dataset.studioPages?.split(' ') ?? [];
    const publicFonts =
        document.querySelector<HTMLScriptElement>('#seed-public-fonts');

    router.on('navigate', ({ detail: { page } }) => {
        const isStudio = studioPages.includes(page.component);

        root.classList.toggle('palette-festival', page.component === 'Welcome');
        root.classList.toggle('theme-studio', isStudio);
        root.classList.toggle('theme-festival', page.component === 'kit/Live');

        if (!isStudio && publicFonts?.isConnected) {
            publicFonts.insertAdjacentHTML(
                'beforebegin',
                JSON.parse(publicFonts.textContent ?? '""'),
            );
            publicFonts.remove();
        }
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
