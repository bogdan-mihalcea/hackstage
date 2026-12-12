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
    <section
        id="dovada"
        ref="root"
        class="flex min-h-svh flex-col bg-night lg:h-svh lg:min-h-[40rem]"
    >
        <div
            class="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-5 py-4 lg:py-[clamp(1rem,4svh,3rem)]"
        >
            <p
                class="mb-2 text-sm font-bold tracking-[0.16em] text-artist uppercase lg:mb-3"
            >
                Dovada
            </p>
            <h2
                class="max-w-4xl font-display text-[clamp(2rem,4.5vw,4rem)] leading-[1] font-extrabold tracking-[-0.045em]"
            >
                Nu ne crede pe cuvânt. Încearcă.
            </h2>
            <p
                class="mt-3 max-w-2xl text-sm leading-relaxed text-muted sm:text-base lg:mt-4 lg:text-lg"
            >
                Tot ce vezi mai jos se poate verifica în demo, pe piesa de
                probă.
            </p>
            <div
                class="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-4 lg:mt-[clamp(1rem,3svh,2rem)] lg:grid-cols-3 lg:gap-[clamp(0.75rem,1.5svh,1.25rem)]"
            >
                <article
                    v-for="item in proofItems"
                    :key="item.title"
                    class="proof-card flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 lg:min-h-[clamp(10rem,27svh,18rem)] lg:items-start lg:rounded-3xl lg:p-[clamp(1rem,2.4svh,1.75rem)]"
                >
                    <span
                        class="check-mark grid size-9 shrink-0 place-items-center rounded-full bg-artist/15 font-display text-xl font-extrabold text-artist lg:mb-[clamp(0.5rem,1.5svh,1.25rem)] lg:size-[clamp(3rem,8svh,4.5rem)] lg:text-3xl"
                        >✓</span
                    >
                    <div class="min-w-0 flex-1">
                        <h3
                            class="font-display text-base leading-tight font-extrabold lg:text-[clamp(1rem,1.8svh,1.4rem)]"
                        >
                            {{ item.title }}
                        </h3>
                        <p
                            class="mt-1 text-[13px] leading-snug text-muted lg:mt-3 lg:text-[clamp(0.8rem,1.5svh,1rem)] lg:leading-relaxed"
                        >
                            {{ item.detail }}
                        </p>
                    </div>
                </article>
                <article
                    class="proof-card flex flex-col items-start justify-between gap-2 rounded-2xl border border-line bg-surface p-2.5 lg:min-h-[clamp(10rem,27svh,18rem)] lg:gap-4 lg:rounded-3xl lg:p-[clamp(1rem,2.4svh,1.75rem)]"
                >
                    <h3
                        class="font-display text-lg leading-tight font-extrabold lg:text-[clamp(1.25rem,2.2svh,1.75rem)]"
                    >
                        Piesa demo te așteaptă.
                    </h3>
                    <Link
                        href="/studio"
                        class="inline-flex min-h-11 items-center rounded-full border border-artist/40 bg-artist/15 px-4 py-2 text-sm font-bold text-artist transition-colors hover:bg-artist/25 focus-visible:outline-artist lg:px-5 lg:py-3"
                        >Deschide studioul</Link
                    >
                </article>
            </div>
            <p
                class="mt-3 text-xs leading-relaxed text-muted lg:mt-[clamp(0.75rem,2svh,1.5rem)] lg:text-sm"
            >
                Prototip construit în 24 de ore la HackStage 2026. Nu afișăm
                cifre pe care nu le-am măsurat.
            </p>
        </div>
    </section>
</template>
