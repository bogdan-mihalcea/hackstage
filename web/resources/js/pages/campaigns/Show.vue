<script setup lang="ts">
import { Head, Link, router } from '@inertiajs/vue3';
import { onBeforeUnmount, onMounted } from 'vue';
import EntryGrowth from '@/components/studio/EntryGrowth.vue';
import type { TrackedPost } from '@/components/studio/postGrowth';

type Entry = {
    id: number;
    code: string;
    status: 'trimisa' | 'verificata' | 'respinsa' | 'castigatoare';
    post_url: string;
    post_author: string | null;
    post_title: string | null;
    post_thumbnail_url: string | null;
    tiktok_account_name: string | null;
    views: number | null;
    likes: number | null;
    comments: number | null;
    shares: number | null;
    metrics_at: string | null;
    note: string | null;
};

type CampaignInfo = {
    id: number;
    partner_name: string;
    title: string;
    reward: string;
    rules: string | null;
    hashtag: string | null;
    ends_at: string | null;
    status: string;
    is_open: boolean;
    winners_count: number;
    kit_title: string;
    artist: string;
};

type Funnel = {
    opens: number;
    scans: number;
    clips: number;
    ready: number;
    saved: number;
    entries: number;
    measured: number;
};

defineProps<{
    campaign: CampaignInfo;
    entries: Entry[];
    total_views: number | null;
    funnel: Funnel;
    notice: string | null;
    entry_growth?: Record<string, TrackedPost>;
}>();

let refreshTimer: number | undefined;

onMounted(() => {
    refreshTimer = window.setInterval(() => {
        router.reload({
            only: [
                'campaign',
                'entries',
                'total_views',
                'funnel',
                'notice',
                'entry_growth',
            ],
        });
    }, 3000);
});

onBeforeUnmount(() => {
    if (refreshTimer !== undefined) window.clearInterval(refreshTimer);
});

function number(value: number | null): string {
    return value === null ? '—' : new Intl.NumberFormat('ro-RO').format(value);
}

function shortTime(value: string | null): string {
    if (!value) return '';
    return new Intl.DateTimeFormat('ro-RO', {
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value));
}

function deadline(value: string | null): string {
    if (!value) return 'Fără termen';
    return new Intl.DateTimeFormat('ro-RO', {
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value));
}

function statusLabel(status: Entry['status']): string {
    return {
        trimisa: 'Trimisă',
        verificata: 'Verificată',
        respinsa: 'Respinsă',
        castigatoare: 'Câștigătoare',
    }[status];
}

function reject(id: number) {
    router.post(`/campaign-entries/${id}/reject`, {}, { preserveScroll: true });
}

function chooseWinners(id: number) {
    router.post(`/campaigns/${id}/winners`, {}, { preserveScroll: true });
}

function closeCampaign(id: number) {
    router.post(`/campaigns/${id}/close`, {}, { preserveScroll: true });
}
</script>

<template>
    <Head :title="campaign.title" />
    <main
        class="mx-auto min-h-screen max-w-[1500px] px-4 py-6 sm:px-8 sm:py-10"
    >
        <header class="mb-7 flex flex-wrap items-center justify-between gap-4">
            <Link
                href="/campaigns"
                class="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-5 font-semibold text-ink transition hover:bg-raised"
            >
                <span aria-hidden="true">←</span> Campanii
            </Link>
            <p class="text-sm font-bold tracking-[0.2em] text-fan">
                {{ campaign.partner_name }} · PAGINA ORGANIZATORULUI
            </p>
        </header>

        <section class="mb-6 grid gap-5 lg:grid-cols-[1.4fr_0.8fr]">
            <div
                class="rounded-[2rem] border border-line bg-surface p-6 sm:p-9"
            >
                <div class="flex flex-wrap items-center gap-3">
                    <span
                        class="rounded-full px-4 py-1.5 text-sm font-bold"
                        :class="
                            campaign.is_open
                                ? 'bg-artist text-on-artist'
                                : 'bg-raised text-muted'
                        "
                        >{{ campaign.status }}</span
                    >
                    <span
                        v-if="campaign.hashtag"
                        class="rounded-full border border-line px-4 py-1.5 text-sm font-semibold text-muted"
                        >{{ campaign.hashtag }}</span
                    >
                </div>
                <h1
                    class="mt-5 max-w-4xl text-4xl leading-tight font-extrabold sm:text-6xl"
                >
                    {{ campaign.title }}
                </h1>
                <p class="mt-4 text-xl text-muted">
                    {{ campaign.artist }} · {{ campaign.kit_title }}
                </p>
                <div
                    class="mt-7 flex flex-wrap items-end justify-between gap-5 border-t border-line pt-6"
                >
                    <div>
                        <p class="text-sm font-bold tracking-widest text-fan">
                            PREMIU
                        </p>
                        <p class="mt-1 text-2xl font-bold sm:text-3xl">
                            {{ campaign.reward }}
                        </p>
                    </div>
                    <p class="text-lg text-muted">
                        Termen ·
                        <span class="font-semibold text-ink">{{
                            deadline(campaign.ends_at)
                        }}</span>
                    </p>
                </div>
                <p v-if="campaign.rules" class="mt-5 max-w-3xl text-muted">
                    {{ campaign.rules }}
                </p>
            </div>

            <div
                class="flex flex-col justify-between rounded-[2rem] border border-fan/30 bg-gradient-to-br from-fan/15 to-surface p-6 sm:p-9"
            >
                <div>
                    <p class="text-sm font-bold tracking-[0.18em] text-fan">
                        VIZUALIZĂRI MĂSURATE
                    </p>
                    <p
                        class="mt-3 font-display text-6xl leading-none font-extrabold sm:text-8xl"
                    >
                        {{ total_views === null ? '—' : number(total_views) }}
                    </p>
                    <p
                        v-if="total_views === null"
                        class="mt-4 max-w-xs text-base leading-relaxed text-muted"
                    >
                        Se citesc din TikTok după ce fanul își conectează contul
                    </p>
                    <p v-else class="mt-4 text-base text-muted">
                        Totalul înscrierilor cu cifre citite din TikTok.
                    </p>
                </div>
                <p class="mt-9 text-sm text-muted">
                    Cifre citite din TikTok și din kit, nu estimări.
                </p>
            </div>
        </section>

        <section
            class="mb-6 rounded-[2rem] border border-line bg-surface p-5 sm:p-8"
        >
            <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p class="text-sm font-bold tracking-[0.18em] text-ai">
                        DRUMUL PRIN KIT
                    </p>
                    <h2 class="mt-2 text-3xl font-bold sm:text-4xl">
                        Pâlnia campaniei
                    </h2>
                </div>
                <p class="text-sm text-muted">
                    Numărători din kit și înscrieri înregistrate.
                </p>
            </div>
            <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                <div class="rounded-2xl bg-raised p-4 sm:p-5">
                    <p class="text-sm font-semibold text-muted">Deschideri</p>
                    <p class="mt-1 text-4xl font-extrabold">
                        {{ number(funnel.opens) }}
                    </p>
                    <p class="mt-2 text-sm text-muted">
                        din care {{ number(funnel.scans) }} scanări QR
                    </p>
                </div>
                <div class="rounded-2xl bg-raised p-4 sm:p-5">
                    <p class="text-sm font-semibold text-muted">
                        Filmări trimise
                    </p>
                    <p class="mt-1 text-4xl font-extrabold">
                        {{ number(funnel.clips) }}
                    </p>
                </div>
                <div class="rounded-2xl bg-raised p-4 sm:p-5">
                    <p class="text-sm font-semibold text-muted">Clipuri gata</p>
                    <p class="mt-1 text-4xl font-extrabold">
                        {{ number(funnel.ready) }}
                    </p>
                </div>
                <div class="rounded-2xl bg-raised p-4 sm:p-5">
                    <p class="text-sm font-semibold text-muted">Salvate</p>
                    <p class="mt-1 text-4xl font-extrabold">
                        {{ number(funnel.saved) }}
                    </p>
                </div>
                <div class="rounded-2xl bg-raised p-4 sm:p-5">
                    <p class="text-sm font-semibold text-muted">Înscrieri</p>
                    <p class="mt-1 text-4xl font-extrabold">
                        {{ number(funnel.entries) }}
                    </p>
                </div>
                <div class="rounded-2xl bg-raised p-4 sm:p-5">
                    <p class="text-sm font-semibold text-muted">
                        Cu cifre din TikTok
                    </p>
                    <p class="mt-1 text-4xl font-extrabold">
                        {{ number(funnel.measured) }}
                    </p>
                </div>
            </div>
        </section>

        <section
            class="rounded-[2rem] border border-line bg-surface p-5 sm:p-8"
        >
            <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p class="text-sm font-bold tracking-[0.18em] text-fan">
                        CLASAMENT
                    </p>
                    <h2 class="mt-2 text-3xl font-bold sm:text-4xl">
                        Postări înscrise
                    </h2>
                </div>
                <div class="flex flex-wrap gap-3">
                    <button
                        class="min-h-11 rounded-full border border-fan/50 px-5 font-bold text-fan transition hover:bg-fan/10"
                        @click="chooseWinners(campaign.id)"
                    >
                        Alege câștigătorii
                    </button>
                    <button
                        v-if="campaign.is_open"
                        class="min-h-11 rounded-full bg-artist px-5 font-bold text-on-artist transition hover:brightness-110"
                        @click="closeCampaign(campaign.id)"
                    >
                        Închide campania
                    </button>
                </div>
            </div>

            <div
                v-if="notice"
                class="mb-5 rounded-2xl border border-artist/30 bg-artist/10 px-5 py-4 font-semibold text-artist"
            >
                {{ notice }}
            </div>

            <p
                v-if="entries.length === 0"
                class="rounded-2xl border border-dashed border-line px-5 py-10 text-center text-lg text-muted"
            >
                Încă nu s-a înscris nimeni. Înscrierile apar aici imediat.
            </p>

            <div v-else class="space-y-3">
                <article
                    v-for="(entry, index) in entries"
                    :key="entry.id"
                    class="grid gap-4 rounded-2xl border border-line bg-night/60 p-4 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:p-5"
                >
                    <div class="flex items-center gap-4">
                        <span
                            class="w-9 text-center font-display text-2xl font-extrabold text-muted"
                            >{{ String(index + 1).padStart(2, '0') }}</span
                        >
                        <img
                            v-if="entry.post_thumbnail_url"
                            :src="entry.post_thumbnail_url"
                            :alt="entry.post_title || 'Miniatura postării'"
                            class="h-20 w-14 rounded-lg bg-raised object-cover sm:h-24 sm:w-16"
                        />
                        <div
                            v-else
                            class="flex h-20 w-14 items-center justify-center rounded-lg bg-raised text-xs font-bold text-muted sm:h-24 sm:w-16"
                        >
                            TikTok
                        </div>
                    </div>

                    <div class="min-w-0">
                        <div class="flex flex-wrap items-center gap-2">
                            <a
                                :href="entry.post_url"
                                target="_blank"
                                rel="noopener noreferrer"
                                class="truncate text-lg font-bold underline decoration-line underline-offset-4 hover:text-fan sm:text-xl"
                                >{{
                                    entry.post_author
                                        ? `@${entry.post_author}`
                                        : 'Postare TikTok'
                                }}</a
                            >
                            <span
                                class="rounded-full bg-raised px-3 py-1 text-xs font-bold text-muted"
                                >{{ statusLabel(entry.status) }}</span
                            >
                            <span class="font-mono text-sm text-muted">{{
                                entry.code
                            }}</span>
                        </div>
                        <p class="mt-1 line-clamp-2 text-sm text-muted">
                            {{
                                entry.post_title || entry.note || entry.post_url
                            }}
                        </p>
                        <p
                            v-if="entry.tiktok_account_name"
                            class="mt-1 text-sm font-semibold text-fan"
                        >
                            Cont TikTok · {{ entry.tiktok_account_name }}
                        </p>
                        <p v-if="entry.note" class="mt-1 text-sm text-fan">
                            {{ entry.note }}
                        </p>
                        <div
                            class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted"
                        >
                            <span>{{ number(entry.likes) }} aprecieri</span>
                            <span>{{ number(entry.comments) }} comentarii</span>
                            <span>{{ number(entry.shares) }} distribuiri</span>
                            <span v-if="entry.metrics_at"
                                >citit la
                                {{ shortTime(entry.metrics_at) }}</span
                            >
                        </div>
                    </div>

                    <div
                        class="flex items-center justify-between gap-4 border-t border-line pt-3 sm:flex-col sm:items-end sm:border-0 sm:pt-0"
                    >
                        <div class="sm:text-right">
                            <p
                                class="text-xs font-bold tracking-widest text-muted"
                            >
                                VIZUALIZĂRI
                            </p>
                            <p
                                class="font-display text-4xl font-extrabold"
                                :class="
                                    entry.views === null
                                        ? 'text-muted'
                                        : 'text-artist'
                                "
                            >
                                {{ number(entry.views) }}
                            </p>
                        </div>
                        <button
                            v-if="
                                entry.status !== 'respinsa' &&
                                entry.status !== 'castigatoare'
                            "
                            class="rounded-full border border-line px-4 py-2 text-sm font-semibold text-muted transition hover:border-fan hover:text-fan"
                            @click="reject(entry.id)"
                        >
                            Respinge
                        </button>
                    </div>
                    <EntryGrowth
                        class="sm:col-span-3"
                        :post="entry_growth?.[entry.code]"
                    />
                </article>
            </div>
            <p class="mt-6 border-t border-line pt-4 text-sm text-muted">
                Cifre citite din TikTok și din kit, nu estimări.
            </p>
        </section>
    </main>
</template>
