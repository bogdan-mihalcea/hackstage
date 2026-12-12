<?php

namespace App\Kits;

use Symfony\Component\HttpFoundation\BinaryFileResponse;

class KitLiveController
{
    public function video(FanClip $fanClip): BinaryFileResponse
    {
        return $this->wallMedia($fanClip, $fanClip->output_path, 'video/mp4');
    }

    public function poster(FanClip $fanClip): BinaryFileResponse
    {
        return $this->wallMedia($fanClip, $fanClip->poster_path, 'image/jpeg');
    }

    private function wallMedia(FanClip $clip, ?string $relativePath, string $contentType): BinaryFileResponse
    {
        abort_unless($clip->status === 'gata' && $clip->display_consent_at !== null, 404);
        abort_if($relativePath === null || $relativePath === $clip->upload_path, 404);

        $path = storage_path('app/'.$relativePath);
        abort_unless(is_file($path), 404);

        return response()->file($path, [
            'Content-Type' => $contentType,
            'Cache-Control' => 'no-store',
        ])->setPrivate();
    }
}
