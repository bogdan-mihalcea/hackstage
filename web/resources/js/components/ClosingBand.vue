<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const tickerCopies = Array.from({ length: 8 }, (_, index) => index);
const root = ref<HTMLElement | null>(null);
let mm: gsap.MatchMedia | undefined;

onMounted(() => {
    gsap.registerPlugin(ScrollTrigger);
    mm = gsap.matchMedia(root.value ?? undefined);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
        const container = root.value;
        const ticker = container?.querySelector<HTMLElement>('.ticker-track');
        const hero = container?.querySelector<HTMLElement>('.closing-hero');
        const image = container?.querySelector<HTMLElement>('.crowd-image');
        const lines = Array.from(
            container?.querySelectorAll<HTMLElement>('.slogan-line') ?? [],
        );
        if (!container || !ticker || !hero || !image || lines.length !== 2)
            return;

        const loop = gsap.to(ticker, {
            xPercent: -50,
            duration: 22,
            ease: 'none',
            repeat: -1,
        });
        let resetSpeed: gsap.core.Tween | undefined;
        ScrollTrigger.create({
            trigger: container,
            start: 'top bottom',
            end: 'bottom top',
            onUpdate: (trigger) => {
                const speed = gsap.utils.clamp(
                    1,
                    3,
                    1 + Math.abs(trigger.getVelocity()) / 1400,
                );
                gsap.to(loop, {
                    timeScale: speed,
                    duration: 0.18,
                    ease: 'power2.out',
                    overwrite: 'auto',
                });
                resetSpeed?.kill();
                resetSpeed = gsap.delayedCall(0.25, () =>
                    gsap.to(loop, {
                        timeScale: 1,
                        duration: 0.8,
                        ease: 'power2.out',
                        overwrite: 'auto',
                    }),
                );
            },
        });
        gsap.fromTo(
            lines,
            { yPercent: 105 },
            {
                yPercent: 0,
                duration: 0.8,
                stagger: 0.12,
                ease: 'power3.out',
                scrollTrigger: {
                    trigger: hero,
                    start: 'top 75%',
                    toggleActions: 'play none none reverse',
                },
            },
        );
        gsap.fromTo(
            image,
            { yPercent: -6, scale: 1.15 },
            {
                yPercent: 6,
                scale: 1.15,
                ease: 'none',
                scrollTrigger: {
                    trigger: hero,
                    start: 'top bottom',
                    end: 'bottom top',
                    scrub: true,
                },
            },
        );
    });
});

onBeforeUnmount(() => mm?.revert());
</script>

<template>
    <div ref="root">
        <div
            class="ticker overflow-hidden border-y border-line bg-night py-3"
            aria-hidden="true"
        >
            <div
                class="ticker-track flex w-max items-center gap-10 font-display text-[clamp(1.5rem,4vw,3rem)] leading-none font-extrabold tracking-tight whitespace-nowrap uppercase"
            >
                <span v-for="copy in tickerCopies" :key="copy" class="shrink-0">
                    Din piesă,
                    <span class="text-ai">clipuri</span>
                    ✦ Din fani,
                    <span class="text-fan">distribuție</span>
                    ✦
                </span>
            </div>
        </div>

        <section
            class="closing-hero relative flex min-h-[85svh] overflow-hidden"
        >
            <img
                class="crowd-image absolute inset-0 h-full w-full object-cover"
                src="/images/landing/festival-crowd.webp"
                alt=""
                loading="lazy"
                decoding="async"
            />
            <div
                class="pointer-events-none absolute inset-0 z-10 bg-gradient-to-b from-night via-transparent to-night/90"
            ></div>
            <div
                class="relative z-20 mx-auto flex w-full max-w-6xl items-end justify-between gap-6 px-5 pt-24 pb-10 sm:pb-16"
            >
                <h2
                    class="font-display text-[clamp(2.75rem,9vw,7rem)] leading-[0.95] font-extrabold tracking-[-0.06em] max-[375px]:text-[2.5rem]"
                >
                    <span class="block overflow-hidden py-1">
                        <span class="slogan-line block">Seed‑ul nostru,</span>
                    </span>
                    <span class="block overflow-hidden py-1">
                        <span class="slogan-line block">feed‑ul vostru.</span>
                    </span>
                </h2>
                <p
                    class="absolute right-5 bottom-5 text-xs font-medium text-white sm:right-8 sm:bottom-7"
                >
                    Imagine generată cu AI
                </p>
            </div>
        </section>
    </div>
</template>
