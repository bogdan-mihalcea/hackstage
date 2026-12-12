<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import ClosingBand from '@/components/ClosingBand.vue';
import FestivalSection from '@/components/FestivalSection.vue';
import FormatsSection from '@/components/FormatsSection.vue';
import PhoneMock from '@/components/PhoneMock.vue';
import ProofSection from '@/components/ProofSection.vue';
import StoryScene from '@/components/StoryScene.vue';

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
        timeline.from(
            root.querySelector('.hero-bg'),
            { scale: 1.12, duration: 1.6, ease: 'power2.out' },
            0,
        );
        gsap.to(root.querySelector('.hero-bg'), {
            yPercent: 10,
            ease: 'none',
            scrollTrigger: {
                trigger: root,
                start: 'top top',
                end: 'bottom top',
                scrub: true,
            },
        });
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

        const clips = root.querySelector('.hero-clips');
        const phones = root.querySelectorAll<HTMLElement>('.hero-phone');
        const reveal = gsap.timeline({
            scrollTrigger: { trigger: clips, start: 'top 85%' },
        });
        reveal.from(phones, {
            y: 80,
            autoAlpha: 0,
            rotation: (_index, target) =>
                Number(gsap.getProperty(target, 'rotation')) + 4,
            duration: 0.7,
            stagger: 0.08,
            ease: 'power3.out',
        });
        reveal.from(
            root.querySelector('.hero-badge'),
            { y: 12, autoAlpha: 0, duration: 0.35, ease: 'power3.out' },
            '>-0.3',
        );

        const parallaxPhones = root.querySelectorAll('.hero-phone-parallax');
        gsap.to(parallaxPhones, {
            y: (index) => [-30, -70, -16][index],
            ease: 'none',
            scrollTrigger: {
                trigger: clips,
                start: 'top bottom',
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

    <div ref="hero">
        <section class="relative isolate overflow-hidden">
            <img
                src="/images/landing/hero-festival.webp"
                alt=""
                decoding="async"
                fetchpriority="high"
                class="hero-bg absolute inset-0 -z-20 h-full w-full object-cover object-[64%_center]"
            />
            <div
                class="absolute inset-0 -z-10 bg-linear-to-t from-night via-night/75 to-night/15 lg:bg-linear-to-r lg:from-night lg:via-night/60 lg:to-transparent"
            ></div>
            <div
                class="absolute inset-x-0 bottom-0 -z-10 h-48 bg-linear-to-t from-night to-transparent"
            ></div>

            <div
                class="mx-auto flex min-h-svh max-w-6xl flex-col px-5 lg:min-h-[52rem]"
            >
                <header class="flex min-h-20 items-center justify-between">
                    <a
                        href="/"
                        class="inline-flex min-h-11 items-center font-display text-2xl font-extrabold tracking-tight"
                        >Seed</a
                    >
                    <Link
                        href="/studio"
                        class="inline-flex min-h-11 items-center rounded-full border border-line bg-night/60 px-5 font-semibold text-ink hover:bg-surface"
                    >
                        Studio
                    </Link>
                </header>

                <main class="flex grow flex-col justify-end pb-24 lg:pb-32">
                    <h1
                        class="max-w-3xl text-[clamp(2.5rem,10vw,5.5rem)] leading-[0.95] font-extrabold tracking-tight"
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
                        class="hero-subtitle mt-6 max-w-xl text-lg leading-relaxed text-ink/90"
                    >
                        {{ subtitle }}
                    </p>
                    <div class="hero-actions mt-8 flex flex-wrap gap-3">
                        <Link
                            href="/studio"
                            class="inline-flex min-h-12 items-center justify-center rounded-full bg-artist px-7 text-lg font-semibold text-on-artist"
                        >
                            Încearcă piesa demo
                        </Link>
                        <a
                            href="#formate"
                            class="inline-flex min-h-12 items-center justify-center rounded-full border border-line bg-night/60 px-7 text-lg font-semibold text-ink"
                        >
                            Vezi ce iese
                        </a>
                    </div>
                    <p class="hero-note mt-4 text-sm text-ink/80">
                        Fără cont · Fiecare clip e marcat «Montaj asistat de AI»
                    </p>
                </main>
            </div>
            <p class="absolute right-5 bottom-4 text-xs text-ink/70">
                Imagine generată cu AI
            </p>
        </section>

        <section class="hero-clips relative px-5 pt-10 pb-20 sm:pb-28">
            <figure class="mx-auto max-w-6xl text-center">
                <span
                    class="hero-badge inline-flex min-h-11 items-center rounded-full border border-ai/30 bg-ai/15 px-5 font-semibold text-ai"
                >
                    6 clipuri dintr-o piesă
                </span>
                <div class="mt-8 flex items-center justify-center -space-x-4">
                    <div
                        class="hero-phone-parallax w-[clamp(6rem,29vw,15rem)] flex-none"
                    >
                        <PhoneMock
                            variant="pov"
                            class="hero-phone relative z-0 -rotate-6"
                        />
                    </div>
                    <div
                        class="hero-phone-parallax w-[clamp(6rem,29vw,15rem)] flex-none"
                    >
                        <PhoneMock
                            variant="mesaj"
                            class="hero-phone relative z-10 -rotate-1"
                        />
                    </div>
                    <div
                        class="hero-phone-parallax w-[clamp(6rem,29vw,15rem)] flex-none"
                    >
                        <PhoneMock
                            variant="tranzitie"
                            class="hero-phone relative z-0 rotate-6"
                        />
                    </div>
                </div>
                <figcaption class="mt-8 text-sm leading-relaxed text-muted">
                    Ilustrație a celor trei formate: Scenă POV · Mesaj netrimis
                    · Tranziție pe accent. Imagini generate cu AI.
                </figcaption>
            </figure>
        </section>

        <FormatsSection />
        <StoryScene />
        <FestivalSection />
        <ProofSection />
        <ClosingBand />

        <footer
            class="mx-auto max-w-6xl border-t border-line px-5 py-6 text-sm text-muted"
        >
            Seed · construit la HackStage 2026
        </footer>
    </div>
</template>
