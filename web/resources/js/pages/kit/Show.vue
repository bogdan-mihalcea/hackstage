<script setup lang="ts">
import BrowserCamera from '@/components/kit/BrowserCamera.vue';
import { browserCameraSupported } from '@/components/kit/browserCamera';
import { Head, router } from '@inertiajs/vue3';
import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import CampaignCard from './CampaignCard.vue';
import {
    KitApiError,
    kitApi,
    type ClipStatus,
    type Kit,
    type Upload,
} from './api';

const props = defineProps<{ token: string; fromQr: boolean }>();

type State =
    | { step: 'opening' }
    | { step: 'invite'; notice?: string }
    | { step: 'reading' }
    | { step: 'uploading'; percent: number }
    | { step: 'waiting'; id: number }
    | {
          step: 'ready';
          id: number;
          url: string;
          file: File;
          warning: string | null;
          consent: boolean;
          status: ClipStatus;
      }
    | {
          step: 'error';
          message: string;
          retry: 'open' | 'upload' | 'render' | { clipId: number };
      };

const state = shallowRef<State>({ step: 'opening' });
const kit = ref<Kit>();
const flow = ref<HTMLElement>();
const cameraSupported = ref(false);
const cameraOpen = ref(false);
const previousClip = ref<number>();
const resultNotice = ref('');
const savingConsent = ref(false);
const exporting = ref(false);
const tiktokReturn = ref<'conectat' | 'esec'>();
const fanKeyStorage = 'seed.fanKey';
const clipStorage = 'seed.fanClip.' + props.token;
const lifetime = new AbortController();
let api: ReturnType<typeof kitApi>;
let draft: Upload | undefined;
let pollTimer: number | undefined;
let checking = false;

function readLocal(key: string) {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

function writeLocal(key: string, value: string | null) {
    try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
    } catch {
        // The current page still holds the fan key and clip in memory.
    }
}

function message(error: unknown, fallback: string) {
    return error instanceof KitApiError ? error.message : fallback;
}

function stopPolling() {
    window.clearTimeout(pollTimer);
}

function visibilityChanged() {
    stopPolling();
    if (!document.hidden) void checkClip();
}

async function openKit() {
    state.value = { step: 'opening' };
    try {
        kit.value = await api.open(props.fromQr);
        const id = Number(readLocal(clipStorage));
        const stored = Number.isSafeInteger(id) && id > 0;
        // A fresh scan starts at the invitation; the earlier clip stays one tap away.
        if (stored && !(props.fromQr && !tiktokReturn.value)) {
            state.value = { step: 'waiting', id };
            void checkClip();
        } else {
            previousClip.value = stored ? id : undefined;
            state.value = { step: 'invite' };
        }
    } catch (error) {
        state.value = {
            step: 'error',
            message: message(error, 'Kitul nu s-a încărcat.'),
            retry: 'open',
        };
    }
}

onMounted(() => {
    cameraSupported.value = browserCameraSupported();
    const url = new URL(window.location.href);
    const result = url.searchParams.get('tiktok');
    if (result === 'conectat' || result === 'esec') tiktokReturn.value = result;
    // Drop the scan mark too, so a reload returns to the fan's clip.
    if (tiktokReturn.value || url.searchParams.has('e')) {
        url.searchParams.delete('tiktok');
        url.searchParams.delete('e');
        router.replace({
            url: url.pathname + url.search + url.hash,
            preserveState: true,
            preserveScroll: true,
        });
    }

    const key = readLocal(fanKeyStorage) || crypto.randomUUID();
    writeLocal(fanKeyStorage, key);
    api = kitApi(props.token, key, lifetime.signal);
    document.addEventListener('visibilitychange', visibilityChanged);
    void openKit();
});

onBeforeUnmount(() => {
    lifetime.abort();
    stopPolling();
    document.removeEventListener('visibilitychange', visibilityChanged);
    if (state.value.step === 'ready') URL.revokeObjectURL(state.value.url);
});

function readDuration(file: File): Promise<number> {
    return new Promise((resolve, reject) => {
        const video = document.createElement('video');
        const url = URL.createObjectURL(file);
        video.preload = 'metadata';
        video.playsInline = true;

        function cleanup() {
            window.clearTimeout(timeout);
            lifetime.signal.removeEventListener('abort', fail);
            video.onloadedmetadata = null;
            video.onerror = null;
            video.removeAttribute('src');
            video.load();
            URL.revokeObjectURL(url);
        }

        function fail() {
            cleanup();
            reject(new Error('Nu am putut citi durata filmării.'));
        }

        const timeout = window.setTimeout(fail, 15000);
        lifetime.signal.addEventListener('abort', fail, { once: true });
        video.onloadedmetadata = () => {
            const duration = video.duration;
            if (!Number.isFinite(duration)) {
                fail();
                return;
            }
            cleanup();
            resolve(duration);
        };
        video.onerror = fail;
        video.src = url;
    });
}

async function chooseFile(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !kit.value || state.value.step !== 'invite') return;

    state.value = { step: 'reading' };
    let duration: number;
    try {
        duration = await readDuration(file);
    } catch {
        state.value = {
            step: 'invite',
            notice: 'Nu am putut citi filmarea. Alege un clip MP4 sau MOV.',
        };
        return;
    }
    uploadRecording(file, duration * 1000);
}

function resumePrevious() {
    const id = previousClip.value;
    if (!id) return;
    state.value = { step: 'waiting', id };
    void checkClip();
}

function openCamera() {
    flow.value?.querySelector('audio')?.pause();
    cameraOpen.value = true;
}

function closeCamera(notice?: string) {
    cameraOpen.value = false;
    state.value = { step: 'invite', notice };
}

function uploadRecording(file: File, durationMs: number) {
    cameraOpen.value = false;
    if (!kit.value) return;
    const min = kit.value.limits.min_seconds;
    if (durationMs < min * 1000) {
        state.value = {
            step: 'invite',
            notice: `Filmarea are sub ${min} secunde. Filmează puțin mai mult.`,
        };
        return;
    }

    draft = {
        file,
        durationMs: Math.round(durationMs),
        requestId: crypto.randomUUID(),
    };
    void sendUpload();
}

async function sendUpload() {
    if (!draft) return;
    state.value = { step: 'uploading', percent: 0 };
    try {
        const { fan_clip_id: id } = await api.upload(draft, (percent) => {
            state.value = { step: 'uploading', percent };
        });
        writeLocal(clipStorage, String(id));
        previousClip.value = undefined;
        state.value = { step: 'waiting', id };
        void checkClip();
    } catch (error) {
        state.value = {
            step: 'error',
            message: message(error, 'Trimiterea s-a întrerupt.'),
            retry: 'upload',
        };
    }
}

async function checkClip() {
    if (checking || document.hidden || state.value.step !== 'waiting') return;
    const { id } = state.value;
    checking = true;

    try {
        const clip = await api.status(id);
        if (clip.status === 'eroare') {
            state.value = {
                step: 'error',
                message: clip.message || 'Nu am putut monta clipul.',
                retry: 'render',
            };
        } else if (clip.status === 'gata' && !document.hidden) {
            const blob = clip.video_url
                ? await api.video(clip.video_url).catch(() => null)
                : null;
            if (lifetime.signal.aborted) return;
            if (!blob) {
                state.value = {
                    step: 'error',
                    message: 'Clipul e gata, dar nu s-a încărcat.',
                    retry: { clipId: id },
                };
                return;
            }

            draft = undefined;
            state.value = {
                step: 'ready',
                id,
                url: URL.createObjectURL(blob),
                file: new File([blob], 'seed-clip.mp4', { type: 'video/mp4' }),
                warning: clip.warning,
                consent: clip.display_consent,
                status: clip,
            };
            await nextTick();
            flow.value?.focus({ preventScroll: true });
        }
    } catch (error) {
        if (error instanceof KitApiError && error.status === 404) {
            writeLocal(clipStorage, null);
            state.value = { step: 'invite', notice: error.message };
        }
        // Keep waiting after a connection loss.
    } finally {
        checking = false;
        if (
            !lifetime.signal.aborted &&
            !document.hidden &&
            state.value.step === 'waiting'
        ) {
            pollTimer = window.setTimeout(() => void checkClip(), 2000);
        }
    }
}

function retry() {
    if (state.value.step !== 'error') return;
    if (state.value.retry === 'open') {
        void openKit();
        return;
    }
    if (typeof state.value.retry === 'object') {
        state.value = { step: 'waiting', id: state.value.retry.clipId };
        void checkClip();
        return;
    }
    if (state.value.retry === 'render') {
        if (!draft) {
            startOver('Alege din nou filmarea ca să reiei montajul.');
            return;
        }
        draft.requestId = crypto.randomUUID();
    }
    void sendUpload();
}

function startOver(notice?: string) {
    if (state.value.step === 'ready') URL.revokeObjectURL(state.value.url);
    draft = undefined;
    resultNotice.value = '';
    tiktokReturn.value = undefined;
    writeLocal(clipStorage, null);
    previousClip.value = undefined;
    state.value = { step: 'invite', notice };
}

async function changeConsent(event: Event) {
    if (state.value.step !== 'ready') return;
    const current = state.value;
    const input = event.currentTarget as HTMLInputElement;
    savingConsent.value = true;
    resultNotice.value = '';
    try {
        const result = await api.consent(current.id, input.checked);
        state.value = { ...current, consent: result.display_consent };
    } catch (error) {
        input.checked = current.consent;
        resultNotice.value = message(error, 'Acordul nu s-a salvat.');
    } finally {
        savingConsent.value = false;
    }
}

async function exportClip(action: 'save' | 'share') {
    if (state.value.step !== 'ready' || exporting.value) return;
    const { id, file, url } = state.value;
    exporting.value = true;
    resultNotice.value = '';

    try {
        const share = { files: [file] };
        if (navigator.share && navigator.canShare?.(share)) {
            await navigator.share(share);
            if (action === 'share') await api.shared(id).catch(() => undefined);
        } else if (action === 'save') {
            const link = document.createElement('a');
            link.href = url;
            link.download = file.name;
            document.body.append(link);
            link.click();
            link.remove();
        } else {
            resultNotice.value = 'Salvează clipul ca să-l poți distribui.';
        }

        if (action === 'save') await api.saved(id).catch(() => undefined);
    } catch (error) {
        if (!(error instanceof DOMException && error.name === 'AbortError')) {
            resultNotice.value =
                action === 'save'
                    ? 'Nu am putut salva clipul. Încearcă din nou.'
                    : 'Nu am putut distribui clipul. Încearcă din nou.';
        }
    } finally {
        exporting.value = false;
    }
}
</script>

<template>
    <Head :title="kit?.title ?? 'Kitul fanului'" />
    <main class="mx-auto min-h-dvh max-w-5xl px-5 py-7 sm:px-8 sm:py-12">
        <header class="mb-6 flex items-baseline gap-3 sm:mb-8">
            <p
                class="font-display text-3xl leading-none font-extrabold text-fan"
            >
                Seed
            </p>
            <p class="text-sm text-muted">Kitul fanului</p>
        </header>

        <div v-if="kit" class="mb-5">
            <h1
                class="text-4xl leading-none font-extrabold break-words sm:text-6xl"
            >
                {{ kit.title }}
            </h1>
            <p class="mt-2 text-base text-muted sm:text-lg">{{ kit.artist }}</p>
        </div>

        <div
            class="grid items-start gap-4"
            :class="{
                'md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]':
                    state.step === 'invite',
            }"
        >
            <section
                ref="flow"
                tabindex="-1"
                class="min-w-0 rounded-3xl border border-line bg-surface p-5 sm:p-8"
            >
                <div v-if="kit && state.step === 'invite'">
                    <p class="text-xs font-bold tracking-widest text-fan">
                        CE SĂ FILMEZI
                    </p>
                    <h2
                        class="mt-2 text-3xl leading-tight font-extrabold sm:text-4xl"
                    >
                        {{
                            kit.fan_prompt ||
                            'Filmează un obiect care îți amintește de piesă.'
                        }}
                    </h2>
                    <p class="mt-3 leading-relaxed text-muted">
                        Ascultă fragmentul, apoi filmează pe verticală, între
                        {{ kit.limits.min_seconds }} și
                        {{ kit.limits.max_seconds.toLocaleString('ro-RO') }} s.
                    </p>

                    <div v-if="kit.audio_url" class="mt-5">
                        <p id="fragment-label" class="mb-2 text-sm font-bold">
                            Ascultă fragmentul
                        </p>
                        <audio
                            :src="kit.audio_url"
                            aria-labelledby="fragment-label"
                            class="block w-full"
                            controls
                            preload="metadata"
                        />
                    </div>

                    <p class="mt-5 text-sm leading-relaxed text-muted">
                        Filmează un obiect, fără persoane în cadru. Filmarea
                        rămâne pe serverul echipei și nu ajunge la AI. Ștergem
                        filmarea și clipul de test la finalul evenimentului.
                    </p>

                    <p
                        v-if="state.notice"
                        role="alert"
                        class="mt-4 font-semibold text-fan"
                    >
                        {{ state.notice }}
                    </p>

                    <div class="mt-5 grid gap-2 sm:grid-cols-2">
                        <button
                            v-if="cameraSupported"
                            type="button"
                            class="min-h-12 rounded-full bg-fan px-3 font-bold text-night focus-visible:outline-fan sm:col-span-2"
                            @click="openCamera"
                        >
                            Filmează cu versurile pe ecran
                        </button>
                        <label
                            class="relative grid min-h-12 cursor-pointer place-items-center rounded-full bg-fan px-3 text-center font-bold text-night focus-within:ring-2 focus-within:ring-fan focus-within:ring-offset-2 focus-within:ring-offset-surface"
                        >
                            Filmează sau alege un clip
                            <input
                                type="file"
                                accept="video/*"
                                capture="environment"
                                class="absolute inset-0 w-full cursor-pointer opacity-0"
                                @change="chooseFile"
                            />
                        </label>
                        <label
                            class="relative grid min-h-12 cursor-pointer place-items-center rounded-full border border-line bg-raised px-3 text-center font-bold focus-within:ring-2 focus-within:ring-fan"
                        >
                            Alege din galerie
                            <input
                                type="file"
                                accept="video/*"
                                class="absolute inset-0 w-full cursor-pointer opacity-0"
                                @change="chooseFile"
                            />
                        </label>
                    </div>
                    <button
                        v-if="previousClip"
                        type="button"
                        class="mt-3 min-h-11 w-full rounded-full px-3 text-sm font-semibold text-muted underline underline-offset-4 focus-visible:outline-fan"
                        @click="resumePrevious"
                    >
                        Vezi clipul făcut mai devreme
                    </button>
                    <BrowserCamera
                        v-if="cameraOpen"
                        :audio-url="kit.audio_url"
                        :lyrics="kit.lyrics"
                        :min-seconds="kit.limits.min_seconds"
                        :max-seconds="kit.limits.max_seconds"
                        @recorded="uploadRecording"
                        @close="closeCamera"
                    />
                </div>

                <div
                    v-else-if="state.step === 'ready'"
                    class="mx-auto max-w-sm"
                >
                    <h2 class="text-3xl font-extrabold">Clipul tău e gata</h2>
                    <p class="mt-2 text-sm text-ai">
                        Clipul poartă eticheta «Montaj asistat de AI».
                    </p>
                    <video
                        :src="state.url"
                        class="mx-auto mt-5 aspect-9/16 max-h-[60dvh] w-full rounded-2xl bg-black object-contain"
                        aria-label="Clipul tău"
                        playsinline
                        controls
                        autoplay
                    />
                    <p v-if="state.warning" class="mt-3 text-sm text-muted">
                        {{ state.warning }}
                    </p>
                    <div class="mt-5 grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            class="min-h-12 rounded-full bg-fan px-3 font-bold text-night disabled:opacity-60"
                            :disabled="exporting"
                            @click="exportClip('save')"
                        >
                            Salvează clipul
                        </button>
                        <button
                            type="button"
                            class="min-h-12 rounded-full border border-line bg-raised px-3 font-bold disabled:opacity-60"
                            :disabled="exporting"
                            @click="exportClip('share')"
                        >
                            Distribuie
                        </button>
                    </div>
                    <CampaignCard
                        v-if="kit?.campaign"
                        :key="state.id"
                        :campaign="kit.campaign"
                        :clip-id="state.id"
                        :status="state.status"
                        :tiktok-return="tiktokReturn"
                        :api="api"
                    />
                    <label
                        class="mt-5 flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-relaxed"
                    >
                        <input
                            type="checkbox"
                            class="mt-0.5 size-5 shrink-0 accent-fan"
                            :checked="state.consent"
                            :disabled="savingConsent"
                            @change="changeConsent"
                        />
                        Sunt de acord ca acest clip să apară pe ecranul demo.
                    </label>
                    <p
                        v-if="resultNotice"
                        role="status"
                        class="mt-2 text-sm text-fan"
                    >
                        {{ resultNotice }}
                    </p>
                    <button
                        type="button"
                        class="mt-2 min-h-11 font-bold text-fan underline underline-offset-4 disabled:opacity-60"
                        :disabled="savingConsent || exporting"
                        @click="startOver()"
                    >
                        Fă alt clip
                    </button>
                </div>

                <div
                    v-else-if="state.step === 'error'"
                    class="mx-auto max-w-sm py-4"
                >
                    <p role="alert" class="text-lg font-semibold">
                        {{ state.message }}
                    </p>
                    <div class="mt-4 flex flex-wrap items-center gap-3">
                        <button
                            type="button"
                            class="min-h-12 rounded-full bg-fan px-5 font-bold text-night"
                            @click="retry"
                        >
                            Încearcă din nou
                        </button>
                        <button
                            v-if="kit"
                            type="button"
                            class="min-h-11 px-2 font-bold text-fan underline underline-offset-4"
                            @click="startOver()"
                        >
                            Alege alt clip
                        </button>
                    </div>
                </div>

                <div v-else class="mx-auto max-w-sm py-6">
                    <p
                        role="status"
                        class="font-display text-2xl font-extrabold"
                    >
                        <template v-if="state.step === 'uploading'">
                            Trimit filmarea… {{ state.percent }}%
                        </template>
                        <template v-else-if="state.step === 'waiting'">
                            Montez clipul…
                        </template>
                        <template v-else-if="state.step === 'reading'">
                            Citesc filmarea…
                        </template>
                        <template v-else>Deschid kitul…</template>
                    </p>
                    <progress
                        v-if="state.step === 'uploading'"
                        :value="state.percent"
                        max="100"
                        aria-label="Progresul trimiterii"
                        class="mt-4 h-2 w-full accent-fan"
                    />
                </div>
            </section>

            <div v-if="kit && state.step === 'invite'" class="grid gap-4">
                <aside
                    v-if="kit.campaign"
                    class="rounded-3xl border border-fan/35 bg-fan/10 p-5"
                >
                    <p class="text-sm font-bold text-fan">
                        {{ kit.campaign.partner_name }}
                    </p>
                    <h2 class="mt-1 text-xl font-extrabold">
                        {{ kit.campaign.title }}
                    </h2>
                    <p class="mt-2 font-semibold">{{ kit.campaign.reward }}</p>
                    <p
                        v-if="kit.campaign.hashtag"
                        class="mt-1 break-words text-fan"
                    >
                        {{ kit.campaign.hashtag }}
                    </p>
                    <p class="mt-3 text-sm leading-relaxed text-muted">
                        {{
                            kit.campaign.entry_open
                                ? 'După ce clipul e gata, te poți înscrie aici cu contul TikTok.'
                                : 'Înscrierile s-au închis.'
                        }}
                    </p>
                </aside>

                <section
                    v-if="kit.clip.video_url"
                    class="rounded-3xl border border-line bg-surface p-5"
                >
                    <h2 class="text-xl font-extrabold">Clipul de referință</h2>
                    <div class="mt-3 flex flex-wrap items-center gap-4">
                        <video
                            :src="kit.clip.video_url"
                            :poster="kit.clip.poster_url ?? undefined"
                            aria-label="Clipul de referință"
                            class="aspect-9/16 w-36 max-w-full rounded-xl bg-black object-contain"
                            playsinline
                            controls
                            preload="metadata"
                        />
                        <p
                            class="min-w-30 flex-1 text-sm leading-relaxed text-muted"
                        >
                            Așa sună refrenul și așa apar versurile.
                            <strong class="text-ink"
                                >Imaginea va fi filmarea ta.</strong
                            >
                        </p>
                    </div>
                </section>
            </div>
        </div>
    </main>
</template>
