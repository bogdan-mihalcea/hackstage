<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { Link } from '@inertiajs/vue3';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const proofItems = [
    {
        title: 'Clipuri randate pe server',
        detail: 'MP4 vertical, 1080 × 1920, din piesa demo.',
    },
    {
        title: 'Corectura în cuvinte',
        detail: 'Scrii ce vrei schimbat și vezi «Ce am înțeles» înainte de randare.',
    },
    {
        title: 'Originalul rămâne',
        detail: 'Fiecare corectură e o versiune nouă. Tu aprobi una.',
    },
    {
        title: 'Clipul fanului, pe telefonul lui',
        detail: 'Fanul scanează codul QR, filmează și își salvează MP4-ul.',
    },
    {
        title: 'Marcat cinstit',
        detail: 'Fiecare clip poartă eticheta «Montaj asistat de AI».',
    },
];
const root = ref<HTMLElement | null>(null);
let mm: gsap.MatchMedia | undefined;

onMounted(() => {
    gsap.registerPlugin(ScrollTrigger);
    mm = gsap.matchMedia(root.value ?? undefined);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
        const section = root.value;
        if (!section) return;
        const cards = Array.from(
            section.querySelectorAll<HTMLElement>('.proof-card'),
        );
        const desktop = window.matchMedia('(min-width: 768px)').matches;
        const timeline = gsap.timeline({
            scrollTrigger: {
                trigger: section,
                start: 'top 78%',
                toggleActions: 'play none none reverse',
            },
        });
        cards.forEach((card, index) => {
            const start = index * 0.16;
            timeline.fromTo(
                card,
                { y: 60, autoAlpha: 0, rotation: 0 },
                {
                    y: 0,
                    autoAlpha: 1,
                    rotation: desktop ? (index % 2 ? -1.5 : 1.5) : 0,
                    duration: 0.58,
                    ease: 'power3.out',
                },
                start,
            );
            const check = card.querySelector<HTMLElement>('.check-mark');
            if (check)
                timeline.fromTo(
                    check,
                    { scale: 0 },
                    {
                        scale: 1,
                        duration: 0.42,
                        ease: 'back.out(2.5)',
                    },
                    start + 0.42,
                );
        });
    });
});

onBeforeUnmount(() => mm?.revert());
</script>

<template>
    <section id="dovada" ref="root" class="bg-night py-20 sm:py-28">
        <div class="mx-auto max-w-6xl px-5">
            <p
                class="mb-3 text-sm font-bold tracking-[0.16em] text-artist uppercase"
            >
                Dovada
            </p>
            <h2
                class="max-w-4xl font-display text-[clamp(2rem,4.5vw,4rem)] leading-[1] font-extrabold tracking-[-0.045em]"
            >
                Nu ne crede pe cuvânt. Încearcă.
            </h2>
            <p
                class="mt-4 max-w-2xl text-base leading-relaxed text-muted sm:text-lg"
            >
                Tot ce vezi mai jos se poate verifica în demo, pe piesa de
                probă.
            </p>
            <div
                class="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5"
            >
                <article
                    v-for="item in proofItems"
                    :key="item.title"
                    class="proof-card rounded-3xl border border-line bg-surface p-6 sm:min-h-52 sm:p-7"
                >
                    <span
                        class="check-mark mb-5 grid size-12 place-items-center rounded-full bg-artist/15 font-display text-2xl font-extrabold text-artist"
                        >✓</span
                    >
                    <h3
                        class="font-display text-xl leading-tight font-extrabold"
                    >
                        {{ item.title }}
                    </h3>
                    <p
                        class="mt-3 text-sm leading-relaxed text-muted sm:text-base"
                    >
                        {{ item.detail }}
                    </p>
                </article>
                <article
                    class="proof-card flex min-h-52 flex-col items-start justify-between rounded-3xl border border-line bg-surface p-6 sm:p-7"
                >
                    <h3
                        class="font-display text-2xl leading-tight font-extrabold"
                    >
                        Piesa demo te așteaptă.
                    </h3>
                    <Link
                        href="/studio"
                        class="mt-6 inline-flex min-h-11 items-center rounded-full border border-artist/40 bg-artist/15 px-5 py-3 text-sm font-bold text-artist transition-colors hover:bg-artist/25 focus-visible:outline-artist"
                        >Deschide studioul</Link
                    >
                </article>
            </div>
            <p class="mt-8 text-sm leading-relaxed text-muted">
                Prototip construit în 24 de ore la HackStage 2026. Nu afișăm
                cifre pe care nu le-am măsurat.
            </p>
        </div>
    </section>
</template>
