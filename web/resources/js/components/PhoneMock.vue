<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const props = defineProps<{
    variant: 'pov' | 'mesaj' | 'tranzitie';
    image?: string;
}>();

const imageSources = {
    pov: '/images/landing/clip-pov.webp',
    mesaj: '/images/landing/clip-mesaj.webp',
    tranzitie: '/images/landing/clip-tranzitie.webp',
} as const;

const formatNames = {
    pov: 'Scenă POV',
    mesaj: 'Mesaj netrimis',
    tranzitie: 'Tranziție pe accent',
} as const;

function hideFailedImage(event: Event) {
    (event.currentTarget as HTMLImageElement).hidden = true;
}

const root = ref<HTMLElement | null>(null);
let mm: gsap.MatchMedia | undefined;

onMounted(() => {
    gsap.registerPlugin(ScrollTrigger);
    mm = gsap.matchMedia(root.value ?? undefined);
    mm.add('(prefers-reduced-motion: no-preference)', () => {
        const screen = root.value;
        if (!screen) return;
        const loops: gsap.core.Animation[] = [];

        if (props.variant === 'mesaj') {
            const bubble = screen.querySelector('.bubble');
            const unsent = screen.querySelector('.unsent');
            if (!bubble || !unsent) return;

            gsap.set(bubble, { autoAlpha: 0, scale: 0.85 });
            gsap.set(unsent, { autoAlpha: 0 });
            const message = gsap
                .timeline({ repeat: -1, paused: true })
                .to(bubble, {
                    scale: 1,
                    autoAlpha: 1,
                    duration: 0.35,
                    ease: 'back.out(1.6)',
                })
                .to(unsent, { autoAlpha: 1, duration: 0.2 }, '-=0.05')
                .to({}, { duration: 2.5 })
                .to([bubble, unsent], { autoAlpha: 0, duration: 0.3 })
                .set(bubble, { scale: 0.85 });
            loops.push(message);
        } else {
            const words = Array.from(
                screen.querySelectorAll<HTMLElement>('.lyric-word'),
            );
            const initialIndex = words.findIndex((word) =>
                word.classList.contains('is-bright'),
            );
            if (words.length === 0 || initialIndex < 0) return;

            const orderedWords = [
                ...words.slice(initialIndex),
                ...words.slice(0, initialIndex),
            ];
            gsap.set(words, { opacity: 0.45 });
            gsap.set(orderedWords[0], { opacity: 1 });
            const lyrics = gsap.timeline({
                repeat: -1,
                repeatDelay: 0.8,
                paused: true,
            });
            orderedWords.forEach((word, index) => {
                lyrics.call(() => {
                    words.forEach((item) =>
                        item.classList.toggle('is-bright', item === word),
                    );
                });
                if (index === 0) {
                    lyrics.to(word, { opacity: 1, duration: 0.45 });
                } else {
                    lyrics.set(words, { opacity: 0.45 });
                    lyrics.to(word, { opacity: 1, duration: 0.45 });
                }
            });
            lyrics.set(words, { opacity: 0.45 });
            loops.push(lyrics);
        }

        loops.push(
            gsap.to(screen.querySelectorAll('.phone-image, .crowd-image'), {
                scale: 1.08,
                transformOrigin: '50% 50%',
                duration: 8,
                repeat: -1,
                yoyo: true,
                ease: 'sine.inOut',
                paused: true,
            }),
        );
        ScrollTrigger.create({
            trigger: screen,
            start: 'top bottom',
            end: 'bottom top',
            onToggle: (trigger) =>
                loops.forEach((loop) =>
                    trigger.isActive ? loop.play() : loop.pause(),
                ),
        });
        if (ScrollTrigger.isInViewport(screen, 0)) {
            loops.forEach((loop) => loop.play());
        }
    });
});

onBeforeUnmount(() => mm?.revert());
</script>

<template>
    <div
        ref="root"
        class="w-full rounded-[1.8rem] border-[3px] border-line bg-surface p-1 shadow-xl"
    >
        <div
            class="@container relative aspect-[9/16] overflow-hidden rounded-[1.45rem] bg-raised"
            aria-hidden="true"
        >
            <div
                class="footage absolute inset-0"
                :class="`footage-${variant}`"
            ></div>
            <img
                :src="props.image ?? imageSources[props.variant]"
                alt=""
                decoding="async"
                class="phone-image absolute inset-0 h-full w-full object-cover"
                @error="hideFailedImage"
            />
            <template v-if="variant === 'tranzitie'">
                <img
                    src="/images/landing/festival-crowd.webp"
                    alt=""
                    decoding="async"
                    class="crowd-image absolute inset-0 h-full w-full object-cover"
                    @error="hideFailedImage"
                />
                <div class="transition-cut absolute inset-0"></div>
            </template>
            <div class="legibility-overlay absolute inset-0"></div>
            <div
                class="absolute inset-x-2 top-2 z-10 flex flex-col items-start gap-1"
            >
                <span
                    class="format-chip rounded-full bg-night/75 px-2 py-1 text-[5cqw] leading-none font-bold text-white"
                    >{{ formatNames[props.variant] }}</span
                >
                <span
                    class="bg-night/75 text-[4.1cqw] leading-none font-semibold text-ai"
                    >Conține imagini generate cu AI</span
                >
            </div>

            <template v-if="variant === 'pov'">
                <p
                    class="absolute inset-x-1.5 top-[14%] z-10 rounded-md bg-ink px-1.5 py-1 text-[5.4cqw] leading-tight font-bold text-night"
                >
                    POV: am plecat fără să spunem cuiva
                </p>
                <p
                    class="absolute inset-x-[15%] top-[64%] z-10 text-center font-display text-[7.4cqw] leading-tight font-extrabold"
                >
                    <span class="lyric-word">Toată</span>
                    {{ ' ' }}
                    <span class="lyric-word">gașca-n</span>
                    {{ ' ' }}
                    <span class="lyric-word is-bright">mașină,</span>
                    {{ ' ' }}
                    <span class="lyric-word">geamurile</span>
                    {{ ' ' }}
                    <span class="lyric-word">jos</span>
                </p>
            </template>

            <template v-else-if="variant === 'mesaj'">
                <div
                    class="absolute inset-x-1.5 top-[47%] z-10 flex flex-col items-end"
                >
                    <p
                        class="bubble max-w-[90%] rounded-xl rounded-br-sm bg-ai-solid px-2 py-1.5 text-[6.2cqw] leading-tight font-medium text-on-artist"
                    >
                        Hai să mai fugim o dată așa.
                    </p>
                    <span
                        class="unsent mt-1 flex items-center gap-1 bg-night/75 text-[5cqw] font-semibold text-ink"
                    >
                        Netrimis <span class="text-ai">!</span>
                    </span>
                </div>
            </template>

            <template v-else>
                <p
                    class="absolute inset-x-[15%] top-[64%] z-10 text-center font-display text-[7.4cqw] leading-tight font-extrabold"
                >
                    <span class="lyric-word">geamurile</span>
                    {{ ' ' }}
                    <span class="lyric-word">jos,</span>
                    {{ ' ' }}
                    <span class="lyric-word is-bright">muzica</span>
                    {{ ' ' }}
                    <span class="lyric-word">sus</span>
                </p>
            </template>
            <div
                class="absolute inset-x-2 bottom-2 z-10 text-[4.2cqw] leading-none font-semibold text-ai"
            >
                Montaj asistat de AI
            </div>
            <div class="absolute inset-x-0 bottom-0 z-10 h-1 bg-white/25">
                <div class="progress h-full w-full bg-white"></div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.footage-pov {
    background:
        linear-gradient(
            180deg,
            color-mix(in srgb, var(--color-night) 5%, transparent),
            color-mix(in srgb, var(--color-night) 70%, transparent)
        ),
        linear-gradient(
            135deg,
            var(--color-muted) 0%,
            var(--color-raised) 38%,
            var(--color-artist-soft) 39%,
            var(--color-green-line) 72%,
            var(--color-night) 100%
        );
}

.footage-mesaj {
    background: linear-gradient(
        160deg,
        var(--color-night) 0%,
        var(--color-raised) 46%,
        var(--color-ai) 47%,
        var(--color-surface) 100%
    );
}

.footage-tranzitie {
    background: linear-gradient(
        135deg,
        var(--color-muted) 0 49.2%,
        var(--color-fan) 49.5% 50.5%,
        var(--color-raised) 50.8% 100%
    );
}

.phone-image,
.crowd-image {
    z-index: 1;
}

.crowd-image {
    clip-path: polygon(45% 48%, 100% 0, 100% 100%, 0 100%);
}

.transition-cut {
    z-index: 2;
    clip-path: polygon(44.4% 48%, 100% -0.6%, 100% 0.6%, 45.6% 48%);
    background: rgb(255 255 255 / 0.8);
}

.legibility-overlay {
    z-index: 3;
    background: linear-gradient(
        180deg,
        rgb(0 0 0 / 0.45) 0%,
        transparent 38%,
        rgb(0 0 0 / 0.8) 100%
    );
}

.lyric-word {
    color: white;
    opacity: 0.45;
}

.lyric-word.is-bright {
    opacity: 1;
    display: inline-block;
    border-radius: 0.12em;
    background: var(--color-artist);
    padding-inline: 0.08em;
    color: var(--color-on-artist);
}
</style>
