import type { CameraLyric } from '@/components/kit/browserCamera';

export type Kit = {
    title: string;
    artist: string;
    fan_prompt: string;
    limits: { min_seconds: number; max_seconds: number };
    audio_url: string | null;
    lyrics?: CameraLyric[];
    clip: { video_url: string | null; poster_url: string | null };
    campaign: Campaign | null;
};

export type Campaign = {
    id: number;
    partner_name: string;
    title: string;
    reward: string;
    rules: string | null;
    hashtag: string | null;
    ends_at: string | null;
    entry_open: boolean;
};

export type CampaignEntry = {
    code: string;
    status: 'trimisa' | 'verificata' | 'respinsa' | 'castigatoare';
    post_url: string;
    post: {
        author: string | null;
        title: string | null;
        thumbnail_url: string | null;
    };
    metrics: {
        views: number | null;
        likes: number | null;
        comments: number | null;
        shares: number | null;
        measured_at: string;
    } | null;
    tiktok_connected: boolean;
};

export type TikTokVideo = {
    id: string;
    title: string;
    cover_image_url: string | null;
    share_url: string | null;
    created_at: string | null;
    duration: number | null;
    views: number | null;
    likes: number | null;
    suggested: boolean;
};

export type EntrySubmission = { video_id: string } | { post_url: string };

export type ClipStatus = {
    status: 'in_coada' | 'randare' | 'gata' | 'eroare';
    message: string | null;
    warning: string | null;
    video_url: string | null;
    display_consent: boolean;
    tiktok: { display_name: string } | null;
    entry: CampaignEntry | null;
};

export type Upload = { file: File; durationMs: number; requestId: string };

export class KitApiError extends Error {
    constructor(
        public readonly status: number,
        message: string,
    ) {
        super(message);
    }
}

function responseError(status: number, body: unknown, fallback: string) {
    const message =
        typeof body === 'object' &&
        body !== null &&
        'message' in body &&
        typeof body.message === 'string'
            ? body.message
            : fallback;

    return new KitApiError(status, message);
}

export function kitApi(token: string, fanKey: string, signal: AbortSignal) {
    const kit = '/api/k/' + encodeURIComponent(token);
    const clip = (id: number) => '/api/fan-clips/' + id;
    const headers = { 'X-Fan-Key': fanKey, Accept: 'application/json' };

    async function request(
        url: string,
        method = 'GET',
        body?: Record<string, unknown>,
    ) {
        const response = await fetch(url, {
            method,
            body: body && JSON.stringify(body),
            signal,
            mode: 'same-origin',
            headers: body
                ? { ...headers, 'Content-Type': 'application/json' }
                : headers,
            cache: 'no-store',
        });
        if (!response.ok) {
            const body: unknown = await response.json().catch(() => null);
            throw responseError(
                response.status,
                body,
                'Nu am putut lua legătura cu Seed.',
            );
        }
        return response;
    }

    async function json<T>(
        url: string,
        method = 'GET',
        body?: Record<string, unknown>,
    ): Promise<T> {
        const response = await request(url, method, body);
        return (await response.json()) as T;
    }

    function upload(
        draft: Upload,
        progress: (percent: number) => void,
    ): Promise<{ fan_clip_id: number }> {
        return new Promise((resolve, reject) => {
            const form = new FormData();
            form.set('video', draft.file);
            form.set('duration_ms', String(draft.durationMs));
            form.set('audio_offset_ms', '0');
            form.set('source', 'fisier');
            form.set('request_id', draft.requestId);

            const xhr = new XMLHttpRequest();
            xhr.open('POST', kit + '/fan-clips');
            xhr.setRequestHeader('X-Fan-Key', fanKey);
            xhr.setRequestHeader('Accept', 'application/json');
            xhr.responseType = 'json';
            xhr.upload.onprogress = (event) => {
                if (event.lengthComputable) {
                    progress(Math.floor((event.loaded * 100) / event.total));
                }
            };
            const interrupted = () =>
                reject(new Error('Trimiterea s-a întrerupt.'));
            xhr.onerror = interrupted;
            xhr.onabort = interrupted;
            xhr.onload = () => {
                const body: unknown = xhr.response;
                if (
                    xhr.status >= 200 &&
                    xhr.status < 300 &&
                    typeof body === 'object' &&
                    body !== null &&
                    'fan_clip_id' in body &&
                    typeof body.fan_clip_id === 'number'
                ) {
                    resolve({ fan_clip_id: body.fan_clip_id });
                } else {
                    reject(
                        responseError(
                            xhr.status,
                            body,
                            'Trimiterea s-a întrerupt.',
                        ),
                    );
                }
            };
            const abort = () => xhr.abort();
            signal.addEventListener('abort', abort, { once: true });
            xhr.onloadend = () => signal.removeEventListener('abort', abort);
            xhr.send(form);
        });
    }

    return {
        open: (fromQr: boolean) =>
            json<Kit>(kit + '/open', 'POST', {
                entry: fromQr ? 'qr' : 'link',
                source: 'browser',
            }),
        upload,
        status: (id: number) => json<ClipStatus>(clip(id)),
        connectTikTok: (id: number) =>
            json<{ url: string }>(clip(id) + '/tiktok/connect', 'POST', {
                return: 'browser',
            }),
        tiktokVideos: (id: number) =>
            json<{ videos: TikTokVideo[] }>(clip(id) + '/tiktok/videos'),
        enterCampaign: (id: number, entry: EntrySubmission) =>
            json<CampaignEntry>(clip(id) + '/entry', 'POST', entry),
        video: async (url: string) => (await request(url)).blob(),
        consent: (id: number, consent: boolean) =>
            json<{ display_consent: boolean }>(clip(id) + '/consent', 'PUT', {
                consent,
            }),
        saved: (id: number) => json(clip(id) + '/saved', 'POST'),
        shared: (id: number) =>
            json(kit + '/share', 'POST', { fan_clip_id: id }),
    };
}
