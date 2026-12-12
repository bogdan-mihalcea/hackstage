<?php

namespace App\Songs\Import;

use DomainException;
use DOMDocument;
use DOMXPath;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class ResolveSongLink
{
    private const UNSUPPORTED = 'Folosește un link YouTube, YouTube Music, Spotify sau Apple Music.';

    private const TRACK_REQUIRED = 'Alege linkul unei piese, nu al unei liste.';

    private const NO_METADATA = 'Nu am putut găsi titlul și artistul piesei din link.';

    /**
     * @return array{source: 'youtube'|'spotify'|'apple', id: string, country?: string}
     */
    public function parse(string $link): array
    {
        $url = parse_url($link);
        if ($url === false || ! in_array(strtolower($url['scheme'] ?? ''), ['http', 'https'], true)
            || isset($url['user']) || isset($url['pass']) || isset($url['port'])) {
            throw new DomainException(self::UNSUPPORTED);
        }

        $host = strtolower($url['host'] ?? '');
        $path = $url['path'] ?? '';
        parse_str($url['query'] ?? '', $query);

        return match ($host) {
            'youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be' => [
                'source' => 'youtube',
                'id' => $this->youtubeId($host, $path, $query),
            ],
            'open.spotify.com' => preg_match('~^/(?:intl-[a-z]{2}/)?track/([a-zA-Z0-9]{22})/?$~D', $path, $matches)
                ? ['source' => 'spotify', 'id' => $matches[1]]
                : throw new DomainException(self::TRACK_REQUIRED),
            'music.apple.com' => $this->appleTrack($path, $query),
            default => throw new DomainException(self::UNSUPPORTED),
        };
    }

    /**
     * @return array{source: 'youtube'|'spotify'|'apple', target: string, title?: string, artist?: string}
     */
    public function resolve(string $link): array
    {
        $track = $this->parse($link);
        $source = $track['source'];
        $id = $track['id'];
        if ($source === 'youtube') {
            return ['source' => $source, 'target' => 'https://www.youtube.com/watch?v='.$id];
        }

        try {
            [$title, $artist] = $source === 'spotify'
                ? $this->spotifyMetadata($id)
                : $this->appleMetadata($id, $track['country']);
        } catch (ConnectionException $exception) {
            throw new DomainException(self::NO_METADATA, previous: $exception);
        }

        $title = is_string($title) ? Str::squish($title) : '';
        $artist = is_string($artist) ? Str::squish($artist) : '';
        if ($title === '' || $artist === '') {
            throw new DomainException(self::NO_METADATA);
        }

        return ['source' => $source, 'target' => "ytsearch1:{$artist} {$title}", 'title' => $title, 'artist' => $artist];
    }

    private function youtubeId(string $host, string $path, array $query): string
    {
        if ($host === 'youtu.be') {
            $id = preg_match('~^/([^/]+)/?$~D', $path, $matches) ? $matches[1] : null;
        } elseif ($path === '/watch') {
            $id = $query['v'] ?? null;
        } else {
            $id = preg_match('~^/(?:shorts|embed)/([^/]+)/?$~D', $path, $matches) ? $matches[1] : null;
        }

        if (! is_string($id) || ! preg_match('/^[a-zA-Z0-9_-]{11}$/D', $id)) {
            throw new DomainException(self::TRACK_REQUIRED);
        }

        return $id;
    }

    private function appleTrack(string $path, array $query): array
    {
        if (preg_match('~^/([a-zA-Z]{2})/song/(?:[^/]+/)?([0-9]+)/?$~D', $path, $matches)) {
            return ['source' => 'apple', 'id' => $matches[2], 'country' => strtolower($matches[1])];
        }

        $id = $query['i'] ?? null;
        if (is_string($id) && preg_match('/^[0-9]+$/D', $id)
            && preg_match('~^/([a-zA-Z]{2})/album/[^/]+/[0-9]+/?$~D', $path, $matches)) {
            return ['source' => 'apple', 'id' => $id, 'country' => strtolower($matches[1])];
        }

        throw new DomainException(self::TRACK_REQUIRED);
    }

    private function spotifyMetadata(string $id): array
    {
        $response = Http::timeout(10)->withoutRedirecting()->get('https://open.spotify.com/track/'.$id);
        if (! $response->successful() || $response->body() === '') {
            throw new DomainException(self::NO_METADATA);
        }

        $document = new DOMDocument;
        $document->loadHTML('<?xml encoding="UTF-8">'.$response->body(), LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
        $xpath = new DOMXPath($document);
        $title = $xpath->evaluate('string(//meta[@property="og:title"]/@content)');
        $description = $xpath->evaluate('string(//meta[@property="og:description"]/@content)');
        // The track description starts with the artist, followed by the album and track type.
        $artist = str_contains($description, ' · ') ? explode(' · ', $description, 2)[0] : '';

        return [$title, $artist];
    }

    private function appleMetadata(string $id, string $country): array
    {
        $response = Http::acceptJson()->timeout(10)->withoutRedirecting()->get('https://itunes.apple.com/lookup', [
            'id' => $id,
            'country' => $country,
        ]);
        if (! $response->successful()) {
            throw new DomainException(self::NO_METADATA);
        }

        $track = $response->json('results.0');

        return [$track['trackName'] ?? null, $track['artistName'] ?? null];
    }
}
