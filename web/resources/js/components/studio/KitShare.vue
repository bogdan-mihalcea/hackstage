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
    <div class="studio-tile mt-4 min-w-0 space-y-3 p-3 sm:p-4">
        <h4 class="flex flex-wrap items-center gap-2">
            Kit de fan
            <span class="studio-tag">v{{ versionNumber }}</span>
        </h4>
        <div class="grid grid-cols-[minmax(0,11rem)] justify-center">
            <img
                v-if="qr"
                :src="qr"
                :alt="url"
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
    </div>
</template>
