<script setup lang="ts">
import { Link } from '@inertiajs/vue3';
import QRCode from 'qrcode';
import { onMounted, ref, watch } from 'vue';

const props = defineProps<{
    url: string;
    versionNumber: number;
    tonedButton: string;
}>();
const qr = ref('');
const qrError = ref('');
const copyStatus = ref('');
const link = ref<HTMLAnchorElement>();

onMounted(() => {
    watch(
        () => props.url,
        async (url, _, onCleanup) => {
            let cancelled = false;
            onCleanup(() => {
                cancelled = true;
            });
            qr.value = '';
            qrError.value = '';
            copyStatus.value = '';

            try {
                const image = await QRCode.toDataURL(url, {
                    width: 256,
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
    <div
        class="mt-4 min-w-0 space-y-3 rounded-2xl border border-fan/35 bg-linear-to-br from-fan/15 via-surface to-night p-3 text-sm sm:p-4"
    >
        <h4
            class="flex flex-wrap items-center gap-2 font-display text-xl font-extrabold tracking-tight text-fan"
        >
            <span aria-hidden="true">♥</span> Kit de fan
            <span
                class="rounded-full border border-fan/25 bg-night/45 px-2 py-0.5 font-mono text-xs font-semibold tracking-normal text-fan"
                >v{{ versionNumber }}</span
            >
        </h4>
        <div
            class="grid min-h-44 place-items-center rounded-xl bg-night/40 py-2"
        >
            <img
                v-if="qr"
                :src="qr"
                :alt="url"
                width="176"
                height="176"
                class="aspect-square h-auto w-44 max-w-full rounded-xl border-4 border-artist bg-white shadow-lg shadow-artist/15"
            />
            <p v-else-if="qrError" class="text-red-200" aria-live="polite">
                {{ qrError }}
            </p>
        </div>
        <a
            ref="link"
            :href="url"
            class="block min-h-11 max-w-full content-center rounded-lg border border-fan/20 bg-night/75 px-2.5 py-2 font-mono text-xs leading-relaxed wrap-anywhere text-ink underline decoration-fan/70 underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-artist"
            >{{ url }}</a
        >
        <div
            class="flex flex-wrap items-center gap-2 [&>a]:flex-auto [&>button]:flex-auto"
        >
            <button type="button" :class="tonedButton" @click="copy">
                Copiază linkul
            </button>
            <Link
                href="/campaigns"
                class="inline-flex min-h-11 items-center justify-center rounded-xl bg-fan px-3 py-2 text-center text-sm font-extrabold text-on-artist transition-colors hover:bg-pink-200"
            >
                Creează o campanie
            </Link>
            <span class="text-muted" aria-live="polite">{{ copyStatus }}</span>
        </div>
        <p class="text-sm leading-relaxed text-muted">
            Campania leagă un premiu de kitul acestui clip. O pornești din
            pagina de campanii, la „Pornește pe un kit”.
        </p>
    </div>
</template>
