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

export type Refusal = { mode: AiMode; summary: string; reasons: string[] };
export type CorrectionRequest = {
    instruction: string;
    base_version_id: number;
    request_id: string;
};
export type CorrectionReply = {
    status: 'in_lucru' | 'gata';
    version_id: number | null;
    rejected?: Refusal;
};
export type ApprovalReply = {
    variant_id: number;
    approved_version_id: number;
    kit: Kit;
};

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

export function newRequestId(): string {
    if (typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }

    // getRandomValues is available on the studio's local HTTP origin.
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) =>
        byte.toString(16).padStart(2, '0'),
    ).join('');
    return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

export async function postVariant<T>(
    variantId: number,
    action: 'approve' | 'correct',
    body: CorrectionRequest | { version_id: number },
    signal: AbortSignal,
): Promise<{ ok: true; data: T } | { ok: false; message?: string }> {
    const response = await fetch(`/api/variants/${variantId}/${action}`, {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal,
    });

    if (!response.ok) {
        const error: { message?: string } | null = await response
            .json()
            .catch(() => null);
        return { ok: false, message: error?.message };
    }

    return { ok: true, data: await response.json() };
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

            if (request.signal.aborted) {
                return;
            }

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

    function applyApproval(approval: ApprovalReply) {
        if (lot.value) {
            lot.value = {
                ...lot.value,
                variants: lot.value.variants.map((variant) =>
                    variant.id === approval.variant_id
                        ? {
                              ...variant,
                              status: 'aprobat',
                              approved_version_id: approval.approved_version_id,
                              kit: approval.kit,
                          }
                        : variant,
                ),
            };
        }
        void refresh(true);
    }

    return {
        lot,
        error,
        unavailable,
        visible,
        pending,
        refresh,
        applyApproval,
    };
}
