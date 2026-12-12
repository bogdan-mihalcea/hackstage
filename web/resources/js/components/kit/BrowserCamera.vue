<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { browserCameraMimeType, type CameraLyric } from './browserCamera';

const props = defineProps<{
    audioUrl: string | null;
    lyrics?: CameraLyric[];
    minSeconds: number;
    maxSeconds: number;
}>();
const emit = defineEmits<{
    recorded: [file: File, durationMs: number];
    close: [notice?: string];
}>();

const cameraUnavailable =
    'Nu am primit acces la cameră. Poți filma cu camera telefonului.';
const recordingInterrupted = 'Filmarea s-a întrerupt. Încearcă din nou.';
const phase = ref<'preparing' | 'ready' | 'countdown' | 'recording' | 'saving'>(
    'preparing',
);
const dialog = ref<HTMLDialogElement>();
const preview = ref<HTMLVideoElement>();
const song = ref<HTMLAudioElement>();
const countdown = ref(3);
const elapsedMs = ref(0);
const lyricTime = ref(0);
const songUnavailable = ref(!props.audioUrl);
const minMs = props.minSeconds * 1000;
const maxMs = props.maxSeconds * 1000;
const elapsedSeconds = computed(() => Math.floor(elapsedMs.value / 1000));
const currentLyric = computed(() =>
    props.lyrics?.find(
        ({ start, end }) => start <= lyricTime.value && lyricTime.value < end,
    ),
);
const currentWord = computed(() =>
    currentLyric.value?.words?.findLastIndex(
        ([, time]) => time <= lyricTime.value,
    ),
);

let disposed = false;
let stream: MediaStream | undefined;
let recorder: MediaRecorder | undefined;
let timer: number | undefined;
let frame: number | undefined;
let startedAt = 0;
let durationMs = 0;

function stopPlayback() {
    window.clearTimeout(timer);
    if (frame !== undefined) cancelAnimationFrame(frame);
    song.value?.pause();
}

function cleanup() {
    if (disposed) return;
    disposed = true;
    stopPlayback();
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    stream?.getTracks().forEach((track) => track.stop());
    if (preview.value) preview.value.srcObject = null;
    if (song.value) {
        song.value.removeAttribute('src');
        song.value.load();
    }
    document.removeEventListener('visibilitychange', visibilityChanged);
    dialog.value?.close();
}

function close(notice?: string) {
    cleanup();
    emit('close', notice);
}

function visibilityChanged() {
    if (
        document.hidden &&
        (phase.value === 'countdown' || phase.value === 'recording')
    ) {
        close(recordingInterrupted);
    }
}

onMounted(async () => {
    const video = preview.value;
    if (!video) return;
    dialog.value?.showModal();
    document.addEventListener('visibilitychange', visibilityChanged);

    try {
        const camera = await navigator.mediaDevices.getUserMedia({
            video: {
                facingMode: { ideal: 'environment' },
                width: { ideal: 1080 },
                height: { ideal: 1920 },
            },
            audio: false,
        });
        if (disposed) {
            camera.getTracks().forEach((track) => track.stop());
            return;
        }

        stream = camera;
        camera.getVideoTracks().forEach((track) => {
            track.addEventListener(
                'ended',
                () => {
                    if (!disposed && phase.value !== 'saving')
                        close(cameraUnavailable);
                },
                { once: true },
            );
        });
        video.muted = true;
        video.srcObject = camera;
        await video.play();
        // iOS Safari reads the size against the sensor's landscape frame, so a
        // phone held upright gets a wide picture: ask again the other way round.
        if (
            video.videoWidth > video.videoHeight &&
            window.innerHeight > window.innerWidth
        ) {
            await camera
                .getVideoTracks()[0]
                ?.applyConstraints({
                    width: { ideal: 1920 },
                    height: { ideal: 1080 },
                })
                .catch(() => undefined);
        }
        if (!disposed) phase.value = 'ready';
    } catch {
        if (!disposed) close(cameraUnavailable);
    }
});

onBeforeUnmount(cleanup);

function beginCountdown() {
    if (phase.value !== 'ready') return;
    phase.value = 'countdown';

    // Safari associates playback permission with the element first played on tap.
    const audio = song.value;
    if (audio) {
        void audio.play().then(
            () => {
                if (phase.value === 'countdown') audio.pause();
            },
            // Playback can still be attempted when recording starts.
            () => undefined,
        );
    }

    timer = window.setTimeout(advanceCountdown, 1000);
}

function advanceCountdown() {
    if (countdown.value === 1) {
        startRecording();
        return;
    }
    countdown.value--;
    timer = window.setTimeout(advanceCountdown, 1000);
}

function updateRecordingHud() {
    const audio = song.value;
    elapsedMs.value = Math.min(maxMs, performance.now() - startedAt);
    lyricTime.value =
        audio && !audio.paused && !audio.ended && audio.readyState >= 3
            ? audio.currentTime
            : elapsedMs.value / 1000;
    frame = requestAnimationFrame(updateRecordingHud);
}

function startRecording() {
    const mimeType = browserCameraMimeType();
    if (!stream || !mimeType) {
        close(recordingInterrupted);
        return;
    }

    const chunks: Blob[] = [];
    try {
        recorder = new MediaRecorder(stream, { mimeType });
        recorder.ondataavailable = ({ data }) => {
            if (data.size > 0) chunks.push(data);
        };
        recorder.onerror = () => {
            if (!disposed) close(recordingInterrupted);
        };
        recorder.onstop = () => {
            if (disposed) return;
            if (phase.value !== 'saving' || chunks.length === 0) {
                close('Filmarea nu s-a salvat. Filmează din nou.');
                return;
            }
            const file = new File(chunks, `filmare-${Date.now()}.mp4`, {
                type: 'video/mp4',
            });
            cleanup();
            emit('recorded', file, durationMs);
        };
        recorder.start();
    } catch {
        close('Filmarea nu a pornit. Încearcă din nou.');
        return;
    }

    startedAt = performance.now();
    phase.value = 'recording';
    const audio = song.value;
    if (audio) {
        audio.currentTime = 0;
        void audio.play().catch(() => {
            songUnavailable.value = true;
        });
    }
    timer = window.setTimeout(stopRecording, maxMs);
    updateRecordingHud();
}

function requestStop() {
    const elapsed = performance.now() - startedAt;
    if (phase.value !== 'recording' || elapsed < minMs) return;

    // Leave room for the first and last encoded frame at the server's minimum.
    const delay = Math.min(maxMs, minMs + 100) - elapsed;
    if (delay > 0) {
        window.clearTimeout(timer);
        timer = window.setTimeout(stopRecording, delay);
    } else {
        stopRecording();
    }
}

function stopRecording() {
    if (!recorder || recorder.state !== 'recording') return;
    durationMs = Math.min(maxMs, Math.round(performance.now() - startedAt));
    phase.value = 'saving';
    stopPlayback();
    recorder.stop();
}
</script>

<template>
    <Teleport to="body">
        <dialog
            ref="dialog"
            aria-label="Filmează cu versurile pe ecran"
            class="camera-dialog fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-black text-white"
            @cancel.prevent="close()"
        >
            <video
                ref="preview"
                playsinline
                muted
                autoplay
                aria-hidden="true"
                class="absolute inset-0 size-full object-cover"
            />
            <audio
                v-if="audioUrl"
                ref="song"
                :src="audioUrl"
                preload="auto"
                @error="songUnavailable = true"
            />

            <div
                class="camera-hud relative grid h-full grid-rows-[auto_1fr_auto]"
            >
                <header
                    class="grid grid-cols-[44px_1fr_44px] items-center gap-2 text-center"
                >
                    <button
                        v-if="phase !== 'saving'"
                        type="button"
                        autofocus
                        :aria-label="
                            phase === 'recording'
                                ? 'Renunță la filmare și revino la invitație.'
                                : 'Închide camera și revino la invitație.'
                        "
                        class="grid size-11 place-items-center rounded-full bg-black/70 text-3xl leading-none focus-visible:outline-fan"
                        @click="close()"
                    >
                        <span aria-hidden="true">×</span>
                    </button>
                    <div class="col-start-2 text-sm font-bold">
                        <p>
                            {{
                                songUnavailable
                                    ? 'Piesa nu a pornit.'
                                    : 'Auzi piesa cât filmezi'
                            }}
                        </p>
                        <p
                            v-if="phase === 'recording'"
                            aria-label="Durata filmării"
                            class="mt-2 inline-flex items-center gap-2 rounded-full bg-black/70 px-3 py-1 tabular-nums"
                        >
                            <span
                                aria-hidden="true"
                                class="size-2 rounded-full bg-fan"
                            />
                            {{ elapsedSeconds }} s
                        </p>
                    </div>
                </header>

                <div class="grid min-h-0 place-items-center text-center">
                    <p v-if="phase === 'preparing'" role="status">
                        Pregătesc piesa…
                    </p>
                    <p v-else-if="phase === 'saving'" role="status">
                        Pregătesc filmarea…
                    </p>
                    <p
                        v-else-if="phase === 'countdown'"
                        aria-live="assertive"
                        class="font-display text-8xl leading-none font-extrabold"
                    >
                        {{ countdown }}
                    </p>
                    <p
                        v-else-if="phase === 'recording' && currentLyric"
                        class="camera-lyric w-full max-w-xl rounded-2xl bg-black/60 px-3 py-2 font-display leading-tight font-extrabold wrap-break-word"
                    >
                        <template v-if="currentLyric.words?.length">
                            <template
                                v-for="([word], index) in currentLyric.words"
                                :key="index"
                            >
                                <span
                                    :class="{
                                        'text-fan': index === currentWord,
                                    }"
                                    >{{ word }}</span
                                >{{ ' ' }}
                            </template>
                        </template>
                        <template v-else>{{ currentLyric.text }}</template>
                    </p>
                </div>

                <div
                    v-if="phase === 'recording'"
                    class="grid justify-items-center gap-3 text-center"
                >
                    <p class="text-sm font-bold" aria-live="polite">
                        {{
                            elapsedMs < minMs
                                ? `Filmează cel puțin ${minSeconds} s.`
                                : 'Atinge pentru a opri filmarea.'
                        }}
                    </p>
                    <button
                        type="button"
                        aria-label="Oprește filmarea"
                        :disabled="elapsedMs < minMs"
                        :style="{
                            '--progress': `${(elapsedMs / maxMs) * 100}%`,
                        }"
                        class="camera-stop grid size-20 place-items-center rounded-full p-1 focus-visible:outline-fan"
                        @click="requestStop"
                    >
                        <span
                            class="grid size-full place-items-center rounded-full bg-black/90"
                        >
                            <span class="size-7 rounded-sm bg-fan" />
                        </span>
                    </button>
                </div>
                <div
                    v-else-if="phase === 'ready' || phase === 'countdown'"
                    class="grid justify-items-center gap-2 text-center text-sm"
                >
                    <p class="font-bold text-balance">
                        Ridică volumul. Piesa și filmarea pornesc după
                        <span class="whitespace-nowrap">3, 2, 1.</span>
                    </p>
                    <p>Doar un obiect. Fără oameni în cadru.</p>
                    <button
                        type="button"
                        aria-label="Începe numărătoarea și filmează pe piesă."
                        :class="{ invisible: phase === 'countdown' }"
                        class="mt-2 grid size-20 place-items-center rounded-full border-4 border-white bg-black/50 focus-visible:outline-fan"
                        @click="beginCountdown"
                    >
                        <span class="size-14 rounded-full bg-fan" />
                    </button>
                </div>
            </div>
        </dialog>
    </Teleport>
</template>

<style scoped>
.camera-dialog::backdrop {
    background: black;
}

.camera-hud {
    padding: calc(env(safe-area-inset-top) + 1rem)
        calc(env(safe-area-inset-right) + 1rem)
        calc(env(safe-area-inset-bottom) + 1.5rem)
        calc(env(safe-area-inset-left) + 1rem);
    background: linear-gradient(black, transparent 26% 64%, black);
    text-shadow: 0 1px 5px black;
}

.camera-lyric {
    font-size: clamp(1.5rem, 5dvh, 3rem);
}

.camera-stop {
    background: conic-gradient(
        var(--color-fan) var(--progress),
        rgb(255 255 255 / 45%) 0
    );
}

@media (prefers-reduced-motion: reduce) {
    .camera-stop {
        background: rgb(255 255 255 / 45%);
    }
}
</style>
