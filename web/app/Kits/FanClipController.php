<?php

namespace App\Kits;

use App\Campaigns\CampaignEntry;
use App\Campaigns\TikTokAccount;
use App\Kits\Render\FanClipRenderException;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Facades\Validator;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\Process\ExecutableFinder;
use Symfony\Component\Process\Process;
use Throwable;

class FanClipController
{
    private const MAX_UPLOAD_BYTES = 150 * 1024 * 1024;

    private const OWNER_NOT_FOUND = 'Clipul nu există sau nu e al tău.';

    public function store(Request $request, string $token): JsonResponse
    {
        $kit = Kit::query()->where('token', $token)->first();
        if ($kit === null) {
            return response()->json(['message' => 'Kitul nu există sau nu mai e valabil.'], 404);
        }

        $fanKey = $request->header('X-Fan-Key');
        $kitOpen = is_string($fanKey) && trim($fanKey) !== ''
            ? KitOpen::query()
                ->where('kit_id', $kit->id)
                ->where('key_hash', hash('sha256', $fanKey))
                ->first()
            : null;

        if ($kitOpen === null) {
            return response()->json(['message' => 'Deschide kitul înainte să trimiți filmarea.'], 409);
        }

        $contentLength = (int) $request->server('CONTENT_LENGTH', 0);
        if ($contentLength > self::MAX_UPLOAD_BYTES + 1024 * 1024) {
            return response()->json(['message' => 'Filmarea depășește limita de 150 MB.'], 413);
        }

        $validator = Validator::make($request->all(), [
            'video' => ['required', 'file', 'mimes:mp4,mov', 'max:153600'],
            'duration_ms' => ['required', 'integer', 'min:0'],
            'audio_offset_ms' => ['required', 'integer'],
            'source' => ['required', 'in:camera,fisier'],
            'request_id' => ['required', 'uuid'],
        ], [
            'video.required' => 'Alege o filmare video.',
            'video.file' => 'Fișierul trimis nu este o filmare validă.',
            'video.mimes' => 'Încarcă o filmare MP4 sau MOV.',
            'video.max' => 'Filmarea depășește limita de 150 MB.',
            'duration_ms.required' => 'Lipsește durata filmării.',
            'duration_ms.integer' => 'Durata filmării nu este validă.',
            'audio_offset_ms.required' => 'Lipsește decalajul audio.',
            'audio_offset_ms.integer' => 'Decalajul audio nu este valid.',
            'source.required' => 'Lipsește sursa filmării.',
            'source.in' => 'Sursa filmării nu este validă.',
            'request_id.required' => 'Lipsește identificatorul cererii.',
            'request_id.uuid' => 'Identificatorul cererii nu este valid.',
        ]);

        if ($validator->fails()) {
            $firstError = $validator->errors()->first();
            $status = str_contains($firstError, 'depășește limita') ? 413 : 422;

            return response()->json(['message' => $firstError], $status);
        }

        $upload = $request->file('video');
        if ($upload === null || ! $upload->isValid()) {
            return response()->json(['message' => 'Filmarea nu a putut fi încărcată. Încearcă din nou.'], 422);
        }

        $fileSha256 = hash_file('sha256', $upload->getRealPath());
        if (! is_string($fileSha256)) {
            return response()->json(['message' => 'Nu am putut citi fișierul filmării.'], 422);
        }

        $requestId = (string) $request->input('request_id');
        $bodyHash = hash('sha256', json_encode([
            'request_id' => $requestId,
            'duration_ms' => (string) $request->input('duration_ms'),
            'audio_offset_ms' => (string) $request->input('audio_offset_ms'),
            'source' => (string) $request->input('source'),
            'file_sha256' => $fileSha256,
        ], JSON_THROW_ON_ERROR));

        $existing = FanClip::query()->where('request_id', $requestId)->first();
        if ($existing !== null) {
            return $this->repeatedUploadResponse($existing, $kitOpen, $bodyHash);
        }

        try {
            $probe = $this->probeUpload($upload->getRealPath());
        } catch (FanClipRenderException $exception) {
            return response()->json(['message' => $exception->getMessage()], 422);
        }

        if (! $probe['has_video']) {
            return response()->json(['message' => 'Fișierul nu conține o filmare video.'], 422);
        }

        if ($probe['duration'] < 3.0) {
            return response()->json(['message' => 'Filmarea are sub 3 secunde. Filmează puțin mai mult.'], 422);
        }

        $extension = strtolower($upload->getClientOriginalExtension());
        if (! in_array($extension, ['mov', 'mp4'], true)) {
            $extension = $upload->getMimeType() === 'video/quicktime' ? 'mov' : 'mp4';
        }

        try {
            $fanClip = DB::transaction(fn (): FanClip => FanClip::query()->create([
                'kit_id' => $kit->id,
                'version_id' => $kit->version_id,
                'kit_open_id' => $kitOpen->id,
                'request_id' => $requestId,
                'body_hash' => $bodyHash,
                'upload_path' => '',
                'source' => (string) $request->input('source'),
                'client_duration_ms' => (int) $request->input('duration_ms'),
                'audio_offset_ms' => (int) $request->input('audio_offset_ms'),
                'status' => 'in_coada',
            ]));
        } catch (QueryException) {
            $existing = FanClip::query()->where('request_id', $requestId)->first();
            if ($existing !== null) {
                return $this->repeatedUploadResponse($existing, $kitOpen, $bodyHash);
            }

            return response()->json(['message' => 'Nu am putut înregistra filmarea. Încearcă din nou.'], 500);
        }

        $relativeUploadPath = 'fan-clips/'.$fanClip->id.'/upload.'.$extension;
        $uploadDirectory = storage_path('app/fan-clips/'.$fanClip->id);
        try {
            if (! is_dir($uploadDirectory) && ! mkdir($uploadDirectory, 0775, true) && ! is_dir($uploadDirectory)) {
                throw new \RuntimeException('Dosarul filmării nu a putut fi creat.');
            }
            $upload->move($uploadDirectory, 'upload.'.$extension);
        } catch (Throwable) {
            $fanClip->delete();

            return response()->json(['message' => 'Nu am putut păstra filmarea pe server. Încearcă din nou.'], 500);
        }

        $fanClip->forceFill(['upload_path' => $relativeUploadPath])->save();

        RenderFanClip::dispatch($fanClip->id)->onQueue('priority');

        return response()->json([
            'status' => 'in_lucru',
            'request_id' => $requestId,
            'fan_clip_id' => (int) $fanClip->id,
        ]);
    }

    public function show(Request $request, string $fanClip): JsonResponse
    {
        $clip = $this->ownedClip($request, $fanClip);
        if ($clip === null) {
            return response()->json(['message' => self::OWNER_NOT_FOUND], 404);
        }

        return response()->json($this->statusPayload($clip));
    }

    public function video(Request $request, string $fanClip): BinaryFileResponse|JsonResponse
    {
        $clip = $this->ownedClip($request, $fanClip);
        if ($clip === null) {
            return response()->json(['message' => self::OWNER_NOT_FOUND], 404);
        }

        return $this->mediaResponse($clip->output_path, 'video/mp4');
    }

    public function poster(Request $request, string $fanClip): BinaryFileResponse|JsonResponse
    {
        $clip = $this->ownedClip($request, $fanClip);
        if ($clip === null) {
            return response()->json(['message' => self::OWNER_NOT_FOUND], 404);
        }

        return $this->mediaResponse($clip->poster_path, 'image/jpeg');
    }

    public function consent(Request $request, string $fanClip): JsonResponse
    {
        $clip = $this->ownedClip($request, $fanClip);
        if ($clip === null) {
            return response()->json(['message' => self::OWNER_NOT_FOUND], 404);
        }

        $validator = Validator::make($request->all(), ['consent' => ['required', 'boolean']], [
            'consent.required' => 'Alege dacă ești de acord cu afișarea clipului.',
            'consent.boolean' => 'Valoarea acordului nu este validă.',
        ]);
        if ($validator->fails()) {
            return response()->json(['message' => $validator->errors()->first()], 422);
        }

        $consent = filter_var($request->input('consent'), FILTER_VALIDATE_BOOLEAN);
        $clip->forceFill(['display_consent_at' => $consent ? now() : null])->save();

        return response()->json([
            'id' => (int) $clip->id,
            'display_consent' => $clip->display_consent_at !== null,
        ]);
    }

    public function saved(Request $request, string $fanClip): JsonResponse
    {
        $clip = $this->ownedClip($request, $fanClip);
        if ($clip === null) {
            return response()->json(['message' => self::OWNER_NOT_FOUND], 404);
        }

        $clip->increment('saved_count');

        return response()->json([
            'id' => (int) $clip->id,
            'saved_count' => (int) $clip->fresh()->saved_count,
        ]);
    }

    public function share(Request $request, string $token): JsonResponse
    {
        $kit = Kit::query()->where('token', $token)->first();
        if ($kit === null) {
            return response()->json(['message' => 'Kitul nu există sau nu mai e valabil.'], 404);
        }

        if ($request->exists('fan_clip_id')) {
            $clip = $this->ownedClip($request, (string) $request->input('fan_clip_id'), (int) $kit->id);
            if ($clip === null) {
                return response()->json(['message' => self::OWNER_NOT_FOUND], 404);
            }
        }

        $kit->increment('share_count');

        return response()->json(['ok' => true]);
    }

    /** @return array<string, mixed> */
    private function statusPayload(FanClip $clip): array
    {
        $videoUrl = $this->signedMediaUrl($clip, 'fan-clips.video', 'output_path');
        $posterUrl = $this->signedMediaUrl($clip, 'fan-clips.poster', 'poster_path');

        return [
            'id' => (int) $clip->id,
            'status' => $clip->status,
            'message' => $clip->status === 'eroare' ? $clip->error : null,
            'warning' => $clip->warning,
            'video_url' => $videoUrl,
            'poster_url' => $posterUrl,
            'render_ms' => $clip->render_ms,
            'display_consent' => $clip->display_consent_at !== null,
            'tiktok' => $this->tiktokPayload($clip),
            'entry' => CampaignEntry::query()->where('fan_clip_id', $clip->id)->first()?->forApi(),
        ];
    }

    /** @return array{display_name: string}|null */
    private function tiktokPayload(FanClip $clip): ?array
    {
        $account = TikTokAccount::query()->where('key_hash', $clip->kitOpen->key_hash)->first();

        return $account === null ? null : ['display_name' => $account->display_name];
    }

    private function ownedClip(Request $request, string $id, ?int $kitId = null): ?FanClip
    {
        $fanKey = $request->header('X-Fan-Key');
        if (! is_string($fanKey) || trim($fanKey) === '') {
            return null;
        }

        return FanClip::query()
            ->whereKey($id)
            ->when($kitId !== null, fn ($query) => $query->where('kit_id', $kitId))
            ->whereHas('kitOpen', fn ($query) => $query->where('key_hash', hash('sha256', $fanKey)))
            ->first();
    }

    private function signedMediaUrl(FanClip $clip, string $route, string $pathColumn): ?string
    {
        $relativePath = $clip->{$pathColumn};
        if (! is_string($relativePath) || ! is_file(storage_path('app/'.$relativePath))) {
            return null;
        }

        return URL::temporarySignedRoute($route, now()->addMinutes(30), ['fanClip' => $clip->id]);
    }

    private function mediaResponse(?string $relativePath, string $contentType): BinaryFileResponse|JsonResponse
    {
        if (! is_string($relativePath) || ! is_file(storage_path('app/'.$relativePath))) {
            return response()->json(['message' => 'Fișierul media nu este disponibil.'], 404);
        }

        return response()->file(storage_path('app/'.$relativePath), [
            'Content-Type' => $contentType,
            'Accept-Ranges' => 'bytes',
        ]);
    }

    private function repeatedUploadResponse(FanClip $fanClip, KitOpen $kitOpen, string $bodyHash): JsonResponse
    {
        if ($fanClip->kit_open_id !== $kitOpen->id || ! hash_equals($fanClip->body_hash, $bodyHash)) {
            return response()->json(['message' => 'Identificatorul cererii a fost folosit pentru altă filmare.'], 409);
        }

        return response()->json([
            'status' => 'in_lucru',
            'request_id' => $fanClip->request_id,
            'fan_clip_id' => (int) $fanClip->id,
        ]);
    }

    /** @return array{has_video: bool, duration: float} */
    private function probeUpload(string $path): array
    {
        $ffprobe = getenv('FFPROBE_BINARY') ?: (new ExecutableFinder)->find('ffprobe');
        if (! is_string($ffprobe) || $ffprobe === '') {
            $ffprobe = '/opt/homebrew/bin/ffprobe';
        }

        $process = new Process([$ffprobe, '-v', 'error', '-show_streams', '-show_format', '-of', 'json', $path]);
        $process->setTimeout(12);
        try {
            $process->run();
        } catch (Throwable) {
            throw new FanClipRenderException('Nu am putut citi informațiile filmării.');
        }

        if (! $process->isSuccessful()) {
            throw new FanClipRenderException('Nu am putut citi informațiile filmării.');
        }

        $probe = json_decode($process->getOutput(), true);
        if (! is_array($probe)) {
            throw new FanClipRenderException('Nu am putut citi informațiile filmării.');
        }

        $video = collect($probe['streams'] ?? [])->first(fn (mixed $stream): bool => is_array($stream)
            && ($stream['codec_type'] ?? null) === 'video'
            && (int) ($stream['disposition']['attached_pic'] ?? 0) !== 1
        );

        return [
            'has_video' => is_array($video),
            'duration' => (float) ($probe['format']['duration'] ?? (is_array($video) ? ($video['duration'] ?? 0) : 0)),
        ];
    }
}
