<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import ClosingBand from '@/components/ClosingBand.vue';
import FestivalSection from '@/components/FestivalSection.vue';
import ProofSection from '@/components/ProofSection.vue';
import StoryScene from '@/components/StoryScene.vue';
</script>

<template>
    <!-- Temporary page for building the landing sections in isolation. -->
    <Head title="Lab" />
    <main>
        <div class="flex min-h-[70vh] items-end px-5 pb-10 text-muted">
            Derulează în jos.
        </div>
        <StoryScene />
        <FestivalSection />
        <ProofSection />
        <ClosingBand />
        <footer class="px-5 py-10 text-sm text-muted">Sfârșit.</footer>
    </main>
</template>
