<script setup lang="ts">
import Sticker from '@/components/Sticker.vue';

const images = [
    { src: 'fan-1.webp', position: 'center' },
    { src: 'fan-3.webp', position: 'center' },
    { src: 'fan-4.webp', position: 'center' },
    { src: 'clip-pov.webp', position: 'center' },
    { src: 'clip-festival.webp', position: 'center' },
    { src: 'clip-mesaj.webp', position: 'center' },
    { src: 'clip-tranzitie.webp', position: 'center' },
    { src: 'hero-festival.webp', position: '20% center' },
    { src: 'festival-crowd.webp', position: '45% center' },
    { src: 'hero-festival.webp', position: '63% center' },
    { src: 'festival-crowd.webp', position: '82% center' },
];

const phones = Array.from({ length: 11 * 5 }, (_, index) => {
    const column = Math.floor(index / 5);
    const row = index % 5;
    const hero = column === 5 && row === 2;
    const image = hero
        ? { src: 'fan-2.webp', position: 'center' }
        : images[index % images.length];
    return {
        column,
        row,
        hero,
        distance: Math.max(Math.abs(column - 5), Math.abs(row - 2)),
        ...image,
    };
});

const confetti = Array.from({ length: 28 }, (_, index) => ({
    angle: ((index * 360) / 28).toFixed(2),
    distance: 46 + (index % 5) * 13,
    color: ['bg-fan', 'bg-fan', 'bg-ai', 'bg-fan', 'bg-artist'][index % 5],
}));
</script>

<template>
    <section
        id="la-festival"
        class="festival-section relative isolate min-h-svh overflow-hidden bg-night"
    >
        <img
            class="festival-backdrop absolute inset-0 h-full w-full object-cover"
            src="/images/landing/hero-festival.webp"
            alt=""
            loading="lazy"
            decoding="async"
        />
        <div
            class="festival-backdrop-scrim pointer-events-none absolute inset-0 bg-night/65"
        ></div>

        <div
            class="phone-wall"
            aria-label="Ilustrație cu telefoane și clipuri de festival"
        >
            <div
                v-for="column in 11"
                :key="column"
                class="wall-column"
                :data-edge="Math.abs(column - 6)"
            >
                <article
                    v-for="phone in phones.filter(
                        (item) => item.column === column - 1,
                    )"
                    :key="`${phone.column}-${phone.row}`"
                    class="wall-phone"
                    :data-hero="phone.hero ? 'true' : 'false'"
                    :data-distance="phone.distance"
                    :aria-hidden="phone.hero ? undefined : 'true'"
                >
                    <div class="wall-screen">
                        <img
                            :src="`/images/landing/${phone.src}`"
                            :style="{ objectPosition: phone.position }"
                            alt=""
                            loading="lazy"
                            decoding="async"
                        />
                        <template v-if="phone.hero">
                            <p class="hero-lyric font-display">
                                Toată gașca-n <span>mașină,</span> geamurile jos
                            </p>
                            <span class="hero-ai-label"
                                >Montaj asistat de AI</span
                            >
                        </template>
                    </div>
                </article>
            </div>
        </div>
        <div class="festival-scrim pointer-events-none absolute inset-0"></div>

        <div
            class="festival-content relative z-10 mx-auto grid min-h-svh max-w-[90rem] content-between gap-10 px-5 py-14 sm:px-8 sm:py-16 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:content-center lg:items-center lg:gap-16"
        >
            <header class="festival-heading max-w-2xl">
                <p
                    class="mb-3 text-sm font-extrabold tracking-[0.15em] text-fan uppercase"
                >
                    La festival · scenariu
                </p>
                <h2
                    class="font-display text-[clamp(2.5rem,6vw,5rem)] leading-[0.95] font-extrabold tracking-[-0.05em]"
                >
                    <span class="festival-line block overflow-hidden py-1"
                        >Scanează,</span
                    >
                    <span class="festival-line block overflow-hidden py-1"
                        >filmează,</span
                    >
                    <span class="festival-line block overflow-hidden py-1"
                        ><span class="pink-highlight"
                            ><span class="pink-shape" aria-hidden="true"></span
                            >apari aici.</span
                        ></span
                    >
                </h2>
            </header>

            <div class="festival-closing max-w-3xl">
                <h3
                    class="font-display text-[clamp(2rem,5.5vw,4.5rem)] leading-[0.95] font-extrabold tracking-[-0.045em]"
                >
                    <span class="festival-line block overflow-hidden py-1"
                        >Fiecare fan pleacă</span
                    >
                    <span class="festival-line block overflow-hidden py-1"
                        ><span class="pink-highlight"
                            ><span class="pink-shape" aria-hidden="true"></span
                            >cu clipul lui.</span
                        ></span
                    >
                </h3>
                <p
                    class="festival-longline mt-5 text-base leading-relaxed text-ink sm:text-lg"
                >
                    Codul QR apare pe ecranul scenei. Fanii îl scanează,
                    filmează ce au în față și își salvează propria versiune pe
                    telefon.
                </p>
                <p class="mt-4 text-sm leading-relaxed text-muted sm:text-base">
                    Scenariu de utilizare, nu un parteneriat anunțat. Clipurile
                    apar doar cu acordul fanului.
                </p>
                <Sticker
                    class="festival-sticker mt-5"
                    tone="fan"
                    :tilt="-4"
                    aria-hidden="true"
                    >♥ filmarea fanului</Sticker
                >
            </div>
        </div>

        <span
            v-for="(piece, index) in confetti"
            :key="index"
            class="festival-confetti pointer-events-none absolute top-1/2 left-1/2 z-20 h-2 w-3 rounded-sm"
            :class="piece.color"
            :style="{
                '--angle': `${piece.angle}deg`,
                '--distance': `${piece.distance}px`,
            }"
            aria-hidden="true"
        ></span>
        <p
            class="absolute right-4 bottom-3 z-30 rounded-full bg-night/90 px-3 py-1.5 text-xs font-semibold text-ink sm:right-6 sm:bottom-5"
        >
            Imagini generate cu AI
        </p>
    </section>
</template>

<style scoped>
.festival-section {
    color: var(--color-ink);
}
.festival-backdrop-scrim {
    background: rgb(19 11 38 / 72%);
}
.phone-wall {
    position: absolute;
    z-index: 1;
    top: 50%;
    left: 50%;
    display: flex;
    width: max-content;
    gap: clamp(0.35rem, 1.3vw, 1.2rem);
    translate: -50% -50%;
}
.wall-column {
    display: flex;
    flex: 0 0 auto;
    flex-direction: column;
    gap: clamp(0.35rem, 1.3vw, 1.2rem);
}
.wall-column:nth-child(even) {
    margin-top: 13svh;
}
.wall-phone {
    width: 11vw;
    min-width: 7rem;
    max-width: 15rem;
    aspect-ratio: 9 / 19;
    overflow: hidden;
    border: 4px solid #30284a;
    border-radius: 1.25rem;
    background: #080611;
    padding: 3px;
}
.wall-screen {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
    border-radius: 0.9rem;
    background: var(--color-raised);
}
.wall-screen img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
}
.hero-lyric {
    position: absolute;
    inset: auto 7% 25%;
    margin: 0;
    color: white;
    text-align: center;
    font-size: clamp(0.65rem, 1.1vw, 1rem);
    line-height: 1.05;
    font-weight: 800;
    text-shadow: 0 2px 8px rgb(0 0 0 / 80%);
}
.hero-lyric span {
    display: inline-block;
    transform: rotate(-2deg);
    border-radius: 0.12em;
    background: var(--color-artist);
    padding: 0.02em 0.14em 0.07em;
    color: var(--color-on-artist);
    text-shadow: none;
}
.hero-ai-label {
    position: absolute;
    right: 6%;
    bottom: 5%;
    left: 6%;
    color: white;
    font-size: clamp(0.35rem, 0.6vw, 0.55rem);
    font-weight: 700;
    text-shadow: 0 1px 5px #000;
}
.festival-scrim {
    z-index: 2;
    background: radial-gradient(
        ellipse at center,
        rgb(19 11 38 / 92%) 0%,
        rgb(19 11 38 / 60%) 42%,
        rgb(19 11 38 / 8%) 100%
    );
}
.festival-content {
    z-index: 3;
}
.festival-heading,
.festival-closing {
    position: relative;
}
.pink-highlight {
    position: relative;
    z-index: 0;
    display: inline-block;
    padding: 0.02em 0.16em 0.08em;
    color: var(--color-night);
    white-space: nowrap;
}
.pink-shape {
    position: absolute;
    z-index: -1;
    inset: 0.03em -0.04em 0.04em -0.08em;
    transform: rotate(2deg);
    border-radius: 0.13em;
    background: var(--color-fan);
}
.festival-confetti {
    visibility: hidden;
}
@media (max-width: 1023px) {
    .phone-wall {
        gap: 1.2vw;
    }
    .wall-phone {
        width: 15vw;
    }
    .wall-column[data-edge='4'],
    .wall-column[data-edge='5'] {
        display: none;
    }
    .festival-content {
        grid-template-columns: minmax(0, 1fr);
        align-items: start;
    }
    .festival-heading {
        margin-top: 1svh;
    }
    .festival-heading h2 {
        font-size: clamp(2.4rem, 8vw, 4rem);
    }
    .festival-closing {
        justify-self: end;
    }
}
@media (max-width: 767px) {
    .wall-phone {
        width: 21vw;
        min-width: 0;
        border-width: 3px;
    }
    .wall-column[data-edge='3'],
    .wall-column[data-edge='4'],
    .wall-column[data-edge='5'] {
        display: none;
    }
    .festival-content {
        padding-inline: 1rem;
        padding-top: 3.5rem;
        padding-bottom: 4.5rem;
    }
    .festival-heading {
        margin-top: 0;
    }
    .festival-heading h2 {
        font-size: clamp(2.2rem, 10vw, 3.3rem);
    }
    .festival-closing {
        justify-self: start;
        max-width: 38rem;
    }
    .festival-closing h3 {
        font-size: clamp(1.9rem, 8vw, 3rem);
    }
    .festival-longline {
        font-size: 0.9rem;
        line-height: 1.4;
    }
    .festival-closing > p:not(.festival-longline) {
        margin-top: 0.6rem;
        font-size: 0.78rem;
        line-height: 1.35;
    }
    .festival-sticker {
        margin-top: 0.7rem;
        font-size: 0.78rem;
    }
}
@media (max-height: 699px) {
    .festival-longline {
        display: none;
    }
}
</style>
