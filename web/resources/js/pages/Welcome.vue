<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import EnergyBars from '@/components/EnergyBars.vue';
import PhoneMock from '@/components/PhoneMock.vue';

const subtitle =
    'Seed găsește cele mai bune 7–15 secunde din piesă și montează clipuri verticale, iar fanii își fac propria versiune dintr-un cod QR. Tu doar aprobi.';

const hero = ref<HTMLElement | null>(null);
let mm: gsap.MatchMedia | undefined;

onMounted(() => {
    gsap.registerPlugin(ScrollTrigger);
    mm = gsap.matchMedia(hero.value ?? undefined);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
        const root = hero.value;
        if (!root) return;

        const timeline = gsap.timeline();
        timeline.from(root.querySelectorAll('.hero-line'), {
            yPercent: 105,
            duration: 0.7,
            stagger: 0.09,
            ease: 'power3.out',
        });
        timeline.from(
            root.querySelectorAll('.hero-subtitle, .hero-actions, .hero-note'),
            {
                y: 16,
                autoAlpha: 0,
                duration: 0.45,
                stagger: 0.06,
                ease: 'power3.out',
            },
            0.2,
        );

        const phones = root.querySelectorAll<HTMLElement>('.hero-phone');
        timeline.from(
            phones,
            {
                y: 60,
                autoAlpha: 0,
                rotation: (_index, target) =>
                    Number(gsap.getProperty(target, 'rotation')) + 4,
                duration: 0.7,
                stagger: 0.08,
                ease: 'power3.out',
            },
            0.15,
        );
        timeline.from(
            root.querySelector('.hero-badge'),
            { y: 12, autoAlpha: 0, duration: 0.35, ease: 'power3.out' },
            '>-0.05',
        );

        const parallaxPhones = root.querySelectorAll('.hero-phone-parallax');
        gsap.to(parallaxPhones, {
            y: (index) => [-40, -80, -24][index],
            ease: 'none',
            scrollTrigger: {
                trigger: root,
                start: 'top top',
                end: 'bottom top',
                scrub: true,
            },
        });
    });
});

onBeforeUnmount(() => mm?.revert());
</script>

<template>
    <Head title="Lansezi o piesă. Primești clipuri.">
        <meta name="description" :content="subtitle" />
    </Head>

    <div class="mx-auto max-w-6xl px-5">
        <header
            class="flex min-h-20 items-center justify-between border-b border-line"
        >
            <a
                href="/"
                class="inline-flex min-h-11 items-center font-display text-2xl font-extrabold tracking-tight"
                >Seed</a
            >
            <Link
                href="/studio"
                class="inline-flex min-h-11 items-center rounded-full px-5 text-muted hover:bg-surface hover:text-ink"
            >
                Studio
            </Link>
        </header>

        <main>
            <section
                ref="hero"
                class="grid gap-12 py-16 sm:py-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center lg:gap-8 lg:py-24"
            >
                <div>
                    <h1
                        class="max-w-3xl text-[clamp(2.5rem,10vw,4.75rem)] leading-[0.95] font-extrabold tracking-tight"
                    >
                        <span
                            class="-mb-[0.14em] block overflow-hidden pt-[0.08em] pb-[0.14em]"
                            ><span class="hero-line block"
                                >Lansezi o piesă.</span
                            ></span
                        >
                        <span
                            class="-mb-[0.14em] block overflow-hidden pt-[0.08em] pb-[0.14em]"
                            ><span class="hero-line block"
                                >Primești
                                <span class="text-ai">clipuri.</span></span
                            ></span
                        >
                        <span
                            class="-mb-[0.14em] block overflow-hidden pt-[0.08em] pb-[0.14em]"
                            ><span class="hero-line block"
                                ><span class="text-fan">Fanii</span> fac
                                restul.</span
                            ></span
                        >
                    </h1>
                    <p
                        class="hero-subtitle mt-6 max-w-xl text-lg leading-relaxed text-muted"
                    >
                        {{ subtitle }}
                    </p>
                    <div class="hero-actions mt-8 flex flex-wrap gap-3">
                        <Link
                            href="/studio"
                            class="inline-flex min-h-11 items-center justify-center rounded-full bg-artist px-6 font-semibold text-on-artist"
                        >
                            Încearcă piesa demo
                        </Link>
                        <a
                            href="#ce-iese"
                            class="inline-flex min-h-11 items-center justify-center rounded-full border border-line bg-surface px-6 font-semibold text-ink"
                        >
                            Vezi ce iese
                        </a>
                    </div>
                    <p class="hero-note mt-4 text-sm text-muted">
                        Fără cont · Fiecare clip e marcat «Montaj asistat de AI»
                    </p>
                </div>
                <figure class="min-w-0 text-center">
                    <span
                        class="hero-badge inline-flex min-h-11 items-center rounded-full border border-ai/30 bg-ai/15 px-4 text-sm font-semibold text-ai"
                    >
                        6 clipuri dintr-o piesă
                    </span>
                    <div
                        class="mt-5 flex items-center justify-center -space-x-4"
                    >
                        <div
                            class="hero-phone-parallax w-[clamp(5rem,27vw,11.5rem)] flex-none"
                        >
                            <PhoneMock
                                variant="pov"
                                class="hero-phone relative z-0 w-[clamp(5rem,27vw,11.5rem)] -rotate-6"
                            />
                        </div>
                        <div
                            class="hero-phone-parallax w-[clamp(5rem,27vw,11.5rem)] flex-none"
                        >
                            <PhoneMock
                                variant="mesaj"
                                class="hero-phone relative z-10 w-[clamp(5rem,27vw,11.5rem)] -rotate-1"
                            />
                        </div>
                        <div
                            class="hero-phone-parallax w-[clamp(5rem,27vw,11.5rem)] flex-none"
                        >
                            <PhoneMock
                                variant="tranzitie"
                                class="hero-phone relative z-0 w-[clamp(5rem,27vw,11.5rem)] rotate-6"
                            />
                        </div>
                    </div>
                    <figcaption class="mt-5 text-sm leading-relaxed text-muted">
                        Ilustrație a celor trei formate: Scenă POV · Mesaj
                        netrimis · Tranziție pe accent. Imagini generate cu AI.
                    </figcaption>
                </figure>
            </section>

            <section
                id="ce-iese"
                class="scroll-mt-8 border-t border-line py-14 sm:py-16"
            >
                <h2 class="text-3xl font-bold tracking-tight sm:text-4xl">
                    Ce iese dintr-o piesă
                </h2>
                <ol class="mt-7 flex flex-wrap gap-3">
                    <li
                        class="rounded-full border border-artist/30 bg-artist/15 px-4 py-3 text-sm font-medium text-artist"
                    >
                        1 Tu încarci piesa
                    </li>
                    <li
                        class="rounded-full border border-ai/30 bg-ai/15 px-4 py-3 text-sm font-medium text-ai"
                    >
                        2 AI-ul alege și montează
                    </li>
                    <li
                        class="rounded-full border border-artist/30 bg-artist/15 px-4 py-3 text-sm font-medium text-artist"
                    >
                        3 Tu corectezi și aprobi
                    </li>
                    <li
                        class="rounded-full border border-fan/30 bg-fan/15 px-4 py-3 text-sm font-medium text-fan"
                    >
                        4 Fanii își fac versiunea
                    </li>
                </ol>
                <div
                    class="mt-8 rounded-2xl border border-line bg-surface p-6 sm:p-8"
                >
                    <p class="text-xl font-semibold">
                        2 fragmente × 3 formate = 6 clipuri
                    </p>
                    <ul class="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-muted">
                        <li>Scenă POV</li>
                        <li>Mesaj netrimis</li>
                        <li>Tranziție pe accent</li>
                    </ul>
                </div>
            </section>

            <div class="border-y border-line py-8" aria-hidden="true">
                <EnergyBars />
            </div>

            <section class="border-t border-line py-16 sm:py-20">
                <p
                    class="font-display text-5xl leading-[0.95] font-extrabold tracking-tight sm:text-6xl lg:text-7xl"
                >
                    Seed‑ul nostru,<br />feed‑ul vostru.
                </p>
            </section>
        </main>

        <footer class="border-t border-line py-6 text-sm text-muted">
            Seed · construit la HackStage 2026
        </footer>
    </div>
</template>
