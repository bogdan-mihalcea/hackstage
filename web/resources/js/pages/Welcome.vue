<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import { ref } from 'vue';
import ClosingBand from '@/components/ClosingBand.vue';
import EnergyBars from '@/components/EnergyBars.vue';
import FestivalSection from '@/components/FestivalSection.vue';
import FormatsSection from '@/components/FormatsSection.vue';
import PhoneMock from '@/components/PhoneMock.vue';
import ProofSection from '@/components/ProofSection.vue';
import Sticker from '@/components/Sticker.vue';
import StoryScene from '@/components/StoryScene.vue';

const subtitle =
    'Seed găsește cele mai bune 7–15 secunde din piesă și montează clipuri verticale, iar fanii își fac propria versiune dintr-un cod QR. Tu doar aprobi.';

const hero = ref<HTMLElement | null>(null);
</script>

<template>
    <Head title="Lansezi o piesă. Primești clipuri.">
        <meta name="description" :content="subtitle" />
    </Head>

    <div ref="hero">
        <section class="relative isolate overflow-hidden">
            <img
                src="/images/landing/festival-crowd.webp"
                alt=""
                decoding="async"
                fetchpriority="high"
                class="hero-bg absolute inset-0 -z-20 h-full w-full object-cover object-[64%_center]"
            />
            <div
                class="absolute inset-0 -z-10 bg-[#3a1a7a]/55 mix-blend-multiply"
            ></div>
            <div
                class="absolute inset-0 -z-10 bg-linear-to-t from-night via-night/75 to-night/25 lg:bg-linear-to-r lg:from-night lg:via-night/70 lg:to-night/25"
            ></div>
            <div
                class="absolute inset-x-0 bottom-0 -z-10 h-48 bg-linear-to-t from-night to-transparent"
            ></div>

            <div class="mx-auto flex max-w-6xl flex-col px-5">
                <header
                    class="flex min-h-20 items-center justify-between gap-4"
                >
                    <a
                        href="/"
                        class="inline-flex min-h-11 items-center gap-2 font-display text-2xl font-extrabold tracking-tight"
                        aria-label="Seed, acasă"
                    >
                        <svg
                            viewBox="0 0 32 32"
                            aria-hidden="true"
                            class="size-8"
                        >
                            <rect
                                width="32"
                                height="32"
                                rx="9"
                                fill="var(--color-artist)"
                            />
                            <path
                                d="M16 24V14m0 4c-5.3 0-7.5-3-7.5-7.2 4.6-.2 7.5 2 7.5 7.2Zm0-2.5c0-4.8 2.4-7.6 7.4-8-0.1 4.8-2.3 7.7-7.4 8Z"
                                fill="var(--color-on-artist)"
                                stroke="var(--color-on-artist)"
                                stroke-width="1.7"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            />
                        </svg>
                        Seed
                    </a>
                    <nav
                        class="hidden items-center gap-1 md:flex"
                        aria-label="Navigare principală"
                    >
                        <a
                            href="#formate"
                            class="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-ink hover:bg-white/10"
                            >Formate</a
                        >
                        <a
                            href="#cum-merge"
                            class="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-ink hover:bg-white/10"
                            >Cum merge</a
                        >
                        <a
                            href="#la-festival"
                            class="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-ink hover:bg-white/10"
                            >La festival</a
                        >
                        <a
                            href="#dovada"
                            class="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-semibold text-ink hover:bg-white/10"
                            >Dovada</a
                        >
                    </nav>
                    <Link
                        href="/studio"
                        class="inline-flex min-h-11 items-center justify-center rounded-full border border-white/20 bg-night/70 px-4 text-sm font-semibold text-ink"
                        >Deschide studioul</Link
                    >
                </header>

                <main
                    class="grid items-center gap-12 pt-9 pb-16 lg:min-h-[46rem] lg:grid-cols-[1.03fr_0.97fr] lg:gap-8 lg:pt-4 lg:pb-12"
                >
                    <div class="hero-copy relative z-10">
                        <p
                            class="hero-eyebrow inline-flex min-h-10 items-center gap-2 rounded-full border border-white/15 bg-night/50 px-4 text-sm font-semibold text-ink"
                        >
                            <span
                                class="size-2.5 rounded-full bg-artist"
                            ></span>
                            Pentru artiști și labeluri · prototip funcțional
                        </p>
                        <h1
                            class="mt-5 max-w-3xl text-[clamp(2.55rem,9.3vw,5.5rem)] leading-[0.98] font-extrabold tracking-tight"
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
                                    <span
                                        class="relative isolate inline-block px-2 text-on-artist"
                                        ><span
                                            class="hl-bg absolute inset-0 -z-10 -rotate-2 rounded-md bg-artist"
                                        ></span
                                        >clipuri.</span
                                    ></span
                                ></span
                            >
                            <span
                                class="-mb-[0.14em] block overflow-hidden pt-[0.08em] pb-[0.14em]"
                                ><span class="hero-line block"
                                    ><span
                                        class="relative isolate inline-block px-2 text-on-artist"
                                        ><span
                                            class="hl-bg absolute inset-0 -z-10 -rotate-2 rounded-md bg-fan"
                                        ></span
                                        >Fanii</span
                                    >
                                    fac restul.</span
                                ></span
                            >
                        </h1>
                        <p
                            class="hero-subtitle mt-6 max-w-xl text-base leading-relaxed text-ink sm:text-lg"
                        >
                            Seed găsește cele mai bune 7–15 secunde din piesă și
                            montează clipuri verticale, iar fanii își fac
                            propria versiune dintr-un cod QR.
                            <strong class="font-bold text-ink"
                                >Tu doar aprobi.</strong
                            >
                        </p>
                        <div class="hero-actions mt-8 flex flex-wrap gap-3">
                            <Link
                                href="/studio"
                                class="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-artist px-7 text-lg font-semibold text-on-artist shadow-[0_0_30px_rgb(200_247_58/0.28)]"
                            >
                                Încearcă piesa demo
                                <span aria-hidden="true">→</span>
                            </Link>
                            <a
                                href="#formate"
                                class="inline-flex min-h-12 items-center justify-center rounded-full border border-line bg-night/60 px-7 text-lg font-semibold text-ink"
                            >
                                Vezi ce iese
                            </a>
                        </div>
                        <p class="hero-note mt-4 text-sm text-ink/80">
                            Fără cont · Fiecare clip e marcat «Montaj asistat de
                            AI»
                        </p>
                    </div>
                    <figure
                        class="hero-collage relative mx-auto w-full max-w-[34rem] lg:my-auto"
                    >
                        <div
                            class="relative mx-auto flex h-[min(100vw,29rem)] max-h-[28rem] items-center justify-center"
                        >
                            <div
                                class="hero-phone-wrap absolute top-[20%] left-[3%] z-0 w-[clamp(5.5rem,16vw,14rem)] -rotate-9"
                            >
                                <PhoneMock
                                    variant="mesaj"
                                    image="/images/landing/clip-pov.webp"
                                    class="hero-phone"
                                />
                            </div>
                            <div
                                class="hero-phone-wrap absolute top-[5%] left-1/2 z-20 w-[clamp(6.5rem,18vw,15rem)] -translate-x-1/2"
                            >
                                <PhoneMock
                                    variant="pov"
                                    image="/images/landing/clip-festival.webp"
                                    class="hero-phone"
                                />
                            </div>
                            <div
                                class="hero-phone-wrap absolute top-[20%] right-[3%] z-10 w-[clamp(5.5rem,16vw,14rem)] rotate-9"
                            >
                                <PhoneMock
                                    variant="tranzitie"
                                    image="/images/landing/fan-4.webp"
                                    class="hero-phone"
                                />
                            </div>
                            <Sticker
                                tone="ai"
                                :tilt="-7"
                                class="hero-sticker absolute top-[15%] left-0 z-30"
                                aria-hidden="true"
                                >✦ ales de AI</Sticker
                            >
                            <Sticker
                                tone="artist"
                                :tilt="-4"
                                class="hero-sticker absolute bottom-[8%] left-[12%] z-30"
                                aria-hidden="true"
                                >✓ aprobat de tine</Sticker
                            >
                            <Sticker
                                tone="fan"
                                :tilt="5"
                                class="hero-sticker absolute right-0 bottom-[1%] z-30"
                                aria-hidden="true"
                                >♥ filmarea fanului</Sticker
                            >
                            <div
                                class="burst absolute top-[3%] right-[1%] z-30 grid aspect-square w-[5.5rem] rotate-6 place-content-center bg-artist text-center text-on-artist sm:w-28"
                                aria-hidden="true"
                            >
                                <span
                                    class="block font-display text-3xl leading-none font-extrabold"
                                    >6</span
                                >
                                <span
                                    class="block text-[0.58rem] leading-tight font-bold"
                                    >clipuri<br />dintr‑o piesă</span
                                >
                            </div>
                        </div>
                        <figcaption
                            class="mt-2 text-center text-xs text-ink/80"
                        >
                            Ilustrație a formatelor. Imagini generate cu AI.
                        </figcaption>
                    </figure>
                </main>
            </div>
            <EnergyBars />
            <p
                class="absolute right-5 bottom-[4.25rem] z-10 text-xs text-ink/80 lg:bottom-[6.25rem]"
            >
                Imagine generată cu AI
            </p>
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

<style scoped>
.burst {
    clip-path: polygon(
        50% 0%,
        57% 13%,
        70% 4%,
        72% 19%,
        88% 14%,
        83% 30%,
        99% 34%,
        88% 46%,
        100% 57%,
        84% 63%,
        92% 79%,
        76% 79%,
        72% 96%,
        59% 86%,
        50% 100%,
        41% 86%,
        28% 96%,
        24% 79%,
        8% 79%,
        16% 63%,
        0% 57%,
        12% 46%,
        1% 34%,
        17% 30%,
        12% 14%,
        28% 19%,
        30% 4%,
        43% 13%
    );
}
</style>
