<script setup lang="ts">
import { Head, Link, router } from '@inertiajs/vue3';
import { onBeforeUnmount, onMounted } from 'vue';
import StudioHeader from '@/components/StudioHeader.vue';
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
    <StudioHeader />
    <main class="studio-shell grid gap-6 pt-6 pb-16 sm:gap-8 sm:pt-9">
        <Link
            href="/campaigns"
            class="studio-secondary gap-2 justify-self-start"
        >
            <span aria-hidden="true">←</span> Campanii
        </Link>

        <div
            class="grid min-w-0 gap-4 min-[900px]:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]"
        >
            <header class="grid min-w-0 gap-4 studio-panel p-4 sm:p-5">
                <div class="min-w-0">
                    <p class="studio-text-secondary mb-1 wrap-anywhere">
                        {{ campaign.partner_name }} · Pagina organizatorului
                    </p>
                    <h1>{{ campaign.title }}</h1>
                    <p class="mt-1 wrap-anywhere text-muted">
                        {{ campaign.artist }} · {{ campaign.kit_title }}
                    </p>
                    <div
                        class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1"
                    >
                        <span
                            class="studio-tag"
                            :class="{ 'studio-tag--artist': campaign.is_open }"
                        >
                            {{ campaign.status }}
                        </span>
                        <span
                            v-if="campaign.hashtag"
                            class="studio-text-secondary wrap-anywhere"
                        >
                            {{ campaign.hashtag }}
                        </span>
                    </div>
                </div>
                <dl
                    class="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 gap-y-2"
                >
                    <dt>Premiu</dt>
                    <dd class="font-medium wrap-anywhere text-ink">
                        {{ campaign.reward }}
                    </dd>
                    <dt>Termen</dt>
                    <dd class="font-medium text-ink">
                        {{ deadline(campaign.ends_at) }}
                    </dd>
                </dl>
                <p
                    v-if="campaign.rules"
                    class="max-w-prose wrap-anywhere text-ink"
                >
                    {{ campaign.rules }}
                </p>
            </header>

            <section
                class="grid min-w-0 content-start gap-2 studio-panel p-4 sm:p-5"
            >
                <p class="studio-label">Vizualizări măsurate</p>
                <p class="studio-value text-[28px] leading-[34px]">
                    {{ total_views === null ? '—' : number(total_views) }}
                </p>
                <p v-if="total_views === null" class="text-muted">
                    Se citesc din TikTok după ce fanul își conectează contul
                </p>
                <p v-else class="text-muted">
                    Totalul înscrierilor cu cifre citite din TikTok.
                </p>
                <p class="studio-text-secondary mt-2">
                    Cifre citite din TikTok și din kit, nu estimări.
                </p>
            </section>
        </div>

        <section class="min-w-0">
            <div
                class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"
            >
                <h2>Pâlnia campaniei</h2>
                <p class="studio-text-secondary">
                    Numărători din kit și înscrieri înregistrate.
                </p>
            </div>
            <dl
                class="studio-stat-strip mt-3 grid studio-panel px-4 max-sm:*:px-0! sm:grid-cols-6 sm:px-2"
            >
                <div
                    v-for="(metric, index) in [
                        { label: 'Deschideri', value: funnel.opens },
                        { label: 'Filmări trimise', value: funnel.clips },
                        { label: 'Clipuri gata', value: funnel.ready },
                        { label: 'Salvate', value: funnel.saved },
                        { label: 'Înscrieri', value: funnel.entries },
                        {
                            label: 'Cu cifre din TikTok',
                            value: funnel.measured,
                        },
                    ]"
                    :key="metric.label"
                    class="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1 py-3 nth-2:max-sm:border-t nth-2:max-sm:border-line sm:flex sm:flex-col sm:items-start sm:px-3 sm:py-0"
                >
                    <dt>{{ metric.label }}</dt>
                    <dd
                        class="studio-value text-xl sm:order-first sm:text-[28px] sm:leading-[34px]"
                    >
                        {{ number(metric.value) }}
                    </dd>
                    <dd
                        v-if="index === 0"
                        class="studio-text-secondary col-span-2"
                    >
                        din care {{ number(funnel.scans) }} scanări QR
                    </dd>
                </div>
            </dl>
        </section>

        <section class="min-w-0 studio-panel p-4 sm:p-5">
            <div
                class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
            >
                <h2>Postări înscrise</h2>
                <div class="flex flex-wrap gap-2">
                    <button
                        type="button"
                        class="studio-primary"
                        @click="chooseWinners(campaign.id)"
                    >
                        Alege câștigătorii
                    </button>
                    <button
                        v-if="campaign.is_open"
                        type="button"
                        class="studio-secondary"
                        @click="closeCampaign(campaign.id)"
                    >
                        Închide campania
                    </button>
                </div>
            </div>

            <p
                v-if="notice"
                class="mt-4 rounded-xl bg-(--fill) px-4 py-3 text-ink"
            >
                {{ notice }}
            </p>

            <p
                v-if="entries.length === 0"
                class="px-4 py-8 text-center text-muted"
            >
                Încă nu s-a înscris nimeni. Înscrierile apar aici imediat.
            </p>

            <div v-else class="mt-2 divide-y divide-line">
                <article
                    v-for="(entry, index) in entries"
                    :key="entry.id"
                    class="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-3 py-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-4"
                >
                    <div class="flex items-center gap-2 sm:gap-3">
                        <span class="min-w-5 text-sm text-muted tabular-nums">{{
                            String(index + 1).padStart(2, '0')
                        }}</span>
                        <img
                            v-if="entry.post_thumbnail_url"
                            :src="entry.post_thumbnail_url"
                            :alt="entry.post_title || 'Miniatura postării'"
                            class="h-20 w-14 rounded-lg bg-raised object-cover sm:h-24 sm:w-16"
                        />
                        <div
                            v-else
                            class="flex h-20 w-14 items-center justify-center rounded-lg bg-raised text-xs font-medium text-muted sm:h-24 sm:w-16"
                        >
                            TikTok
                        </div>
                    </div>

                    <div class="min-w-0">
                        <div
                            class="flex flex-wrap items-center gap-x-2 gap-y-1"
                        >
                            <a
                                :href="entry.post_url"
                                target="_blank"
                                rel="noopener noreferrer"
                                class="studio-control inline-flex max-w-full min-w-0 items-center rounded-sm font-semibold text-ink underline decoration-line underline-offset-4 hover:decoration-current"
                            >
                                <span class="truncate">{{
                                    entry.post_author
                                        ? `@${entry.post_author}`
                                        : 'Postare TikTok'
                                }}</span>
                            </a>
                            <span
                                class="studio-tag"
                                :class="{
                                    'studio-tag--artist':
                                        entry.status === 'castigatoare',
                                    'text-red-200': entry.status === 'respinsa',
                                }"
                            >
                                {{ statusLabel(entry.status) }}
                            </span>
                            <span
                                class="studio-text-secondary wrap-anywhere tabular-nums"
                                >{{ entry.code }}</span
                            >
                        </div>
                        <p
                            class="studio-text-secondary mt-1 line-clamp-2 wrap-anywhere"
                        >
                            {{
                                entry.post_title || entry.note || entry.post_url
                            }}
                        </p>
                        <p
                            v-if="entry.tiktok_account_name"
                            class="studio-text-secondary mt-1 wrap-anywhere"
                        >
                            Cont TikTok · {{ entry.tiktok_account_name }}
                        </p>
                        <p
                            v-if="entry.note"
                            class="studio-text-secondary mt-1 wrap-anywhere"
                        >
                            {{ entry.note }}
                        </p>
                        <div
                            class="studio-text-secondary mt-3 flex flex-wrap gap-x-4 gap-y-1 tabular-nums"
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
                        class="col-span-2 flex flex-wrap items-center justify-between gap-2 sm:col-span-1 sm:flex-col sm:items-end"
                    >
                        <div
                            class="order-last ml-auto text-right sm:order-none"
                        >
                            <p class="studio-label">Vizualizări</p>
                            <p
                                class="text-xl font-semibold text-ink tabular-nums"
                            >
                                {{ number(entry.views) }}
                            </p>
                        </div>
                        <button
                            v-if="
                                entry.status !== 'respinsa' &&
                                entry.status !== 'castigatoare'
                            "
                            type="button"
                            class="studio-secondary"
                            @click="reject(entry.id)"
                        >
                            Respinge
                        </button>
                    </div>
                    <EntryGrowth
                        class="col-span-2 sm:col-span-3"
                        :post="entry_growth?.[entry.code]"
                    />
                </article>
            </div>
            <p class="studio-text-secondary mt-2 border-t border-line pt-4">
                Cifre citite din TikTok și din kit, nu estimări.
            </p>
        </section>
    </main>
</template>
