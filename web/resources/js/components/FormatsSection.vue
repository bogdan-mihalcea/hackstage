<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import PhoneMock from '@/components/PhoneMock.vue';

const formats = [
    {
        number: '01',
        variant: 'pov' as const,
        title: 'Scenă POV',
        description:
            'Un cartonaș alb «POV: …» deschide clipul, iar versurile se luminează cuvânt cu cuvânt.',
    },
    {
        number: '02',
        variant: 'mesaj' as const,
        title: 'Mesaj netrimis',
        description:
            'O bulă de chat rămasă «Netrimis» spune povestea. Fără versuri pe ecran.',
    },
    {
        number: '03',
        variant: 'tranzitie' as const,
        title: 'Tranziție pe accent',
        description: 'Tăietura cade pe cel mai puternic accent din fragment.',
    },
];

const section = ref<HTMLElement | null>(null);
let mm: gsap.MatchMedia | undefined;

onMounted(() => {
    gsap.registerPlugin(ScrollTrigger);
    mm = gsap.matchMedia(section.value ?? undefined);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
        const root = section.value;
        if (!root) return;

        gsap.from(root.querySelectorAll('.format-card'), {
            y: 80,
            rotation: (index) => (index === 1 ? 6 : -6),
            autoAlpha: 0,
            duration: 0.75,
            stagger: 0.15,
            ease: 'power3.out',
            scrollTrigger: {
                trigger: root,
                start: 'top 82%',
                toggleActions: 'play none none reverse',
            },
        });
    });
});

onBeforeUnmount(() => mm?.revert());
</script>

<template>
    <section
        id="formate"
        ref="section"
        class="mx-auto max-w-6xl px-5 py-20 sm:py-28"
    >
        <p class="text-sm font-bold text-ai">Formate</p>
        <h2
            class="mt-2 max-w-3xl font-display text-[clamp(2rem,4vw,3rem)] leading-tight font-extrabold"
        >
            Trei formate, recunoscute din prima secundă.
        </h2>
        <p class="mt-3 max-w-2xl leading-relaxed text-muted">
            Două fragmente din piesă, fiecare în trei formate: șase clipuri
            verticale.
        </p>

        <div class="mt-12 grid gap-5 md:grid-cols-3 md:items-start md:gap-6">
            <article
                v-for="(format, index) in formats"
                :key="format.variant"
                class="format-card relative overflow-hidden rounded-3xl border border-line bg-surface p-5 sm:p-6"
                :class="{
                    'md:mt-10': index === 1,
                    'md:mt-3': index === 2,
                }"
            >
                <span
                    class="format-number pointer-events-none absolute top-3 right-5 font-display text-6xl leading-none font-extrabold"
                    aria-hidden="true"
                    >{{ format.number }}</span
                >
                <div class="relative mx-auto w-[62%] max-w-[13rem]">
                    <PhoneMock :variant="format.variant" />
                </div>
                <div class="relative mt-5">
                    <h3 class="font-display text-xl font-extrabold">
                        {{ format.title }}
                    </h3>
                    <p class="mt-2 text-sm leading-relaxed text-muted">
                        {{ format.description }}
                    </p>
                </div>
            </article>
        </div>
    </section>
</template>

<style scoped>
.format-number {
    color: transparent;
    -webkit-text-stroke: 1px rgb(179 157 255 / 0.5);
}
</style>
