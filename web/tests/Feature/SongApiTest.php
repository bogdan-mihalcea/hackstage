<?php

use App\Jobs\GenerateBatch;
use App\Models\ApiRequest;
use App\Models\Song;
use App\Songs\LoadDemoSong;
use Illuminate\Support\Facades\Queue;

function makeApiSong(array $attributes = []): Song
{
    return Song::query()->create(array_merge([
        'title' => 'Piesă fictivă',
        'artist' => 'Artist fictiv',
        'audio_path' => 'demo-song/audio.m4a',
        'duration' => 60,
        'lyrics' => [],
        'lyrics_source' => 'lrc',
        'status' => 'versuri',
    ], $attributes));
}

it('lists songs and returns an empty lot before the first batch', function () {
    $song = makeApiSong(['is_demo' => true]);

    $this->getJson('/api/songs')
        ->assertOk()
        ->assertExactJson([
            'songs' => [[
                'id' => $song->id,
                'title' => 'Piesă fictivă',
                'artist' => 'Artist fictiv',
                'status' => 'versuri',
                'duration' => 60,
                'is_demo' => true,
                'is_stage' => false,
                'batch_id' => null,
            ]],
        ]);

    $this->getJson("/api/songs/{$song->id}/lot")
        ->assertOk()
        ->assertExactJson([
            'song' => [
                'id' => $song->id,
                'title' => 'Piesă fictivă',
                'artist' => 'Artist fictiv',
                'status' => 'versuri',
            ],
            'batch' => null,
            'fragments' => [],
            'variants' => [],
        ]);
});

it('returns a Romanian JSON 404 for a song that does not exist', function () {
    $this->getJson('/api/songs/999/lot')
        ->assertNotFound()
        ->assertExactJson(['message' => 'Piesa nu există.']);
});

it('reserves generation requests and rejects key reuse with a different body', function () {
    $song = makeApiSong();
    $requestId = 'a1b20000-0000-4000-8000-000000000042';
    Queue::fake();

    $first = $this->postJson("/api/songs/{$song->id}/generate", ['request_id' => $requestId])
        ->assertOk()
        ->assertExactJson(['status' => 'in_lucru', 'request_id' => $requestId, 'batch_id' => null]);
    $repeat = $this->postJson("/api/songs/{$song->id}/generate", ['request_id' => $requestId])
        ->assertOk();

    expect($repeat->json())->toBe($first->json())
        ->and(ApiRequest::query()->count())->toBe(1);

    Queue::assertPushed(GenerateBatch::class, 1);

    $this->postJson("/api/songs/{$song->id}/generate", [
        'request_id' => $requestId,
        'extra' => 'different',
    ])->assertStatus(409)
        ->assertExactJson(['message' => 'Identificatorul cererii a fost folosit cu alte date.']);
});

it('routes web demo and generate actions back through the artist flow', function () {
    $loader = $this->mock(LoadDemoSong::class);
    $loader->shouldReceive('load')->once()->withNoArgs()->andReturn(new Song);

    $this->post('/songs/demo')->assertRedirect(route('studio'));

    $song = makeApiSong();
    Queue::fake();

    $this->from('/studio')->post("/songs/{$song->id}/generate")->assertRedirect(route('songs.show', $song));
    Queue::assertPushedOn('priority', GenerateBatch::class);
});
