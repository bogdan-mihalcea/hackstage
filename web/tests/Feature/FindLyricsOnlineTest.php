<?php

use App\Lyrics\FindLyricsOnline;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

function lrclibRecord(array $attributes = []): array
{
    return array_replace([
        'trackName' => 'Drumul de seara!',
        'artistName' => 'PIESE DE HARTIE',
        'duration' => 211,
        'plainLyrics' => 'Cerul se deschide',
        'syncedLyrics' => '[00:02.00] Cerul se deschide',
        'instrumental' => false,
    ], $attributes);
}

it('cleans the title and sends only the track signature with a generic user agent', function (string $title) {
    Http::fake(['https://lrclib.net/api/get*' => Http::response(lrclibRecord())]);
    Http::preventStrayRequests();

    expect(app(FindLyricsOnline::class)->find($title, 'Piese de Hârtie', 211))->toBe([
        'plain' => 'Cerul se deschide',
        'synced' => '[00:02.00] Cerul se deschide',
        'duration' => 211.0,
        'provider' => 'lrclib',
    ]);

    Http::assertSentCount(1);
    Http::assertSent(function (Request $request) {
        parse_str(parse_url($request->url(), PHP_URL_QUERY), $query);

        return $query === ['track_name' => 'Drumul de seară', 'artist_name' => 'Piese de Hârtie', 'duration' => '211']
            && $request->hasHeader('User-Agent', 'lyrics-lookup/1.0');
    });
})->with([
    'artist and official video' => ['Piese de Hartie - Drumul de seară (Official Video)'],
    'brackets' => ['Drumul de seară [Videoclip Oficial]'],
    'pipe and featured artist' => ['Drumul de seară feat. Nume | Videoclip Oficial'],
    'featured artist in parentheses' => ['Drumul de seară (ft. Nume)'],
]);

it('rejects different versions and prefers synced matches, then the closest duration', function () {
    Http::fake([
        'https://lrclib.net/api/get*' => Http::response(lrclibRecord(['syncedLyrics' => null])),
        'https://lrclib.net/api/search*' => Http::response([
            lrclibRecord(['artistName' => 'Another artist']),
            lrclibRecord(['trackName' => 'Drumul de seara (Remix)']),
            lrclibRecord(['trackName' => 'The Drumul de seara']),
            lrclibRecord(['instrumental' => true]),
            lrclibRecord(['duration' => 212, 'plainLyrics' => 'Cel mai aproape']),
            lrclibRecord(['duration' => 208, 'plainLyrics' => 'Mai departe']),
        ]),
    ]);

    $result = app(FindLyricsOnline::class)->find('Drumul de seară', 'Piese de Hârtie', 211);

    expect($result['plain'])->toBe('Cel mai aproape')
        ->and($result['duration'])->toBe(212.0);
    Http::assertSentCount(2);
});

it('preserves a named version when removing a bracketed featured artist', function () {
    Http::fake([
        'https://lrclib.net/api/get*' => Http::response(lrclibRecord()),
        'https://lrclib.net/api/search*' => Http::response([
            lrclibRecord(['trackName' => 'Drumul de seara (Live)', 'plainLyrics' => 'Versiunea live']),
        ]),
    ]);

    expect(app(FindLyricsOnline::class)->find('Drumul de seară (ft. Nume) (Live)', 'Piese de Hârtie', 211)['plain'])->toBe('Versiunea live');
});

it('uses only plain text from a recording four to eight seconds away', function (int $duration, ?array $expected) {
    Http::fake([
        'https://lrclib.net/api/get*' => Http::response(status: 404),
        'https://lrclib.net/api/search*' => Http::response([lrclibRecord(['duration' => $duration])]),
    ]);

    expect(app(FindLyricsOnline::class)->find('Drumul de seară', 'Piese de Hârtie', 211))->toBe($expected);
})->with([
    'eight seconds away' => [219, ['plain' => 'Cerul se deschide', 'synced' => null, 'duration' => 219.0, 'provider' => 'lrclib']],
    'over eight seconds away' => [220, null],
]);

it('prefers a close plain match over a recording with unusable timings', function () {
    Http::fake([
        'https://lrclib.net/api/get*' => Http::response(status: 404),
        'https://lrclib.net/api/search*' => Http::response([
            lrclibRecord(['duration' => 205]),
            lrclibRecord(['duration' => 214, 'plainLyrics' => 'Textul apropiat', 'syncedLyrics' => null]),
        ]),
    ]);

    expect(app(FindLyricsOnline::class)->find('Drumul de seară', 'Piese de Hârtie', 211)['plain'])->toBe('Textul apropiat');
});

it('logs one reason and treats remote errors as a miss', function (string $scenario, string $reason) {
    Log::spy();
    Http::fake([
        'https://lrclib.net/api/get*' => match ($scenario) {
            'redirect' => Http::response('', 302, ['Location' => 'https://another-host.example']),
            'error' => Http::response('', 503),
            'timeout' => Http::failedConnection(),
            'unexpected JSON' => Http::response(['results' => []]),
        },
    ]);
    Http::preventStrayRequests();

    expect(app(FindLyricsOnline::class)->find('Drumul de seară', 'Piese de Hârtie', 211))->toBeNull();
    Log::shouldHaveReceived('info')->once()->with('LRCLIB lyrics lookup failed', ['reason' => $reason]);
})->with([
    ['redirect', 'get returned HTTP 302'],
    ['error', 'get returned HTTP 503'],
    ['timeout', 'connection failed or timed out'],
    ['unexpected JSON', 'invalid lyrics record'],
]);
