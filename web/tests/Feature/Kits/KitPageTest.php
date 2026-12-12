<?php

use App\Kits\Kit;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();

    Kit::query()->create([
        'token' => 'demoKit001',
        'title' => 'Drumul de hârtie',
        'artist' => 'Mira de Hârtie',
        'fragment_start' => 4,
        'fragment_end' => 12,
        'duration' => 8,
        'audio_path' => 'kits/demoKit001/fragment.m4a',
        'lyrics' => [],
        'ai_label' => 'Montaj asistat de AI',
    ]);
});

it('renders the public kit with the token and QR entry flag', function (string $query, bool $fromQr) {
    $this->get('/k/demoKit001'.$query)
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('kit/Show')
            ->where('token', 'demoKit001')
            ->where('fromQr', $fromQr)
            ->missing('kit'));

    $this->assertDatabaseEmpty('kit_opens');
})->with([
    'link' => ['', false],
    'QR' => ['?e=qr', true],
    'successful TikTok return' => ['?tiktok=conectat', false],
    'failed TikTok return' => ['?tiktok=esec', false],
]);

it('renders a friendly page for an unknown token', function () {
    $this->get('/k/nope')
        ->assertNotFound()
        ->assertInertia(fn (Assert $page) => $page->component('kit/Missing'));
});

it('stores the source of a kit open', function (array $body, string $source) {
    $this->withHeader('X-Fan-Key', 'fan-key-source')
        ->postJson('/api/k/demoKit001/open', $body)
        ->assertOk();

    $this->assertDatabaseHas('kit_opens', [
        'key_hash' => hash('sha256', 'fan-key-source'),
        'source' => $source,
    ]);
})->with([
    'browser' => [['entry' => 'qr', 'source' => 'browser'], 'browser'],
    'default' => [['entry' => 'link'], 'aplicatie'],
]);
