<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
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
let mm: gsap.MatchMedia | undefined;

onMounted(() => {
    gsap.registerPlugin(ScrollTrigger);
    mm = gsap.matchMedia(hero.value ?? undefined);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
        const root = hero.value;
        if (!root) return;

        const background = root.querySelector('.hero-bg');
        const lines = root.querySelectorAll('.hero-line');
        const highlights = root.querySelectorAll('.hl-bg');
        const phoneWrappers = ['left', 'right', 'center']
            .map((position) =>
                root.querySelector<HTMLElement>(`[data-phone="${position}"]`),
            )
            .filter((element): element is HTMLElement => element !== null);
        const phones = phoneWrappers
            .map((wrapper) => wrapper.querySelector<HTMLElement>('.hero-phone'))
            .filter((phone): phone is HTMLElement => phone !== null);
        const stickers = root.querySelectorAll('.hero-sticker');
        const burst = root.querySelector<HTMLElement>('.burst-badge');
        const burstShape = root.querySelector<HTMLElement>('.burst');
        const bars = root.querySelectorAll('.energy-bar');
        const progressBars = root.querySelectorAll('.progress');

        const load = gsap.timeline();
        load.from(background, {
            scale: 1.12,
            duration: 1.6,
            ease: 'power2.out',
        });
        load.from(
            root.querySelector('.hero-eyebrow'),
            { y: 12, autoAlpha: 0, duration: 0.4, ease: 'power3.out' },
            0.05,
        );
        // The title must not wait for the background: it starts at once, and
        // from far enough below that no letter tips show inside the padded mask.
        load.from(
            lines,
            {
                yPercent: 135,
                duration: 0.7,
                stagger: 0.1,
                ease: 'power3.out',
            },
            0.15,
        );
        gsap.set(highlights, { transformOrigin: 'left center' });
        // The highlighted words are dark on their marker: bring the marker in
        // while the lines land, so the title never shows empty gaps.
        load.from(
            highlights,
            {
                scaleX: 0,
                duration: 0.4,
                stagger: 0.1,
                ease: 'power3.out',
            },
            0.55,
        );
        load.from(
            root.querySelectorAll('.hero-subtitle, .hero-actions, .hero-note'),
            {
                y: 16,
                autoAlpha: 0,
                duration: 0.45,
                stagger: 0.06,
                ease: 'power3.out',
            },
            '-=0.15',
        );
        load.fromTo(
            phones,
            { y: 120, rotation: (index) => [-18, 18, 0][index], autoAlpha: 0 },
            {
                y: 0,
                rotation: 0,
                autoAlpha: 1,
                duration: 0.85,
                stagger: 0.12,
                ease: 'back.out(1.4)',
            },
            '-=0.05',
        );
        load.from(stickers, {
            scale: 0,
            rotation: -25,
            autoAlpha: 0,
            duration: 0.55,
            stagger: 0.1,
            ease: 'back.out(2)',
        });
        load.from(burst, {
            scale: 0.5,
            autoAlpha: 0,
            duration: 0.45,
            ease: 'back.out(2)',
        });
        load.fromTo(
            burstShape,
            { scale: 0, rotation: -180 },
            { scale: 1, rotation: 0, duration: 0.8, ease: 'back.out(1.7)' },
            '<',
        );
        load.from(
            bars,
            {
                scaleY: 0,
                duration: 0.65,
                stagger: { each: 0.008, from: 'center' },
                ease: 'power2.out',
            },
            '-=0.35',
        );

        const loops = gsap.timeline({ paused: true });
        loops.to(burstShape, {
            rotation: 360,
            duration: 24,
            repeat: -1,
            ease: 'none',
        });
        phones.forEach((phone, index) => {
            if (!phone) return;
            loops.to(
                phone,
                {
                    y: index === 1 ? -8 : 8,
                    duration: 3.2 + index * 0.35,
                    repeat: -1,
                    yoyo: true,
                    ease: 'sine.inOut',
                },
                index * 0.3,
            );
        });
        loops.to(
            stickers,
            {
                rotation: 2,
                duration: 1.8,
                repeat: -1,
                yoyo: true,
                stagger: { each: 0.18, from: 'start' },
                ease: 'sine.inOut',
            },
            0,
        );
        gsap.set(progressBars, { width: '0%' });
        loops.to(
            progressBars,
            {
                width: '100%',
                duration: 2.4,
                repeat: -1,
                ease: 'none',
                stagger: { each: 0.45, from: 'start' },
            },
            0,
        );
        bars.forEach((bar, index) => {
            loops.to(
                bar,
                {
                    scaleY: 0.55,
                    duration: 1.3 + (index % 13) * 0.08,
                    repeat: -1,
                    yoyo: true,
                    ease: 'sine.inOut',
                },
                (index % 17) * 0.035,
            );
        });

        let loadComplete = false;
        gsap.to(background, {
            yPercent: 9,
            ease: 'none',
            scrollTrigger: {
                trigger: root,
                start: 'top top',
                end: 'bottom top',
                scrub: true,
            },
        });
        gsap.to(phoneWrappers, {
            y: (index) => [-18, -28, -42][index],
            ease: 'none',
            scrollTrigger: {
                trigger: root,
                start: 'top bottom',
                end: 'bottom top',
                scrub: true,
            },
        });
        ScrollTrigger.create({
            trigger: root,
            start: 'top bottom',
            end: 'bottom top',
            onToggle: (self) => {
                if (!loadComplete) return;
                if (self.isActive) loops.play();
                else loops.pause();
            },
        });
        load.eventCallback('onComplete', () => {
            loadComplete = true;
            root.dataset.heroLoaded = 'true';
            if (ScrollTrigger.isInViewport(root, 0)) loops.play();
        });
    });
});

onBeforeUnmount(() => mm?.revert());
</script>

<template>
    <Head title="Lansezi o piesă. Primești clipuri.">
        <meta name="description" :content="subtitle" />
    </Head>

    <div class="landing overflow-x-clip">
        <section
            ref="hero"
            class="relative isolate flex min-h-svh flex-col overflow-hidden lg:h-svh lg:min-h-[40rem]"
        >
            <img
                src="/images/landing/festival-crowd.webp"
                alt=""
                decoding="async"
                fetchpriority="high"
                class="hero-bg absolute inset-0 -z-20 h-full w-full object-cover object-[64%_center]"
            />
            <div
                class="absolute inset-0 -z-10 bg-night/55 mix-blend-multiply"
            ></div>
            <div
                class="absolute inset-0 -z-10 bg-linear-to-t from-night via-night/75 to-night/25 lg:bg-linear-to-r lg:from-night lg:via-night/70 lg:to-night/25"
            ></div>
            <div
                class="absolute inset-x-0 bottom-0 -z-10 h-48 bg-linear-to-t from-night to-transparent"
            ></div>

            <div
                class="mx-auto flex min-h-0 w-full max-w-[90rem] flex-1 flex-col px-5"
            >
                <header
                    class="flex min-h-16 shrink-0 items-center justify-between gap-4 lg:min-h-20"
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
                    class="grid min-h-0 flex-1 content-start items-center gap-5 pt-4 pb-6 lg:grid-cols-[1.12fr_0.88fr] lg:content-center lg:gap-8 lg:pt-[clamp(1rem,3svh,2rem)] lg:pb-[clamp(1rem,4svh,3rem)]"
                >
                    <div class="hero-copy relative z-10">
                        <p
                            class="hero-eyebrow inline-flex min-h-10 items-center gap-2 rounded-full border border-white/15 bg-night/50 px-4 text-xs font-semibold text-ink sm:text-sm"
                        >
                            <span
                                class="size-2.5 rounded-full bg-artist"
                            ></span>
                            Pentru artiști și labeluri · prototip funcțional
                        </p>
                        <h1
                            class="mt-3 max-w-3xl text-[clamp(2.55rem,9.3vw,5.5rem)] leading-[0.98] font-extrabold tracking-tight max-[375px]:text-[2rem] lg:mt-5 lg:text-[clamp(3.75rem,5.4svh,5rem)]"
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
                            class="hero-subtitle mt-3 max-w-xl text-sm leading-relaxed text-ink sm:text-base lg:mt-6 lg:text-lg"
                        >
                            Seed găsește cele mai bune 7–15 secunde din piesă și
                            montează clipuri verticale, iar fanii își fac
                            propria versiune dintr-un cod QR.
                            <strong class="font-bold text-ink"
                                >Tu doar aprobi.</strong
                            >
                        </p>
                        <div
                            class="hero-actions mt-4 flex flex-wrap gap-2 sm:gap-3 lg:mt-8"
                        >
                            <Link
                                href="/studio"
                                class="inline-flex min-h-11 items-center justify-center gap-1 rounded-full bg-artist px-3 text-sm font-semibold text-on-artist shadow-[0_0_30px] shadow-artist/25 sm:px-5 lg:min-h-12 lg:gap-2 lg:px-7 lg:text-lg"
                            >
                                Încearcă piesa demo
                                <span aria-hidden="true">→</span>
                            </Link>
                            <a
                                href="#formate"
                                class="inline-flex min-h-11 items-center justify-center rounded-full border border-line bg-night/60 px-3 text-sm font-semibold text-ink sm:px-5 lg:min-h-12 lg:px-7 lg:text-lg"
                            >
                                Vezi ce iese
                            </a>
                        </div>
                        <p
                            class="hero-note mt-2 text-xs text-ink/80 sm:text-sm lg:mt-4"
                        >
                            Fără cont · Fiecare clip e marcat «Montaj asistat de
                            AI»
                        </p>
                    </div>
                    <figure
                        class="hero-collage relative mx-auto w-full max-w-[40rem] lg:my-auto"
                    >
                        <div
                            class="relative mx-auto flex h-[34svh] items-center justify-center lg:h-[min(62svh,36rem)]"
                        >
                            <div
                                data-phone="left"
                                class="hero-phone-wrap absolute top-[20%] left-[3%] z-0 w-[15svh] -rotate-9 lg:w-[40%]"
                            >
                                <PhoneMock
                                    variant="mesaj"
                                    image="/images/landing/clip-pov.webp"
                                    class="hero-phone"
                                />
                            </div>
                            <div
                                data-phone="center"
                                class="hero-phone-wrap absolute top-[5%] left-1/2 z-20 w-[18svh] -translate-x-1/2 lg:w-[44%]"
                            >
                                <PhoneMock
                                    variant="pov"
                                    image="/images/landing/clip-festival.webp"
                                    class="hero-phone"
                                />
                            </div>
                            <div
                                data-phone="right"
                                class="hero-phone-wrap absolute top-[20%] right-[3%] z-10 w-[15svh] rotate-9 lg:w-[40%]"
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
                                class="hero-sticker absolute top-[15%] left-0 z-30 max-[375px]:px-2 max-[375px]:py-1 max-[375px]:text-xs"
                                aria-hidden="true"
                                >✦ ales de AI</Sticker
                            >
                            <Sticker
                                tone="artist"
                                :tilt="-4"
                                class="hero-sticker absolute bottom-[8%] left-[12%] z-30 max-[375px]:bottom-[14%] max-[375px]:px-2 max-[375px]:py-1 max-[375px]:text-xs"
                                aria-hidden="true"
                                >✓ aprobat de tine</Sticker
                            >
                            <Sticker
                                tone="fan"
                                :tilt="5"
                                class="hero-sticker absolute right-0 bottom-[1%] z-30 max-[375px]:right-0 max-[375px]:bottom-[12%] max-[375px]:px-2 max-[375px]:py-1 max-[375px]:text-xs"
                                aria-hidden="true"
                                >♥ filmarea fanului</Sticker
                            >
                            <div
                                class="burst-badge absolute top-[3%] right-[1%] z-30 grid aspect-square w-[5.5rem] place-content-center text-center text-on-artist sm:w-28"
                                aria-hidden="true"
                            >
                                <span
                                    class="burst absolute inset-0 bg-artist"
                                    :style="{
                                        clipPath:
                                            'polygon(50% 0%, 57% 13%, 70% 4%, 72% 19%, 88% 14%, 83% 30%, 99% 34%, 88% 46%, 100% 57%, 84% 63%, 92% 79%, 76% 79%, 72% 96%, 59% 86%, 50% 100%, 41% 86%, 28% 96%, 24% 79%, 8% 79%, 16% 63%, 0% 57%, 12% 46%, 1% 34%, 17% 30%, 12% 14%, 28% 19%, 30% 4%, 43% 13%)',
                                    }"
                                ></span>
                                <span
                                    class="relative z-10 block font-display text-3xl leading-none font-extrabold"
                                    >6</span
                                >
                                <span
                                    class="relative z-10 block text-[0.58rem] leading-tight font-bold"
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
                class="absolute right-5 bottom-11 z-10 text-xs text-ink/80 lg:bottom-[6.25rem]"
            >
                Imagine generată cu AI
            </p>
        </section>
        <FormatsSection />
        <StoryScene />
        <FestivalSection />
        <ProofSection />
        <ClosingBand>
            <footer
                class="mx-auto max-w-6xl border-t border-line px-5 py-6 text-sm text-muted"
            >
                Seed · construit la HackStage 2026
            </footer>
        </ClosingBand>
    </div>
</template>

<style scoped>
.landing :deep(img) {
    filter: grayscale(1);
}
</style>
