<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const tickerCopies = Array.from({ length: 8 }, (_, index) => index);
const clipRows = [
    [
        'clip-festival.webp',
        'fan-2.webp',
        'clip-pov.webp',
        'fan-4.webp',
        'clip-tranzitie.webp',
        'fan-1.webp',
    ],
    [
        'fan-3.webp',
        'clip-mesaj.webp',
        'clip-tranzitie.webp',
        'fan-4.webp',
        'clip-festival.webp',
        'fan-2.webp',
    ],
    // Each set is repeated so one copy is wider than a large screen.
].map((row) => [...row, ...row]);
const confetti = Array.from({ length: 24 }, (_, index) => ({
    angle: index * 15,
    distance: 36 + (index % 4) * 12,
    color: ['bg-artist', 'bg-ai', 'bg-fan'][index % 3],
}));
const root = ref<HTMLElement | null>(null);
let mm: gsap.MatchMedia | undefined;

onMounted(() => {
    gsap.registerPlugin(ScrollTrigger);
    mm = gsap.matchMedia(root.value ?? undefined);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
        const container = root.value;
        const ticker = container?.querySelector<HTMLElement>('.ticker-track');
        const band = container?.querySelector<HTMLElement>('.closing-band');
        const lines = Array.from(
            container?.querySelectorAll<HTMLElement>('.slogan-line') ?? [],
        );
        const highlight =
            container?.querySelector<HTMLElement>('.feed-highlight-bg');
        const tracks = Array.from(
            container?.querySelectorAll<HTMLElement>('.clip-row-track') ?? [],
        );
        const pieces = Array.from(
            container?.querySelectorAll<HTMLElement>('.closing-confetti') ?? [],
        );
        if (!container || !ticker || !band || lines.length !== 2 || !highlight)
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
        const rowLoops = tracks.map((track, index) =>
            gsap.fromTo(
                track,
                { xPercent: index === 0 ? 0 : -50 },
                {
                    xPercent: index === 0 ? -50 : 0,
                    duration: index === 0 ? 42 : 36,
                    ease: 'none',
                    repeat: -1,
                    paused: true,
                },
            ),
        );
        ScrollTrigger.create({
            trigger: band,
            start: 'top bottom',
            end: 'bottom top',
            onToggle: (trigger) =>
                rowLoops.forEach((row) =>
                    trigger.isActive ? row.play() : row.pause(),
                ),
        });
        const burst = () => {
            const heading = band.querySelector<HTMLElement>('.closing-title');
            if (!heading) return;
            const bounds = band.getBoundingClientRect();
            const target = heading.getBoundingClientRect();
            pieces.forEach((piece, index) => {
                piece.style.left = `${target.left + target.width / 2 - bounds.left}px`;
                piece.style.top = `${target.top + target.height / 2 - bounds.top}px`;
                const angle = (Number(piece.dataset.angle) * Math.PI) / 180;
                const distance = Number(piece.dataset.distance);
                gsap.fromTo(
                    piece,
                    { x: 0, y: 0, rotation: 0, autoAlpha: 1 },
                    {
                        x: Math.cos(angle) * distance,
                        y: Math.sin(angle) * distance,
                        rotation: index % 2 ? 120 : -120,
                        autoAlpha: 0,
                        duration: 0.7,
                        ease: 'power2.out',
                        delay: index * 0.012,
                    },
                );
            });
        };
        const entrance = gsap.timeline({
            scrollTrigger: {
                trigger: band,
                start: 'top 75%',
                toggleActions: 'play none none reverse',
            },
        });
        entrance.fromTo(
            lines,
            { yPercent: 105 },
            {
                yPercent: 0,
                duration: 0.8,
                stagger: 0.12,
                ease: 'power3.out',
            },
        );
        entrance.fromTo(
            highlight,
            { scaleX: 0 },
            {
                scaleX: 1,
                duration: 0.45,
                ease: 'power2.out',
            },
            '-=0.1',
        );
        entrance.call(burst);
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
            class="closing-band relative min-h-[90svh] overflow-hidden bg-night"
        >
            <div
                class="absolute inset-0 z-0 overflow-hidden"
                aria-hidden="true"
            >
                <div
                    v-for="(row, rowIndex) in clipRows"
                    :key="rowIndex"
                    class="clip-row absolute"
                    :class="
                        rowIndex === 0
                            ? 'top-[12%] left-0'
                            : 'top-[42%] -left-16'
                    "
                >
                    <div
                        class="clip-row-track flex w-max will-change-transform"
                    >
                        <div
                            v-for="copy in 2"
                            :key="copy"
                            class="clip-set flex shrink-0 gap-3 px-1 sm:gap-4"
                        >
                            <img
                                v-for="(clip, index) in row"
                                :key="`${copy}-${clip}-${index}`"
                                class="aspect-[9/16] w-[110px] rounded-xl border border-white/15 object-cover sm:w-[140px] lg:w-[180px]"
                                :class="
                                    index % 2 === 0 ? '-rotate-3' : 'rotate-2'
                                "
                                :src="`/images/landing/${clip}`"
                                alt=""
                                loading="lazy"
                                decoding="async"
                            />
                        </div>
                    </div>
                </div>
            </div>
            <div
                class="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-night via-night/85 to-transparent"
            ></div>
            <div
                class="relative z-30 mx-auto flex min-h-[90svh] max-w-6xl items-end px-5 pb-16 sm:pb-20"
            >
                <h2
                    class="closing-title font-display text-[clamp(2.75rem,9vw,7rem)] leading-[0.95] font-extrabold tracking-[-0.06em] max-[375px]:text-[2.35rem]"
                >
                    <span class="block overflow-hidden py-1">
                        <span class="slogan-line block">Seed‑ul nostru,</span>
                    </span>
                    <span class="block overflow-hidden py-1">
                        <span class="slogan-line block">
                            <span
                                class="feed-highlight relative inline-block -rotate-2 px-1.5 py-0.5"
                            >
                                <span
                                    class="feed-highlight-bg absolute inset-0 z-0 origin-left bg-fan"
                                ></span>
                                <span class="relative z-10 text-on-artist"
                                    >feed‑ul</span
                                >
                            </span>
                            vostru.
                        </span>
                    </span>
                </h2>
            </div>
            <span
                v-for="piece in confetti"
                :key="piece.angle"
                class="closing-confetti pointer-events-none absolute top-1/2 left-1/2 z-20 h-2 w-3 rounded-sm opacity-0"
                :class="piece.color"
                :data-angle="piece.angle"
                :data-distance="piece.distance"
            ></span>
            <p
                class="absolute right-5 bottom-4 z-30 text-xs font-medium text-white sm:right-8 sm:bottom-6"
            >
                Imagini generate cu AI
            </p>
        </section>
    </div>
</template>
