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
        class="mt-3 space-y-2 rounded-lg border border-artist/30 bg-night/60 p-3 text-sm"
    >
        <h4 class="font-bold text-artist">Kit de fan · v{{ versionNumber }}</h4>
        <div class="min-h-44">
            <img
                v-if="qr"
                :src="qr"
                :alt="url"
                width="176"
                height="176"
                class="size-44 max-w-full rounded-lg bg-white"
            />
            <p v-else-if="qrError" class="text-fan" aria-live="polite">
                {{ qrError }}
            </p>
        </div>
        <a
            ref="link"
            :href="url"
            class="inline-flex min-h-11 max-w-full items-center rounded [overflow-wrap:anywhere] text-artist underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-artist"
            >{{ url }}</a
        >
        <div class="flex flex-wrap items-center gap-2">
            <button type="button" :class="tonedButton" @click="copy">
                Copiază linkul
            </button>
            <Link
                href="/campaigns"
                :class="[tonedButton, 'inline-flex items-center']"
            >
                Creează o campanie
            </Link>
            <span class="text-muted" aria-live="polite">{{ copyStatus }}</span>
        </div>
        <p class="text-sm text-muted">
            Campania leagă un premiu de kitul acestui clip. O pornești din
            pagina de campanii, la „Pornește pe un kit”.
        </p>
    </div>
</template>
