<?php

use App\Corrections\InterpretByRules;
use App\Jobs\GenerateBatch;
use App\Jobs\RenderVersion;
use App\Models\ApiRequest;
use App\Models\Batch;
use App\Models\Footage;
use App\Models\Fragment;
use App\Models\Song;
use App\Models\Variant;
use App\Models\Version;
use App\Songs\ReserveApiRequest;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Symfony\Component\Process\Process;

function makeArtistActionFixture(string $format = 'pov'): array
{
    $lyrics = [
        [
            'id' => 'L2',
            'start' => 0.0,
            'end' => 4.0,
            'text' => 'Toată gașca-n mașină, geamurile jos',
            'words' => [['Toată', 0.0], ['gașca-n', 0.4], ['mașină,', 0.9], ['geamurile', 1.6], ['jos', 2.3]],
        ],
        [
            'id' => 'L3',
            'start' => 4.0,
            'end' => 8.0,
            'text' => 'Ne prinde seara printre lumini',
            'words' => [['Ne', 4.0], ['prinde', 4.4], ['seara', 4.8], ['printre', 5.2], ['lumini', 5.6]],
        ],
    ];
    $song = Song::query()->create([
        'title' => 'Drumul de hârtie',
        'artist' => 'Mira de Hârtie',
        'audio_path' => 'test-missing/audio.m4a',
        'duration' => 40,
        'lyrics' => $lyrics,
        'lyrics_source' => 'lrc',
        'status' => 'gata',
        'is_demo' => true,
    ]);
    $batch = Batch::query()->create([
        'song_id' => $song->id,
        'number' => 1,
        'ai_mode' => 'simulat',
        'started_at' => now()->subMinutes(3),
        'first_clip_ready_at' => now()->subMinutes(2),
        'ready_at' => now()->subMinute(),
    ]);
    $song->forceFill(['batch_id' => $batch->id])->save();

    $footages = collect([
        ['label' => 'fereastra la apus', 'origin' => 'upload'],
        ['label' => 'luminițe pe perete', 'origin' => 'upload'],
        ['label' => 'cana de pe birou', 'origin' => 'upload'],
        ['label' => 'steag la concert', 'origin' => 'ai_image'],
    ])->map(fn (array $attributes) => Footage::query()->create([
        'song_id' => $song->id,
        'label' => $attributes['label'],
        'path' => 'test-footage/'.Str::uuid().'.webp',
        'origin' => $attributes['origin'],
    ]))->values();

    $fragment = Fragment::query()->create([
        'batch_id' => $batch->id,
        'song_id' => $song->id,
        'position' => 1,
        'author' => 'simulat',
        'kind' => 'vers',
        'start' => 8,
        'end' => 16,
        'line_ids' => ['L2', 'L3'],
        'reason' => 'Refrenul începe aici.',
        'fan_prompt' => 'Filmează un obiect care îți amintește de piesă.',
    ]);

    $texts = $format === 'mesaj'
        ? [[
            'id' => 't1',
            'role' => 'mesaj',
            'text' => 'Seara ne prinde împreună acasă',
            'start' => 0.0,
            'end' => 8.0,
            'position' => 'sus',
            'chosen_by' => 'ai',
        ]]
        : [
            [
                'id' => 't1',
                'role' => 'pov',
                'text' => 'POV: am plecat fără să spunem cuiva',
                'start' => 0.0,
                'end' => 3.0,
                'position' => 'sus',
                'chosen_by' => 'ai',
            ],
            [
                'id' => 't2',
                'role' => 'vers',
                'text' => $lyrics[0]['text'],
                'line_id' => 'L2',
                'start' => 0.0,
                'end' => 4.0,
                'position' => 'jos',
                'chosen_by' => 'ai',
                'words' => $lyrics[0]['words'],
            ],
            [
                'id' => 't3',
                'role' => 'vers',
                'text' => $lyrics[1]['text'],
                'line_id' => 'L3',
                'start' => 4.0,
                'end' => 8.0,
                'position' => 'jos',
                'chosen_by' => 'ai',
                'words' => $lyrics[1]['words'],
            ],
        ];
    $shotCount = $format === 'mesaj' ? 2 : 3;
    $shots = collect(range(0, $shotCount - 1))->map(fn (int $index) => [
        'id' => 'c'.($index + 1),
        'footage_id' => $footages[$index]->id,
        'label' => $footages[$index]->label,
        'in' => 1.0,
        'start' => [0.0, 3.0, 5.5][$index],
        'duration' => [3.0, 2.5, 2.5][$index],
        'chosen_by' => 'ai',
    ])->all();
    $plan = [
        'format' => $format,
        'fragment' => ['start' => 8.0, 'end' => 16.0],
        'duration' => 8.0,
        'accent' => null,
        'ai_label' => 'Montaj asistat de AI',
        'shots' => $shots,
        'texts' => $texts,
        'lyrics' => $lyrics,
    ];
    $variant = Variant::query()->create([
        'song_id' => $song->id,
        'fragment_id' => $fragment->id,
        'format' => $format,
        'status' => 'propus',
    ]);
    $version = $variant->versions()->create([
        'number' => 1,
        'author' => 'ai',
        'plan' => $plan,
        'render_status' => 'gata',
        'output_path' => 'test-media/version-1.mp4',
        'poster_path' => 'test-media/version-1.jpg',
    ]);

    return compact('song', 'batch', 'fragment', 'variant', 'version', 'plan', 'footages');
}

function createArtistActionAudio(): string
{
    $path = sys_get_temp_dir().'/seed-test-'.Str::uuid().'.m4a';
    $process = new Process([
        config('seed.ffmpeg', 'ffmpeg'),
        '-hide_banner',
        '-loglevel', 'error',
        '-f', 'lavfi',
        '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100',
        '-t', '16',
        '-c:a', 'aac',
        '-b:a', '96k',
        '-y',
        $path,
    ]);
    $process->setTimeout(30);
    $process->mustRun();

    return $path;
}

/** @return array{temp_audio: string, disk_paths: list<string>} */
function addArtistActionMedia(Song $song, Version $version): array
{
    $audio = createArtistActionAudio();
    $prefix = 'correction-test/'.Str::uuid();
    $paths = [
        $prefix.'/audio.m4a',
        $prefix.'/version.mp4',
        $prefix.'/poster.jpg',
    ];
    $disk = Storage::disk('local');
    $disk->put($paths[0], file_get_contents($audio));
    $disk->put($paths[1], 'test approved clip');
    $disk->put($paths[2], 'test approved poster');
    $song->forceFill(['audio_path' => $paths[0]])->save();
    $version->forceFill(['output_path' => $paths[1], 'poster_path' => $paths[2]])->save();

    return ['temp_audio' => $audio, 'disk_paths' => $paths];
}

function cleanArtistActionMedia(array $media, ?string $kitToken = null): void
{
    if (isset($media['temp_audio']) && is_file($media['temp_audio'])) {
        @unlink($media['temp_audio']);
    }
    if (isset($media['disk_paths'])) {
        Storage::disk('local')->delete($media['disk_paths']);
    }
    if ($kitToken) {
        File::deleteDirectory(storage_path('app/kits/'.$kitToken));
    }
}

function assertArtistFixtureKeys(mixed $actual, mixed $fixture): void
{
    if (! is_array($actual) || ! is_array($fixture)) {
        return;
    }

    if (! array_is_list($actual) && ! array_is_list($fixture)) {
        expect(array_keys($actual))->toEqualCanonicalizing(array_keys($fixture));
        foreach ($actual as $key => $value) {
            if (is_array($value) && array_key_exists($key, $fixture)) {
                assertArtistFixtureKeys($value, $fixture[$key]);
            }
        }

        return;
    }

    if (! array_is_list($actual) || ! array_is_list($fixture) || $fixture === []) {
        return;
    }

    foreach ($actual as $index => $value) {
        if (! is_array($value)) {
            continue;
        }

        $expected = $fixture[$index] ?? $fixture[0];
        if (isset($value['role'])) {
            $expected = collect($fixture)->firstWhere('role', $value['role']) ?? $expected;
        }
        assertArtistFixtureKeys($value, $expected);
    }
}

it('returns the exact correction response, stores the next version and reserves repeat requests', function () {
    $fixture = makeArtistActionFixture();
    Queue::fake();
    $requestId = 'c0a20000-0000-4000-8000-000000000407';
    $body = [
        'instruction' => 'Înlocuiește fereastra la apus din primul cadru cu cana de pe birou. Păstrează restul.',
        'base_version_id' => $fixture['version']->id,
        'request_id' => $requestId,
    ];

    $response = $this->postJson("/api/variants/{$fixture['variant']->id}/correct", $body)
        ->assertOk()
        ->assertExactJson([
            'status' => 'gata',
            'request_id' => $requestId,
            'version_id' => Version::query()->where('variant_id', $fixture['variant']->id)->where('number', 2)->value('id'),
        ]);
    $versionTwo = Version::query()->where('variant_id', $fixture['variant']->id)->where('number', 2)->firstOrFail();

    expect($versionTwo->parent_id)->toBe($fixture['version']->id)
        ->and($versionTwo->author)->toBe('artist')
        ->and($versionTwo->render_status)->toBe('in_coada')
        ->and($versionTwo->changes['author'])->toBe('artist')
        ->and($versionTwo->changes['mode'])->toBe('simulat')
        ->and($versionTwo->changes['changed'][0])->toBe('Cadrul 1: fereastra la apus → cana de pe birou')
        ->and($versionTwo->changes['kept'])->not->toBeEmpty()
        ->and($versionTwo->changes['rejected'])->toBe([]);

    $repeat = $this->postJson("/api/variants/{$fixture['variant']->id}/correct", $body)->assertOk();
    expect($repeat->json())->toBe($response->json())
        ->and(Version::query()->where('variant_id', $fixture['variant']->id)->count())->toBe(2)
        ->and(ApiRequest::query()->where('key', $requestId)->count())->toBe(1);
    Queue::assertPushedOn('priority', RenderVersion::class);
    expect(Queue::pushed(RenderVersion::class, fn ($job, $queue) => $queue === 'priority'))->toHaveCount(1);

    $this->postJson("/api/variants/{$fixture['variant']->id}/correct", [
        ...$body,
        'instruction' => 'schimbă piesa',
    ])->assertStatus(409)
        ->assertExactJson(['message' => 'Identificatorul cererii a fost folosit cu alte date.']);
});

it('returns and stores a rejection when the request asks to change the song', function () {
    $fixture = makeArtistActionFixture();
    Queue::fake();
    $requestId = 'c0a20000-0000-4000-8000-000000000408';
    $body = [
        'instruction' => 'schimbă piesa',
        'base_version_id' => $fixture['version']->id,
        'request_id' => $requestId,
    ];
    $expected = [
        'status' => 'gata',
        'request_id' => $requestId,
        'version_id' => null,
        'rejected' => [
            'mode' => 'simulat',
            'summary' => 'Corectura nu poate schimba piesa.',
            'reasons' => ['Poți modifica montajul și textul, dar nu poți înlocui piesa.'],
        ],
    ];

    $this->postJson("/api/variants/{$fixture['variant']->id}/correct", $body)
        ->assertOk()
        ->assertExactJson($expected);
    $this->postJson("/api/variants/{$fixture['variant']->id}/correct", $body)
        ->assertOk()
        ->assertExactJson($expected);

    expect(Version::query()->where('variant_id', $fixture['variant']->id)->count())->toBe(1);
    Queue::assertNothingPushed();
});

it('returns the stored in-progress response when the same correction key is still being worked on', function () {
    $fixture = makeArtistActionFixture();
    $requestId = 'c0a20000-0000-4000-8000-000000000409';
    $body = [
        'instruction' => 'schimbă piesa',
        'base_version_id' => $fixture['version']->id,
        'request_id' => $requestId,
    ];
    app(ReserveApiRequest::class)->reserve(
        $requestId,
        'POST /api/variants/'.$fixture['variant']->id.'/correct',
        $body,
    );

    $this->postJson("/api/variants/{$fixture['variant']->id}/correct", $body)
        ->assertOk()
        ->assertExactJson(['status' => 'in_lucru', 'request_id' => $requestId, 'version_id' => null]);
});

it('rejects approval of versions that are not rendered or belong to another variant', function () {
    $fixture = makeArtistActionFixture();
    $pending = $fixture['variant']->versions()->create([
        'number' => 2,
        'author' => 'artist',
        'parent_id' => $fixture['version']->id,
        'plan' => $fixture['plan'],
        'render_status' => 'in_coada',
    ]);
    $other = makeArtistActionFixture();

    $this->postJson("/api/variants/{$fixture['variant']->id}/approve", ['version_id' => $pending->id])
        ->assertStatus(422)
        ->assertExactJson(['message' => 'Versiunea nu este încă randată.']);
    $this->postJson("/api/variants/{$fixture['variant']->id}/approve", ['version_id' => $other['version']->id])
        ->assertStatus(422)
        ->assertExactJson(['message' => 'Versiunea nu aparține acestei variante.']);

    expect($fixture['variant']->fresh()->approved_version_id)->toBeNull()
        ->and($pending->fresh()->kit_token)->toBeNull()
        ->and(DB::table('kits')->count())->toBe(0);
});

it('approves a rendered version, issues a real kit once and exposes the approved kit in lot', function () {
    $fixture = makeArtistActionFixture();
    $media = addArtistActionMedia($fixture['song'], $fixture['version']);
    $token = null;

    try {
        $response = $this->postJson("/api/variants/{$fixture['variant']->id}/approve", ['version_id' => $fixture['version']->id])
            ->assertOk()
            ->assertJsonPath('variant_id', $fixture['variant']->id)
            ->assertJsonPath('approved_version_id', $fixture['version']->id);
        $token = $response->json('kit.token');

        expect($token)->toMatch('/^[A-Z0-9]{10}$/')
            ->and($response->json('kit.url'))->toBe(url('/k/'.$token.'?e=qr'))
            ->and(DB::table('kits')->where('token', $token)->count())->toBe(1)
            ->and($fixture['variant']->fresh()->status)->toBe('aprobat')
            ->and($fixture['version']->fresh()->approved_at)->not->toBeNull();

        $repeat = $this->postJson("/api/variants/{$fixture['variant']->id}/approve", ['version_id' => $fixture['version']->id])->assertOk();
        expect($repeat->json())->toBe($response->json())
            ->and(DB::table('kits')->where('token', $token)->count())->toBe(1);

        $lot = $this->getJson("/api/songs/{$fixture['song']->id}/lot")->assertOk()->json();
        expect($lot['variants'][0]['kit'])->toBe($response->json('kit'))
            ->and($lot['variants'][0]['status'])->toBe('aprobat');
    } finally {
        cleanArtistActionMedia($media, $token);
    }
});

it('rolls back approval data and returns a Romanian message when kit issuance fails', function () {
    $fixture = makeArtistActionFixture();

    $this->postJson("/api/variants/{$fixture['variant']->id}/approve", ['version_id' => $fixture['version']->id])
        ->assertStatus(500)
        ->assertExactJson(['message' => 'Nu am putut pregăti kitul. Încearcă din nou.']);

    expect($fixture['version']->fresh()->kit_token)->toBeNull()
        ->and($fixture['version']->fresh()->approved_at)->toBeNull()
        ->and($fixture['variant']->fresh()->approved_version_id)->toBeNull()
        ->and(DB::table('kits')->count())->toBe(0);
});

it('removes partial kit files when FFmpeg fails during kit issuance', function () {
    $fixture = makeArtistActionFixture();
    $media = addArtistActionMedia($fixture['song'], $fixture['version']);
    $token = 'FAIL000001';
    $fixture['version']->forceFill(['kit_token' => $token])->save();
    Storage::disk('local')->put($media['disk_paths'][0], 'not a valid audio file');

    try {
        $this->postJson("/api/variants/{$fixture['variant']->id}/approve", ['version_id' => $fixture['version']->id])
            ->assertStatus(500)
            ->assertExactJson(['message' => 'Nu am putut pregăti kitul. Încearcă din nou.']);

        expect(is_dir(storage_path('app/kits/'.$token)))->toBeFalse()
            ->and(DB::table('kits')->where('token', $token)->count())->toBe(0)
            ->and($fixture['version']->fresh()->approved_at)->toBeNull()
            ->and($fixture['variant']->fresh()->approved_version_id)->toBeNull();
    } finally {
        cleanArtistActionMedia($media, $token);
    }
});

it('matches generated correction suggestions and the corrected approved lot to the mobile fixture keys', function () {
    $fixture = makeArtistActionFixture();
    $message = makeArtistActionFixture('mesaj');
    Queue::fake();

    foreach ([$fixture, $message] as $variantFixture) {
        $lot = $this->getJson("/api/songs/{$variantFixture['song']->id}/lot")->assertOk()->json();
        foreach ($lot['variants'] as $variantData) {
            $versionData = $variantData['versions'][0];
            foreach ($versionData['suggestions'] as $suggestion) {
                $interpreted = app(InterpretByRules::class)->interpret(
                    $versionData['plan'],
                    $variantFixture['footages']->map(fn (Footage $footage) => ['id' => $footage->id, 'label' => $footage->label])->all(),
                    $suggestion,
                );
                expect($interpreted['ops'])->not->toBeEmpty()
                    ->and($interpreted['unsupported'])->toBeNull();
            }
        }
    }

    $requestId = 'c0a20000-0000-4000-8000-000000000410';
    $this->postJson("/api/variants/{$fixture['variant']->id}/correct", [
        'instruction' => 'Înlocuiește fereastra la apus din primul cadru cu cana de pe birou. Păstrează restul.',
        'base_version_id' => $fixture['version']->id,
        'request_id' => $requestId,
    ])->assertOk();
    $versionTwo = Version::query()->where('variant_id', $fixture['variant']->id)->where('number', 2)->firstOrFail();
    $media = addArtistActionMedia($fixture['song'], $versionTwo);
    $token = null;

    try {
        $versionTwo->forceFill(['render_status' => 'gata'])->save();
        $approval = $this->postJson("/api/variants/{$fixture['variant']->id}/approve", ['version_id' => $versionTwo->id])->assertOk();
        $token = $approval->json('kit.token');
        $lotAfter = $this->getJson("/api/songs/{$fixture['song']->id}/lot")->assertOk()->json();
        $fixtureJson = json_decode(
            file_get_contents(dirname(base_path()).'/app/src/fixtures/lot-corrected-v2.json'),
            true,
            flags: JSON_THROW_ON_ERROR,
        );

        assertArtistFixtureKeys($lotAfter, $fixtureJson);
        expect($lotAfter['variants'][0]['corrections_count'])->toBe(1)
            ->and($lotAfter['variants'][0]['correction_seconds'])->toBeNumeric()
            ->and($lotAfter['variants'][0]['kit']['token'])->toBe($token)
            ->and($lotAfter['variants'][0]['versions'][1]['changes']['kept'])->not->toBeEmpty();
    } finally {
        cleanArtistActionMedia($media, $token);
    }
});

it('redirects the web correction route with the action result in the session', function () {
    $fixture = makeArtistActionFixture();
    Queue::fake();

    $this->from('/studio')->post("/variants/{$fixture['variant']->id}/correct", [
        'instruction' => 'Mută versurile sus',
        'base_version_id' => $fixture['version']->id,
    ])->assertRedirect('/studio')
        ->assertSessionHas('correction_result.version_id');
});

it('enforces stage visibility on every artist route for :dataset', function (string $teamUsers, ?string $user, bool $seesStage) {
    config(['seed.team_users' => $teamUsers]);
    if ($user !== null) {
        $this->withHeaders(['Authorization' => 'Basic '.base64_encode($user.':x')]);
    }

    Queue::fake();
    $disk = Storage::fake('local');
    $regular = makeArtistActionFixture();
    $stage = makeArtistActionFixture();
    $stage['song']->update(['is_demo' => false, 'is_stage' => true]);
    foreach ([$regular, $stage] as $fixture) {
        $fixture['song']->update(['status' => 'versuri']);
        $disk->put($fixture['song']->audio_path, 'audio');
        $disk->put($fixture['footages'][0]->path, 'footage');
        $disk->put("media/versions/{$fixture['version']->id}.mp4", 'clip');
        $disk->put("media/versions/{$fixture['version']->id}.jpg", 'poster');
    }

    $expectedIds = $seesStage ? [$regular['song']->id, $stage['song']->id] : [$regular['song']->id];
    expect(array_column($this->getJson('/api/songs')->assertOk()->json('songs'), 'id'))->toBe($expectedIds);
    $this->get('/studio')->assertInertia(fn (Assert $page) => $page->component('Studio')
        ->has('songs', count($expectedIds))
        ->where('songs.0.id', $seesStage ? $stage['song']->id : $regular['song']->id));

    if (! $seesStage) {
        $songId = $stage['song']->id;
        $variantId = $stage['variant']->id;
        $versionId = $stage['version']->id;
        $footageId = $stage['footages'][0]->id;
        $correction = ['instruction' => 'Mută versurile sus', 'base_version_id' => $versionId, 'request_id' => (string) Str::uuid()];
        $approval = ['version_id' => $versionId];
        foreach ([
            ['GET', "/api/songs/{$songId}/lot", [], 'Piesa nu există.'],
            ['POST', "/api/songs/{$songId}/generate", ['request_id' => (string) Str::uuid()], 'Piesa nu există.'],
            ['GET', "/songs/{$songId}", [], 'Piesa nu există.'],
            ['POST', "/songs/{$songId}/lyrics", [], 'Piesa nu există.'],
            ['POST', "/songs/{$songId}/generate", [], 'Piesa nu există.'],
            ['GET', "/media/songs/{$songId}/audio", [], 'Piesa nu există.'],
            ['GET', "/media/songs/{$songId}/footage/{$footageId}", [], 'Piesa nu există.'],
            ['GET', "/media/versions/{$versionId}.mp4", [], 'Fișierul nu există.'],
            ['GET', "/media/versions/{$versionId}.jpg", [], 'Fișierul nu există.'],
            ['POST', "/api/variants/{$variantId}/correct", $correction, 'Varianta nu există.'],
            ['POST', "/api/variants/{$variantId}/approve", $approval, 'Varianta nu există.'],
            ['POST', "/variants/{$variantId}/correct", $correction, 'Varianta nu există.'],
            ['POST', "/variants/{$variantId}/approve", $approval, 'Varianta nu există.'],
        ] as [$method, $url, $data, $message]) {
            $this->json($method, $url, $data)->assertNotFound()->assertJsonPath('message', $message);
        }

        Queue::assertNothingPushed();
        expect($stage['song']->fresh()->status)->toBe('versuri')
            ->and($stage['variant']->fresh()->approved_version_id)->toBeNull()
            ->and($stage['variant']->versions()->count())->toBe(1)
            ->and(ApiRequest::query()->count())->toBe(0);
    }

    ['song' => $song, 'variant' => $variant, 'version' => $version, 'footages' => $footages] = $seesStage ? $stage : $regular;
    $media = addArtistActionMedia($song, $version);

    try {
        $this->getJson("/api/songs/{$song->id}/lot")->assertOk()->assertJsonPath('song.id', $song->id);
        $this->get("/songs/{$song->id}")->assertOk()->assertInertia(fn (Assert $page) => $page->where('song.id', $song->id));
        $this->get("/media/songs/{$song->id}/audio")->assertOk();
        $this->get("/media/songs/{$song->id}/footage/{$footages[0]->id}")->assertOk();
        $this->get("/media/versions/{$version->id}.mp4")->assertOk();
        $this->get("/media/versions/{$version->id}.jpg")->assertOk();

        $this->post("/songs/{$song->id}/lyrics", ['lyrics' => [[
            'id' => 'L2', 'start' => 0, 'end' => 4, 'text' => 'Vers corectat', 'section' => 'strofa',
        ]]])->assertRedirect(route('songs.show', $song))->assertSessionHasNoErrors();
        expect($song->fresh()->lyrics[0]['text'])->toBe('Vers corectat');

        $correction = ['instruction' => 'Mută versurile sus', 'base_version_id' => $version->id, 'request_id' => (string) Str::uuid()];
        $this->postJson("/api/variants/{$variant->id}/correct", $correction)->assertOk()->assertJsonPath('status', 'gata');
        $this->from('/studio')->post("/variants/{$variant->id}/correct", $correction)
            ->assertRedirect('/studio')->assertSessionHas('correction_result.version_id');
        expect($variant->versions()->count())->toBe(3);

        $approval = ['version_id' => $version->id];
        $this->postJson("/api/variants/{$variant->id}/approve", $approval)->assertOk()
            ->assertJsonPath('approved_version_id', $version->id);
        $this->from('/studio')->post("/variants/{$variant->id}/approve", $approval)
            ->assertRedirect('/studio')->assertSessionHas('success', 'Versiunea a fost aprobată.');
        expect($variant->fresh()->approved_version_id)->toBe($version->id);

        $this->post("/songs/{$song->id}/generate")->assertRedirect(route('songs.show', $song));
        $this->postJson("/api/songs/{$song->id}/generate", ['request_id' => (string) Str::uuid()])
            ->assertOk()->assertJsonPath('status', 'in_lucru');
        Queue::assertPushed(GenerateBatch::class, fn (GenerateBatch $job) => $job->songId === $song->id);
    } finally {
        cleanArtistActionMedia($media, $version->fresh()->kit_token);
    }
})->with([
    'team' => ['echipa', 'echipa', true],
    'case-insensitive team name with a space' => [' altul , ECHIPA Seed ,, ', 'echipa seed', true],
    'empty local list' => ['', null, true],
    'evaluator' => ['echipa', 'demo', false],
    'missing Authorization header' => ['echipa', null, false],
]);
