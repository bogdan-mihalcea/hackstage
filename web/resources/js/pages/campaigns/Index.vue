<script setup lang="ts">
import { Head, Link, useForm } from '@inertiajs/vue3';

type CampaignSummary = {
    id: number;
    partner_name: string;
    title: string;
    reward: string;
    status: string;
    ends_at: string | null;
    kit: { title: string; artist: string };
};

type KitSummary = { token: string; title: string; artist: string };
type CampaignForm = {
    partner_name: string;
    title: string;
    reward: string;
    rules: string;
    hashtag: string;
    ends_at: string;
    winners_count: number;
};

defineProps<{ campaigns: CampaignSummary[]; kits: KitSummary[] }>();

const forms: Record<string, ReturnType<typeof useForm<CampaignForm>>> = {};

function formFor(kit: KitSummary): ReturnType<typeof useForm<CampaignForm>> {
    if (!forms[kit.token]) {
        forms[kit.token] = useForm<CampaignForm>({
            partner_name: 'Festival demo',
            title: `Fă-ți clipul pe «${kit.title}» și câștigă`,
            reward: '',
            rules: '',
            hashtag: '',
            ends_at: '',
            winners_count: 1,
        });
    }

    return forms[kit.token];
}

function startCampaign(kit: KitSummary) {
    formFor(kit).post(`/kits/${encodeURIComponent(kit.token)}/campaign`);
}
</script>

<template>
    <Head title="Campanii" />
    <main class="mx-auto min-h-screen max-w-7xl px-4 py-8 sm:px-8 sm:py-12">
        <header class="mb-10 flex flex-wrap items-end justify-between gap-5">
            <div>
                <p class="text-sm font-bold tracking-[0.22em] text-fan">
                    SEED · PARTENERI
                </p>
                <h1 class="mt-3 text-4xl font-extrabold sm:text-6xl">
                    Campanii
                </h1>
                <p class="mt-3 max-w-2xl text-lg text-muted">
                    Un premiu legat de un kit aprobat. Înscrierile și cifrele
                    apar când există date reale.
                </p>
            </div>
            <Link
                href="/studio"
                class="rounded-full border border-line bg-surface px-5 py-3 font-semibold text-ink transition hover:bg-raised"
                >Înapoi la studio</Link
            >
        </header>

        <section class="mb-12">
            <div class="mb-5 flex items-center gap-3">
                <span class="h-2.5 w-2.5 rounded-full bg-fan" />
                <h2 class="text-2xl font-bold sm:text-3xl">Campanii pornite</h2>
            </div>
            <div v-if="campaigns.length" class="grid gap-4 md:grid-cols-2">
                <Link
                    v-for="campaign in campaigns"
                    :key="campaign.id"
                    :href="`/campaigns/${campaign.id}`"
                    class="group rounded-3xl border border-line bg-surface p-6 transition hover:border-fan/60 hover:bg-raised sm:p-7"
                >
                    <div class="flex items-start justify-between gap-4">
                        <div>
                            <p class="text-sm font-semibold text-fan">
                                {{ campaign.partner_name }}
                            </p>
                            <h3 class="mt-2 text-2xl leading-tight font-bold">
                                {{ campaign.title }}
                            </h3>
                        </div>
                        <span
                            class="shrink-0 rounded-full bg-raised px-3 py-1 text-sm font-bold text-muted"
                            >{{
                                campaign.status === 'activa'
                                    ? 'Activă'
                                    : 'Închisă'
                            }}</span
                        >
                    </div>
                    <p class="mt-5 text-muted">
                        {{ campaign.kit.artist }} · {{ campaign.kit.title }}
                    </p>
                    <div
                        class="mt-5 flex items-center justify-between border-t border-line pt-4"
                    >
                        <span class="font-semibold"
                            >Premiu: {{ campaign.reward }}</span
                        >
                        <span
                            aria-hidden="true"
                            class="text-xl text-fan transition group-hover:translate-x-1"
                            >→</span
                        >
                    </div>
                </Link>
            </div>
            <p
                v-else
                class="rounded-3xl border border-dashed border-line bg-surface/60 p-7 text-lg text-muted"
            >
                Încă nu există campanii.
            </p>
        </section>

        <section>
            <div class="mb-5 flex items-center gap-3">
                <span class="h-2.5 w-2.5 rounded-full bg-artist" />
                <h2 class="text-2xl font-bold sm:text-3xl">
                    Pornește pe un kit
                </h2>
            </div>
            <div v-if="kits.length" class="grid gap-5 lg:grid-cols-2">
                <form
                    v-for="kit in kits"
                    :key="kit.token"
                    class="rounded-3xl border border-line bg-surface p-5 sm:p-7"
                    @submit.prevent="startCampaign(kit)"
                >
                    <div class="mb-6">
                        <p class="text-sm font-semibold text-muted">
                            {{ kit.artist }}
                        </p>
                        <h3 class="mt-1 text-2xl font-bold">{{ kit.title }}</h3>
                    </div>
                    <div class="grid gap-4 sm:grid-cols-2">
                        <label
                            class="text-sm font-semibold text-muted sm:col-span-2"
                            >Partener
                            <input
                                v-model="formFor(kit).partner_name"
                                class="mt-2 w-full rounded-xl border border-line bg-night px-4 py-3 text-base text-ink"
                                autocomplete="organization"
                            />
                        </label>
                        <label
                            class="text-sm font-semibold text-muted sm:col-span-2"
                            >Titlul campaniei
                            <input
                                v-model="formFor(kit).title"
                                class="mt-2 w-full rounded-xl border border-line bg-night px-4 py-3 text-base text-ink"
                            />
                            <span
                                v-if="formFor(kit).errors.title"
                                class="mt-1 block text-fan"
                                >{{ formFor(kit).errors.title }}</span
                            >
                        </label>
                        <label
                            class="text-sm font-semibold text-muted sm:col-span-2"
                            >Premiu
                            <input
                                v-model="formFor(kit).reward"
                                class="mt-2 w-full rounded-xl border border-line bg-night px-4 py-3 text-base text-ink"
                                placeholder="Ex.: 2 abonamente de 3 zile"
                            />
                            <span
                                v-if="formFor(kit).errors.reward"
                                class="mt-1 block text-fan"
                                >{{ formFor(kit).errors.reward }}</span
                            >
                        </label>
                        <label class="text-sm font-semibold text-muted"
                            >Hashtag
                            <input
                                v-model="formFor(kit).hashtag"
                                class="mt-2 w-full rounded-xl border border-line bg-night px-4 py-3 text-base text-ink"
                                placeholder="#seedfest"
                            />
                        </label>
                        <label class="text-sm font-semibold text-muted"
                            >Termen
                            <input
                                v-model="formFor(kit).ends_at"
                                type="datetime-local"
                                class="mt-2 w-full rounded-xl border border-line bg-night px-3 py-3 text-base text-ink"
                            />
                        </label>
                        <label class="text-sm font-semibold text-muted"
                            >Număr de câștigători
                            <input
                                v-model.number="formFor(kit).winners_count"
                                type="number"
                                min="1"
                                class="mt-2 w-full rounded-xl border border-line bg-night px-4 py-3 text-base text-ink"
                            />
                        </label>
                        <label class="text-sm font-semibold text-muted"
                            >Reguli scurte
                            <textarea
                                v-model="formFor(kit).rules"
                                rows="2"
                                class="mt-2 w-full resize-y rounded-xl border border-line bg-night px-4 py-3 text-base text-ink"
                                placeholder="Cum se ridică premiul?"
                            />
                        </label>
                    </div>
                    <button
                        :disabled="formFor(kit).processing"
                        class="mt-6 min-h-12 w-full rounded-full bg-artist px-6 py-3 font-bold text-on-artist transition hover:brightness-110 disabled:opacity-50"
                    >
                        {{
                            formFor(kit).processing
                                ? 'Se pornește…'
                                : 'Pornește campania'
                        }}
                    </button>
                </form>
            </div>
            <p
                v-else
                class="rounded-3xl border border-dashed border-line bg-surface/60 p-7 text-lg text-muted"
            >
                Nu există kituri fără campanie. Emite mai întâi un kit din
                studio.
            </p>
        </section>
    </main>
</template>
