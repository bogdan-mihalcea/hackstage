<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import QRCode from 'qrcode';
import { onMounted, ref, useId, watch } from 'vue';
import type { SongIdentity } from './song';

const props = defineProps<{
    url: string;
    song: SongIdentity;
    versionNumber: number;
    tonedButton: string;
}>();
const qr = ref('');
const qrError = ref('');
const copyStatus = ref('');
const link = ref<HTMLAnchorElement>();
const presentation = ref<HTMLDialogElement>();
const presentationTrigger = ref<HTMLButtonElement>();
const titleId = useId();
const invitationId = useId();

onMounted(() => {
    watch(
        () => props.url,
        async (url, _, onCleanup) => {
            let cancelled = false;
            onCleanup(() => {
                cancelled = true;
            });
            presentation.value?.close();
            qr.value = '';
            qrError.value = '';
            copyStatus.value = '';

            try {
                const image = await QRCode.toDataURL(url, {
                    width: 768,
                    margin: 4,
                });
                if (!cancelled) {
                    qr.value = image;
                }
            } catch {
                if (!cancelled) {
                    qrError.value = 'Nu am putut genera codul QR.';
                }
            }
        },
        { immediate: true },
    );
});

function restorePresentationFocus() {
    (presentationTrigger.value ?? link.value)?.focus({ preventScroll: true });
}

function copyFromLink(): boolean {
    const selection = window.getSelection();
    if (!link.value || !selection) {
        return false;
    }

    // Clipboard API access requires a secure context on the local studio.
    const previous = selection.rangeCount
        ? selection.getRangeAt(0).cloneRange()
        : null;
    const range = document.createRange();
    range.selectNodeContents(link.value);
    selection.removeAllRanges();
    selection.addRange(range);

    try {
        return document.execCommand('copy');
    } finally {
        selection.removeAllRanges();
        if (previous) {
            selection.addRange(previous);
        }
    }
}

async function copy() {
    try {
        if (navigator.clipboard) {
            await navigator.clipboard.writeText(props.url);
        } else if (!copyFromLink()) {
            throw new Error();
        }
        copyStatus.value = 'Copiat';
    } catch {
        copyStatus.value = 'Nu am putut copia linkul.';
    }
}
</script>

<template>
    <div class="studio-tile mt-4 min-w-0 space-y-3 p-3 sm:p-4">
        <h4 class="flex flex-wrap items-center gap-2">
            Kit de fan
            <span class="studio-tag">v{{ versionNumber }}</span>
        </h4>
        <div class="grid grid-cols-[minmax(0,11rem)] justify-center">
            <img
                v-if="qr"
                :src="qr"
                alt="Cod QR pentru kitul de fan"
                width="176"
                height="176"
                class="aspect-square h-auto w-full rounded-xl bg-white"
            />
            <p v-else-if="qrError" class="text-red-200" aria-live="polite">
                {{ qrError }}
            </p>
        </div>
        <a
            ref="link"
            :href="url"
            class="studio-control block max-w-full content-center rounded-[10px] bg-(--fill) px-3 py-1 text-[13px] wrap-anywhere text-ink underline underline-offset-2"
            >{{ url }}</a
        >
        <div
            class="flex flex-wrap items-center gap-2 [&>a]:flex-auto [&>button]:flex-auto"
        >
            <button
                v-if="qr"
                ref="presentationTrigger"
                type="button"
                :class="tonedButton"
                class="presentation-trigger"
                aria-haspopup="dialog"
                @click="presentation?.showModal()"
            >
                Mărește codul QR
            </button>
            <button type="button" :class="tonedButton" @click="copy">
                Copiază linkul
            </button>
            <Link href="/campaigns" class="studio-primary">
                Creează o campanie
            </Link>
            <span class="studio-text-secondary" aria-live="polite">{{
                copyStatus
            }}</span>
        </div>
        <p class="studio-text-secondary">
            Campania leagă un premiu de kitul acestui clip. O pornești din
            pagina de campanii, la „Pornește pe un kit”.
        </p>
        <dialog
            ref="presentation"
            class="kit-dialog"
            :aria-labelledby="titleId"
            :aria-describedby="invitationId"
            @close="restorePresentationFocus"
        >
            <button
                class="kit-dialog-close studio-secondary"
                type="button"
                autofocus
                @click="presentation?.close()"
            >
                Închide
            </button>
            <div class="kit-presentation" tabindex="0">
                <div class="kit-presentation-art">
                    <p class="kit-presentation-credit">
                        Imagine generată cu AI
                    </p>
                    <div class="min-w-0">
                        <h2 :id="titleId">{{ song.title }}</h2>
                        <p class="kit-presentation-artist">{{ song.artist }}</p>
                    </div>
                </div>
                <div class="kit-presentation-code">
                    <p :id="invitationId">Scanează codul și fă-ți clipul.</p>
                    <img
                        v-if="qr"
                        :src="qr"
                        alt="Cod QR pentru kitul de fan"
                        width="768"
                        height="768"
                    />
                </div>
            </div>
        </dialog>
    </div>
</template>

<style scoped>
.kit-dialog {
    --color-ink: #fafaf7;
    --fill: #272729;

    position: fixed;
    inset: 0;
    width: min(66rem, calc(100% - 1.5rem));
    height: fit-content;
    max-width: none;
    max-height: none;
    margin: auto;
    overflow: hidden;
    border-radius: 20px;
    background: #101011;
    color: var(--color-ink);
}

.kit-dialog::backdrop {
    background: #080809;
}

.kit-dialog .kit-dialog-close {
    position: absolute;
    z-index: 1;
    inset-block-start: 0.625rem;
    inset-inline-end: 0.75rem;
    min-height: 2.75rem;
}

.kit-dialog-close:focus-visible {
    outline-color: #fafaf7;
}

.kit-presentation {
    display: grid;
    max-height: calc(100dvh - 1.5rem);
    overflow: auto;
    overscroll-behavior: contain;
}

.kit-presentation:focus-visible {
    outline-offset: -4px;
}

.kit-presentation-art {
    display: grid;
    min-width: 0;
    min-height: 10.25rem;
    align-content: space-between;
    gap: 1.75rem;
    padding: 1rem;
    background:
        linear-gradient(
            180deg,
            transparent,
            rgb(16 16 17 / 0.12) 30%,
            rgb(16 16 17 / 0.78) 70%,
            #101011
        ),
        #101011 url('/images/landing/festival-crowd.webp') 58% 47% / cover;
}

.kit-presentation-art h2 {
    font-size: clamp(2rem, 5vw, 3.5rem);
    font-weight: 900;
    line-height: 0.98;
    letter-spacing: -0.035em;
    text-wrap: balance;
}

.kit-presentation-artist {
    margin-top: 0.375rem;
    color: #e2e2e1;
    font-size: 1rem;
    overflow-wrap: anywhere;
}

.kit-presentation-credit {
    justify-self: start;
    max-width: calc(100% - 5rem);
    padding: 0.125rem 0.4375rem;
    border-radius: 5px;
    background: #0c0c0d;
    color: #fafaf7;
    font-size: 0.6875rem;
    line-height: 1.125rem;
}

.kit-presentation-code {
    --qr-reserved-height: 15.5rem;

    display: grid;
    min-width: 0;
    align-content: center;
    justify-items: center;
    gap: 0.75rem;
    padding: 0.75rem 1rem 1rem;
    text-align: center;
}

.kit-presentation-code p {
    font-size: 1rem;
    font-weight: 600;
}

.kit-presentation-code img {
    width: min(
        100%,
        32rem,
        max(11rem, calc(100dvh - var(--qr-reserved-height)))
    );
    height: auto;
    border-radius: 8px;
    background: #fff;
}

@media (width >= 560px) {
    .kit-presentation {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .kit-presentation-art {
        padding: 1.25rem;
    }

    .kit-presentation-credit {
        max-width: 100%;
    }

    .kit-presentation-code {
        --qr-reserved-height: 8rem;

        padding: 3.75rem 1.25rem 1.25rem;
    }
}

@media (prefers-reduced-motion: reduce) {
    .presentation-trigger,
    .kit-dialog .kit-dialog-close {
        transition: none;
    }

    .presentation-trigger:active:not(:disabled),
    .kit-dialog .kit-dialog-close:active:not(:disabled) {
        scale: none;
    }
}
</style>
