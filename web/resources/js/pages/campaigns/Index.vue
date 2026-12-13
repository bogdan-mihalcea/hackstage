<script setup lang="ts">
import { Head, Link, useForm } from '@inertiajs/vue3';
import StudioHeader from '@/components/StudioHeader.vue';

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
    <StudioHeader />
    <main class="studio-shell pt-6 pb-16 sm:pt-9">
        <header>
            <h1>Campanii</h1>
            <p class="mt-1 max-w-prose text-muted">
                Un premiu legat de un kit aprobat. Înscrierile și cifrele apar
                când există date reale.
            </p>
        </header>

        <section class="mt-6 sm:mt-8">
            <h2>Campanii pornite</h2>
            <ul
                v-if="campaigns.length"
                class="mt-3 divide-y divide-line studio-panel px-4 sm:px-5"
            >
                <li v-for="campaign in campaigns" :key="campaign.id">
                    <Link
                        :href="`/campaigns/${campaign.id}`"
                        class="group studio-control grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl py-4 focus-visible:-outline-offset-2"
                    >
                        <div
                            class="grid min-w-0 items-start gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-4"
                        >
                            <div class="min-w-0">
                                <h3 class="group-hover:underline">
                                    {{ campaign.title }}
                                </h3>
                                <p
                                    class="studio-text-secondary mt-0.5 wrap-anywhere"
                                >
                                    {{ campaign.partner_name }} ·
                                    {{ campaign.kit.artist }} ·
                                    {{ campaign.kit.title }}
                                </p>
                                <p
                                    class="studio-text-secondary mt-1 wrap-anywhere"
                                >
                                    Premiu: {{ campaign.reward }}
                                </p>
                            </div>
                            <span
                                class="studio-tag justify-self-start"
                                :class="{
                                    'studio-tag--artist':
                                        campaign.status === 'activa',
                                }"
                            >
                                {{
                                    campaign.status === 'activa'
                                        ? 'Activă'
                                        : 'Închisă'
                                }}
                            </span>
                        </div>
                        <span aria-hidden="true" class="text-lg text-muted"
                            >›</span
                        >
                    </Link>
                </li>
            </ul>
            <p v-else class="studio-text-secondary mt-3 studio-panel p-5">
                Încă nu există campanii.
            </p>
        </section>

        <section class="mt-6 sm:mt-8">
            <h2>Pornește pe un kit</h2>
            <div
                v-if="kits.length"
                class="mt-3 grid items-start gap-4 min-[900px]:grid-cols-2"
            >
                <form
                    v-for="kit in kits"
                    :key="kit.token"
                    class="grid min-w-0 gap-4 studio-panel p-4 sm:p-5"
                    @submit.prevent="startCampaign(kit)"
                >
                    <div class="min-w-0">
                        <h3>{{ kit.title }}</h3>
                        <p class="studio-text-secondary mt-0.5 wrap-anywhere">
                            {{ kit.artist }}
                        </p>
                    </div>
                    <div class="grid min-w-0 gap-3 sm:grid-cols-2">
                        <div class="min-w-0 sm:col-span-2">
                            <label
                                :for="`campaign-${kit.token}-partner`"
                                class="mb-1.5 block"
                            >
                                Partener
                            </label>
                            <input
                                :id="`campaign-${kit.token}-partner`"
                                v-model="formFor(kit).partner_name"
                                class="block w-full min-w-0 py-2"
                                autocomplete="organization"
                            />
                        </div>
                        <div class="min-w-0 sm:col-span-2">
                            <label
                                :for="`campaign-${kit.token}-title`"
                                class="mb-1.5 block"
                            >
                                Titlul campaniei
                            </label>
                            <input
                                :id="`campaign-${kit.token}-title`"
                                v-model="formFor(kit).title"
                                class="block w-full min-w-0 py-2"
                                :aria-invalid="!!formFor(kit).errors.title"
                                :aria-describedby="
                                    formFor(kit).errors.title
                                        ? `campaign-${kit.token}-title-error`
                                        : undefined
                                "
                            />
                            <p
                                v-if="formFor(kit).errors.title"
                                :id="`campaign-${kit.token}-title-error`"
                                role="alert"
                                class="mt-1 text-(--color-danger)"
                            >
                                {{ formFor(kit).errors.title }}
                            </p>
                        </div>
                        <div class="min-w-0 sm:col-span-2">
                            <label
                                :for="`campaign-${kit.token}-reward`"
                                class="mb-1.5 block"
                            >
                                Premiu
                            </label>
                            <input
                                :id="`campaign-${kit.token}-reward`"
                                v-model="formFor(kit).reward"
                                class="block w-full min-w-0 py-2"
                                placeholder="Ex.: 2 abonamente de 3 zile"
                                :aria-invalid="!!formFor(kit).errors.reward"
                                :aria-describedby="
                                    formFor(kit).errors.reward
                                        ? `campaign-${kit.token}-reward-error`
                                        : undefined
                                "
                            />
                            <p
                                v-if="formFor(kit).errors.reward"
                                :id="`campaign-${kit.token}-reward-error`"
                                role="alert"
                                class="mt-1 text-(--color-danger)"
                            >
                                {{ formFor(kit).errors.reward }}
                            </p>
                        </div>
                        <div class="min-w-0">
                            <label
                                :for="`campaign-${kit.token}-hashtag`"
                                class="mb-1.5 block"
                            >
                                Hashtag
                            </label>
                            <input
                                :id="`campaign-${kit.token}-hashtag`"
                                v-model="formFor(kit).hashtag"
                                class="block w-full min-w-0 py-2"
                                placeholder="#seedfest"
                            />
                        </div>
                        <div class="min-w-0">
                            <label
                                :for="`campaign-${kit.token}-deadline`"
                                class="mb-1.5 block"
                            >
                                Termen
                            </label>
                            <input
                                :id="`campaign-${kit.token}-deadline`"
                                v-model="formFor(kit).ends_at"
                                type="datetime-local"
                                class="block w-full min-w-0 py-2"
                            />
                        </div>
                        <div class="min-w-0">
                            <label
                                :for="`campaign-${kit.token}-winners`"
                                class="mb-1.5 block"
                            >
                                Număr de câștigători
                            </label>
                            <input
                                :id="`campaign-${kit.token}-winners`"
                                v-model.number="formFor(kit).winners_count"
                                type="number"
                                min="1"
                                class="block w-full min-w-0 py-2"
                            />
                        </div>
                        <div class="min-w-0">
                            <label
                                :for="`campaign-${kit.token}-rules`"
                                class="mb-1.5 block"
                            >
                                Reguli scurte
                            </label>
                            <textarea
                                :id="`campaign-${kit.token}-rules`"
                                v-model="formFor(kit).rules"
                                rows="2"
                                class="block w-full min-w-0 py-2"
                                placeholder="Cum se ridică premiul?"
                            />
                        </div>
                    </div>
                    <button
                        type="submit"
                        :disabled="formFor(kit).processing"
                        class="studio-primary min-[900px]:justify-self-start"
                    >
                        {{
                            formFor(kit).processing
                                ? 'Se pornește…'
                                : 'Pornește campania'
                        }}
                    </button>
                </form>
            </div>
            <p v-else class="studio-text-secondary mt-3 studio-panel p-5">
                Nu există kituri fără campanie. Emite mai întâi un kit din
                studio.
            </p>
        </section>
    </main>
</template>
