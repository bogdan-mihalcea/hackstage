<script setup lang="ts">
import PhoneMock from '@/components/PhoneMock.vue';

const formats = [
    {
        number: '01',
        variant: 'pov' as const,
        word: 'POV',
        title: 'Scenă',
        highlight: 'POV',
        tone: 'artist',
        description:
            'Un cartonaș alb «POV: …» deschide clipul, iar versurile se luminează cuvânt cu cuvânt.',
        callouts: [
            'cartonașul alb, sus',
            'versul, luminat pe cuvânt',
            'eticheta «Montaj asistat de AI»',
        ],
    },
    {
        number: '02',
        variant: 'mesaj' as const,
        word: 'NETRIMIS',
        title: 'Mesaj',
        highlight: 'netrimis',
        tone: 'ai',
        description:
            'O bulă de chat rămasă «Netrimis» spune povestea. Fără versuri pe ecran.',
        callouts: [
            'bula albastră de chat',
            '«Netrimis», sub bulă',
            'fără versuri, ca să nu se bată cu bula',
        ],
    },
    {
        number: '03',
        variant: 'tranzitie' as const,
        word: 'ACCENT',
        title: 'Tranziție pe',
        highlight: 'accent',
        tone: 'fan',
        description: 'Tăietura cade pe cel mai puternic accent din fragment.',
        callouts: ['două cadre', 'tăietura, pe accent', 'versurile, jos'],
    },
];
</script>

<template>
    <section id="formate" class="formats-section">
        <div class="formats-inner">
            <header class="formats-header">
                <div>
                    <p class="eyebrow">Formate</p>
                    <h2>Trei formate, recunoscute din prima secundă.</h2>
                </div>
                <p class="format-counter" aria-hidden="true">
                    01 <span>/ 03</span>
                </p>
            </header>

            <div class="format-list">
                <article
                    v-for="(format, index) in formats"
                    :key="format.variant"
                    class="format-chapter"
                >
                    <div class="format-copy">
                        <span class="format-number" aria-hidden="true">{{
                            format.number
                        }}</span>
                        <h3>
                            <span>{{ format.title }}</span>
                            <span
                                class="title-highlight"
                                :class="`tone-${format.tone}`"
                            >
                                <span
                                    class="highlight-shape"
                                    aria-hidden="true"
                                ></span>
                                <span class="highlight-word">{{
                                    format.highlight
                                }}</span>
                            </span>
                        </h3>
                        <p class="format-description">
                            {{ format.description }}
                        </p>
                        <ul
                            class="format-callouts"
                            aria-label="Detalii vizibile în format"
                        >
                            <li
                                v-for="callout in format.callouts"
                                :key="callout"
                            >
                                <span
                                    class="callout-dot"
                                    aria-hidden="true"
                                ></span
                                >{{ callout }}
                            </li>
                        </ul>
                    </div>
                    <div class="format-phone">
                        <span class="format-backdrop" aria-hidden="true">{{
                            format.word
                        }}</span>
                        <PhoneMock :variant="format.variant" />
                    </div>
                    <span class="chapter-index" aria-hidden="true">{{
                        String(index + 1).padStart(2, '0')
                    }}</span>
                </article>
            </div>
            <p class="formats-closing">
                Două fragmente × trei formate = șase clipuri verticale.
            </p>
        </div>
    </section>
</template>

<style scoped>
.formats-section {
    position: relative;
    overflow: hidden;
    background: var(--color-night);
    padding: clamp(4rem, 9vw, 8rem) max(1.25rem, calc((100vw - 72rem) / 2));
}
.formats-inner {
    width: min(100%, 72rem);
    margin-inline: auto;
}
.formats-header {
    display: flex;
    align-items: end;
    justify-content: space-between;
    gap: 1.5rem;
    margin-bottom: clamp(2.5rem, 7vw, 5rem);
}
.eyebrow {
    margin: 0 0 0.7rem;
    color: var(--color-ai);
    font-size: 0.85rem;
    font-weight: 800;
    letter-spacing: 0.12em;
}
.formats-header h2 {
    max-width: 48rem;
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(2rem, 5vw, 4rem);
    font-weight: 800;
    line-height: 0.98;
    letter-spacing: -0.045em;
}
.format-counter {
    flex: 0 0 auto;
    margin: 0 0 0.25rem;
    font-family: var(--font-display);
    font-size: 1.4rem;
    font-weight: 800;
}
.format-counter span {
    color: var(--color-muted);
}
.format-list {
    display: grid;
    gap: clamp(2rem, 6vw, 5rem);
}
.format-chapter {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(13rem, 18rem);
    align-items: center;
    gap: clamp(2rem, 8vw, 7rem);
    min-height: 34rem;
    padding: clamp(1.5rem, 4vw, 3rem);
    overflow: hidden;
    border: 1px solid var(--color-line);
    border-radius: 2rem;
    background: var(--color-surface);
}
.format-chapter:nth-child(even) .format-copy {
    order: 2;
}
.format-chapter:nth-child(even) .format-phone {
    order: 1;
}
.format-copy {
    position: relative;
    z-index: 1;
}
.format-number {
    display: block;
    margin-bottom: 0.75rem;
    color: transparent;
    -webkit-text-stroke: 1px rgb(179 157 255 / 55%);
    font-family: var(--font-display);
    font-size: clamp(3rem, 6vw, 5rem);
    font-weight: 900;
    line-height: 0.9;
}
.format-copy h3 {
    margin: 0;
    font-family: var(--font-display);
    font-size: clamp(2.3rem, 5vw, 4.4rem);
    font-weight: 900;
    line-height: 0.98;
    letter-spacing: -0.05em;
}
.title-highlight {
    position: relative;
    z-index: 0;
    display: inline-block;
    margin: 0.08em 0.08em 0.08em 0;
    padding: 0.02em 0.16em 0.08em;
    color: var(--color-on-artist);
    white-space: nowrap;
}
.title-highlight.tone-artist {
    color: var(--color-on-artist);
}
.title-highlight.tone-ai {
    color: var(--color-night);
}
.title-highlight.tone-fan {
    color: var(--color-night);
}
.highlight-shape {
    position: absolute;
    z-index: -1;
    inset: 0.03em -0.04em 0.04em -0.08em;
    transform: rotate(-2deg);
    border-radius: 0.13em;
    background: var(--color-artist);
}
.tone-ai .highlight-shape {
    background: var(--color-ai);
}
.tone-fan .highlight-shape {
    background: var(--color-fan);
    transform: rotate(2deg);
}
.format-description {
    max-width: 34rem;
    margin: 1.2rem 0 0;
    color: var(--color-muted);
    font-size: clamp(1rem, 1.6vw, 1.2rem);
    line-height: 1.65;
}
.format-callouts {
    display: flex;
    flex-wrap: wrap;
    gap: 0.55rem;
    margin: 1.5rem 0 0;
    padding: 0;
    list-style: none;
}
.format-callouts li {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    border: 1px solid var(--color-line);
    border-radius: 999px;
    background: var(--color-raised);
    padding: 0.55rem 0.8rem;
    color: var(--color-ink);
    font-size: 0.82rem;
    font-weight: 650;
}
.callout-dot {
    width: 0.45rem;
    height: 0.45rem;
    flex: 0 0 auto;
    border-radius: 50%;
    background: var(--color-artist);
}
.format-chapter:nth-child(2) .callout-dot {
    background: var(--color-ai);
}
.format-chapter:nth-child(3) .callout-dot {
    background: var(--color-fan);
}
.format-phone {
    position: relative;
    z-index: 1;
    width: min(100%, 17rem);
    justify-self: center;
}
.format-backdrop {
    position: absolute;
    z-index: -1;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    color: transparent;
    -webkit-text-stroke: 1px rgb(245 241 255 / 20%);
    font-family: var(--font-display);
    font-size: clamp(5rem, 18vw, 14rem);
    font-weight: 900;
    line-height: 0.8;
}
.format-phone :deep(.w-full) {
    width: 100%;
}
.chapter-index {
    position: absolute;
    right: 1rem;
    bottom: 0.4rem;
    color: rgb(245 241 255 / 18%);
    font-family: var(--font-display);
    font-size: 7rem;
    font-weight: 900;
    line-height: 1;
}
.formats-closing {
    margin: clamp(2.5rem, 6vw, 4rem) 0 0;
    text-align: center;
    font-family: var(--font-display);
    font-size: clamp(1.1rem, 2.5vw, 1.8rem);
    font-weight: 800;
}
@media (max-width: 720px) {
    .formats-section {
        padding-inline: 1rem;
    }
    .formats-header {
        align-items: start;
    }
    .format-counter {
        font-size: 1rem;
    }
    .format-chapter {
        grid-template-columns: minmax(0, 1fr);
        gap: 1.5rem;
        min-height: 0;
        padding: 1.25rem;
    }
    .format-chapter:nth-child(even) .format-copy,
    .format-chapter:nth-child(even) .format-phone {
        order: initial;
    }
    .format-phone {
        width: min(47vw, 15rem);
    }
    .format-callouts {
        gap: 0.4rem;
    }
    .format-callouts li {
        font-size: 0.75rem;
    }
    .chapter-index {
        font-size: 5rem;
    }
}
</style>
