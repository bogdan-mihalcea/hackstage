<?php

namespace App\Http\Controllers\Api;

use App\Access\Viewer;
use App\Http\Controllers\Controller;
use App\Jobs\GenerateBatch;
use App\Models\ApiRequest;
use App\Models\Song;
use App\Models\Variant;
use App\Models\Version;
use App\Songs\ExpireStaleWork;
use App\Songs\ReserveApiRequest;
use DateTimeInterface;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class SongController extends Controller
{
    public function index(Viewer $viewer, ExpireStaleWork $expiry): JsonResponse
    {
        $songs = Song::visibleTo($viewer);
        $expiry->runThrottled($songs, 'list');

        return response()->json([
            'songs' => $songs->orderBy('id')->get([
                'id', 'title', 'artist', 'status', 'duration', 'is_demo', 'is_stage', 'batch_id',
            ])->map(fn (Song $song) => [
                'id' => $song->id,
                'title' => $song->title,
                'artist' => $song->artist,
                'status' => $song->status,
                'duration' => $song->duration,
                'is_demo' => $song->is_demo,
                'is_stage' => $song->is_stage,
                'batch_id' => $song->batch_id,
            ])->all(),
        ]);
    }

    public function lot(int $id, Viewer $viewer, ExpireStaleWork $expiry): JsonResponse
    {
        $songs = Song::visibleTo($viewer)->whereKey($id);
        $expiry->runThrottled($songs, 'song:'.$id);

        $song = $songs->with([
            'batch.fragments.variants.versions' => fn ($query) => $query->orderBy('number'),
        ])->first();

        if (! $song) {
            return response()->json(['message' => 'Piesa nu există.'], 404);
        }

        $batch = $song->batch;
        if (! $batch) {
            return response()->json([
                'song' => $this->songData($song),
                'batch' => null,
                'fragments' => [],
                'variants' => [],
            ]);
        }

        $fragments = $batch->fragments->sortBy('position')->values();

        return response()->json([
            'song' => $this->songData($song),
            'batch' => [
                'batch_id' => $batch->id,
                'number' => $batch->number,
                'ai_mode' => $batch->ai_mode,
                'started_at' => $this->utcIso($batch->started_at),
                'first_clip_ready_at' => $this->utcIso($batch->first_clip_ready_at),
                'ready_at' => $this->utcIso($batch->ready_at),
            ],
            'fragments' => $fragments->map(fn ($fragment) => [
                'id' => $fragment->id,
                'position' => $fragment->position,
                'kind' => $fragment->kind,
                'start' => $fragment->start,
                'end' => $fragment->end,
                'reason' => $fragment->reason,
                'fan_prompt' => $fragment->fan_prompt,
            ])->all(),
            'variants' => $fragments->flatMap(fn ($fragment) => $fragment->variants
                ->sortBy(fn ($variant) => array_search($variant->format, ['pov', 'mesaj', 'tranzitie'], true))
                ->values()
                ->map(
                    fn ($variant) => [
                        'id' => $variant->id,
                        'fragment_id' => $variant->fragment_id,
                        'format' => $variant->format,
                        'status' => $variant->status,
                        'approved_version_id' => $variant->approved_version_id,
                        'corrections_count' => max(0, $variant->versions->count() - 1),
                        'correction_seconds' => $this->correctionSeconds($variant),
                        'kit' => $this->kitData($variant),
                        'versions' => $variant->versions->map(fn (Version $version) => $this->versionData($version))->all(),
                    ],
                ))->values()->all(),
        ]);
    }

    public function generate(Request $request, int $id, ReserveApiRequest $reservation, Viewer $viewer, ExpireStaleWork $expiry): JsonResponse
    {
        $song = Song::visibleTo($viewer)->find($id);
        if (! $song) {
            return response()->json(['message' => 'Piesa nu există.'], 404);
        }

        $requestId = $request->input('request_id');
        if (! is_string($requestId) || ! Str::isUuid($requestId)) {
            return response()->json(['message' => 'Identificatorul cererii trebuie să fie un UUID.'], 422);
        }

        $body = $request->json()->all();
        $route = 'POST /api/songs/'.$song->id.'/generate';
        $reserved = $reservation->reserve($requestId, $route, $body);

        if ($reserved['conflict']) {
            return response()->json(['message' => 'Identificatorul cererii a fost folosit cu alte date.'], 409);
        }

        /** @var ApiRequest $apiRequest */
        $apiRequest = $reserved['request'];
        if (! $reserved['created']) {
            if ($apiRequest->status === 'in_lucru' && $apiRequest->updated_at?->lt(ExpireStaleWork::cutoff())) {
                $expiry->run(Song::query()->whereKey($song->id));
                $apiRequest->refresh();
            }

            $response = $apiRequest->response ?? [
                'status' => 'in_lucru',
                'request_id' => $requestId,
                'batch_id' => null,
            ];

            return response()->json($response, isset($response['message']) ? 500 : 200);
        }

        $apiRequest->forceFill([
            'response' => [
                'status' => 'in_lucru',
                'request_id' => $requestId,
                'batch_id' => null,
            ],
        ])->save();

        Song::query()->whereKey($song->id)->update(['status' => 'analiza', 'error' => null]);
        (new GenerateBatch($song->id, $apiRequest->id, $requestId))->enqueue();

        $response = $apiRequest->fresh()->response ?? [
            'status' => 'in_lucru',
            'request_id' => $requestId,
            'batch_id' => null,
        ];

        return response()->json($response, isset($response['message']) ? 500 : 200);
    }

    /**
     * @return array{id: int, title: string, artist: string, status: string}
     */
    private function songData(Song $song): array
    {
        return [
            'id' => $song->id,
            'title' => $song->title,
            'artist' => $song->artist,
            'status' => $song->status,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function versionData(Version $version): array
    {
        $base = [
            'id' => $version->id,
            'number' => $version->number,
            'parent_id' => $version->parent_id,
            'author' => $version->author,
            'render_status' => $version->render_status,
            'render_ms' => $version->render_ms,
            'video_url' => $this->mediaUrl($version, 'mp4'),
            'poster_url' => $this->mediaUrl($version, 'jpg'),
            'message' => $version->render_status === 'eroare' ? (trim($version->error ?? '') ?: Version::RENDER_ERROR) : null,
            'checks' => null,
            'changes' => $version->number === 1 ? null : $version->changes,
            'plan' => $version->plan,
            'suggestions' => $this->suggestions($version->plan),
        ];

        return $base;
    }

    private function kitData(Variant $variant): ?array
    {
        $version = $variant->versions->firstWhere('id', $variant->approved_version_id);
        if (! $version?->kit_token) {
            return null;
        }

        return [
            'token' => $version->kit_token,
            // Fans scan this from a phone: on the laptop the request host is not reachable.
            'url' => rtrim((string) (config('seed.public_url') ?: url('/')), '/').'/k/'.$version->kit_token.'?e=qr',
        ];
    }

    private function correctionSeconds(Variant $variant): ?int
    {
        $firstCorrection = $variant->versions
            ->where('number', '>', 1)
            ->sortBy('number')
            ->first();
        $approved = $variant->versions->firstWhere('id', $variant->approved_version_id);

        if (! $firstCorrection?->created_at || ! $approved?->approved_at) {
            return null;
        }

        return max(0, (int) $firstCorrection->created_at->diffInSeconds($approved->approved_at, false));
    }

    /**
     * @param  array<string, mixed>  $plan
     * @return array<int, string>
     */
    private function suggestions(array $plan): array
    {
        $shots = $plan['shots'] ?? [];
        $firstLabel = $shots[0]['label'] ?? 'primul cadru';
        $otherLabel = $shots[array_key_last($shots)]['label'] ?? 'altă imagine';

        return [
            "Înlocuiește {$firstLabel} cu {$otherLabel}",
            ($plan['format'] ?? null) === 'mesaj' ? 'Scurtează mesajul' : 'Mută versurile sus',
            'Inversează cadrele 1 și 2',
        ];
    }

    private function mediaUrl(Version $version, string $extension): ?string
    {
        $path = $extension === 'mp4' ? $version->output_path : $version->poster_path;
        if (! $path || ! Storage::disk('local')->exists($path)) {
            return null;
        }

        return url('/media/versions/'.$version->id.'.'.$extension);
    }

    private function utcIso(?DateTimeInterface $date): ?string
    {
        return $date ? Carbon::parse($date)->utc()->format('Y-m-d\TH:i:s\Z') : null;
    }
}
