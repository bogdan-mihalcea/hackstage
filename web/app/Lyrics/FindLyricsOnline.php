<?php

namespace App\Lyrics;

use App\Songs\LrcParser;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;
use UnexpectedValueException;

class FindLyricsOnline
{
    public function __construct(private LrcParser $parser) {}

    /**
     * @return array{plain: string, synced: ?string, duration: ?float, provider: 'lrclib'}|null
     */
    public function find(string $title, string $artist, ?float $duration): ?array
    {
        $title = $this->cleanTitle($title, $artist);
        $artist = trim($artist);
        $track = AlignWrittenLyrics::normalize($title);
        $performer = AlignWrittenLyrics::normalize($artist);
        if ($track === '' || $performer === '') {
            return null;
        }

        $query = ['track_name' => $title, 'artist_name' => $artist];

        try {
            $record = $this->request('get', $query + ($duration === null ? [] : ['duration' => $duration]));
            $best = $record === null ? null : $this->candidate($record, $track, $performer, $duration);
            if ($best !== null && $best['score'] === [0, 0, 0.0]) {
                return $best['lyrics'];
            }

            foreach ($this->request('search', $query) as $record) {
                $candidate = $this->candidate($record, $track, $performer, $duration);
                if ($candidate !== null && ($best === null || $candidate['score'] < $best['score'])) {
                    $best = $candidate;
                }
            }

            return $best['lyrics'] ?? null;
        } catch (ConnectionException) {
            return $this->failed('connection failed or timed out');
        } catch (UnexpectedValueException $exception) {
            return $this->failed($exception->getMessage());
        } catch (Throwable $exception) {
            return $this->failed($exception::class);
        }
    }

    private function request(string $endpoint, array $query): ?array
    {
        $response = Http::acceptJson()
            ->withUserAgent('lyrics-lookup/1.0')
            ->withoutRedirecting()
            ->timeout((int) config('seed.lyrics_lookup.timeout', 8))
            ->get('https://lrclib.net/api/'.$endpoint, $query);

        if ($endpoint === 'get' && $response->notFound()) {
            return null;
        }
        if (! $response->successful()) {
            throw new UnexpectedValueException("{$endpoint} returned HTTP {$response->status()}");
        }

        $payload = $response->object();
        if ($endpoint === 'get' && $payload instanceof \stdClass) {
            return (array) $payload;
        }
        if ($endpoint === 'search' && is_array($payload)) {
            return array_map(fn (mixed $record) => $record instanceof \stdClass ? (array) $record : $record, $payload);
        }

        throw new UnexpectedValueException("invalid {$endpoint} response");
    }

    private function candidate(mixed $record, string $title, string $artist, ?float $duration): ?array
    {
        if (! is_array($record)
            || ! is_string($record['trackName'] ?? null)
            || ! is_string($record['artistName'] ?? null)
            || ! is_bool($record['instrumental'] ?? null)) {
            throw new UnexpectedValueException('invalid lyrics record');
        }

        if ($record['instrumental']
            || AlignWrittenLyrics::normalize($record['trackName']) !== $title
            || AlignWrittenLyrics::normalize($record['artistName']) !== $artist) {
            return null;
        }

        $recordDuration = $record['duration'] ?? null;
        $plain = $record['plainLyrics'] ?? null;
        $synced = $record['syncedLyrics'] ?? null;
        if (($recordDuration !== null && (! is_numeric($recordDuration) || ! is_finite((float) $recordDuration) || $recordDuration <= 0))
            || ($plain !== null && ! is_string($plain))
            || ($synced !== null && ! is_string($synced))) {
            throw new UnexpectedValueException('invalid lyrics record fields');
        }

        $recordDuration = $recordDuration === null ? null : (float) $recordDuration;
        $distance = $duration === null || $recordDuration === null ? null : abs($duration - $recordDuration);
        if ($distance !== null && $distance > 8) {
            return null;
        }

        $plain = trim($plain ?? '');
        $timedRows = $synced === null ? [] : $this->parser->parse(Str::chopStart($synced, "\u{FEFF}"));
        if ($plain === '') {
            $plain = implode("\n", array_column($timedRows, 'text'));
        }
        if ($plain === '') {
            return null;
        }

        $tier = match (true) {
            $distance === null => 1,
            $distance > 3 => 2,
            default => 0,
        };
        $synced = $tier === 2 || $timedRows === [] ? null : $synced;

        return [
            'score' => [$tier, (int) ($synced === null), $distance ?? INF],
            'lyrics' => ['plain' => $plain, 'synced' => $synced, 'duration' => $recordDuration, 'provider' => 'lrclib'],
        ];
    }

    private function cleanTitle(string $title, string $artist): string
    {
        $title = Str::squish($title);
        if (preg_match('/^(.+?)\s+[-–—]\s+(.+)$/u', $title, $parts)
            && AlignWrittenLyrics::normalize($parts[1]) === AlignWrittenLyrics::normalize($artist)) {
            $title = $parts[2];
        }

        $featured = 'f(?:ea)?t\.?\s+';
        $title = Str::squish(preg_replace('/(?:\(\s*'.$featured.'[^)]*\)|\[\s*'.$featured.'[^\]]*\])/iu', '', $title) ?? $title);

        $label = '(?:official\s+(?:music\s+)?(?:video|audio|lyric\s+video)|videoclip\s+oficial|lyric\s+video)';
        do {
            $previous = $title;
            $title = trim(preg_replace('/\s*(?:\('.$label.'\)|\['.$label.'\]|\|\s*'.$label.')$/iu', '', $title) ?? $title);
        } while ($title !== $previous);

        return trim(preg_replace('/\s+'.$featured.'.*$/iu', '', $title) ?? $title);
    }

    private function failed(string $reason): null
    {
        Log::info('LRCLIB lyrics lookup failed', ['reason' => $reason]);

        return null;
    }
}
