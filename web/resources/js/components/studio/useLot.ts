import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';

export type AiMode = 'codex' | 'simulat';

export type Changes = {
    mode: AiMode;
    summary: string;
    changed: string[];
    kept: string[];
    rejected: string[];
};

export type Version = {
    id: number;
    number: number;
    render_status: 'in_coada' | 'randare' | 'gata' | 'eroare';
    render_ms: number | null;
    video_url: string | null;
    poster_url: string | null;
    message: string | null;
    changes: Changes | null;
    plan: { ai_label: string };
    suggestions: string[];
};

export type Kit = { token: string; url: string };

export type Variant = {
    id: number;
    fragment_id: number;
    format: 'pov' | 'mesaj' | 'tranzitie';
    status: 'propus' | 'aprobat' | 'exclus';
    approved_version_id: number | null;
    corrections_count: number;
    correction_seconds: number | null;
    kit: Kit | null;
    versions: Version[];
};

type Fragment = {
    id: number;
    kind: 'vers' | 'refren';
    start: number;
    end: number;
    reason: string;
    fan_prompt: string;
};

type Lot = {
    song: { status: string };
    batch: { batch_id: number; number: number; ai_mode: AiMode } | null;
    fragments: Fragment[];
    variants: Variant[];
};

export function rendering(version: Version): boolean {
    return ['in_coada', 'randare'].includes(version.render_status);
}

export function aiModeLabel(mode: AiMode): string {
    return mode === 'simulat' ? 'AI simulat' : 'Montaj asistat de AI';
}

export function useLot(songId: number, generating: () => boolean) {
    const lot = shallowRef<Lot>();
    const error = ref('');
    const unavailable = ref(false);
    const visible = ref(false);
    let active: AbortController | undefined;

    const pending = computed(
        () =>
            generating() ||
            lot.value?.song.status === 'analiza' ||
            lot.value?.variants.some((variant) =>
                variant.versions.some(rendering),
            ),
    );

    async function refresh(replace = false) {
        if (!visible.value || (active && !replace)) {
            return;
        }

        active?.abort();
        const request = new AbortController();
        active = request;

        try {
            const response = await fetch(`/api/songs/${songId}/lot`, {
                headers: { Accept: 'application/json' },
                cache: 'no-store',
                signal: request.signal,
            });

            if (response.status === 404) {
                unavailable.value = true;
                lot.value = undefined;
                error.value = 'Lotul nu este disponibil.';
                return;
            }

            if (!response.ok) {
                throw new Error();
            }

            const result: Lot = await response.json();
            if (!request.signal.aborted) {
                unavailable.value = false;
                lot.value = result;
                error.value = '';
            }
        } catch {
            if (!request.signal.aborted) {
                error.value = 'Nu am putut încărca lotul.';
            }
        } finally {
            if (active === request) {
                active = undefined;
            }
        }
    }

    function syncVisibility() {
        visible.value = !document.hidden;
        if (visible.value) {
            void refresh();
        } else {
            active?.abort();
            active = undefined;
        }
    }

    watch(generating, (running) => {
        if (running) {
            lot.value = undefined;
        }
        void refresh(true);
    });

    onMounted(() => {
        document.addEventListener('visibilitychange', syncVisibility);
        syncVisibility();
    });

    onUnmounted(() => {
        document.removeEventListener('visibilitychange', syncVisibility);
        active?.abort();
    });

    return { lot, error, unavailable, visible, pending, refresh };
}
