<?php

namespace Tests\Support;

use App\Campaigns\Campaign;
use App\Campaigns\CampaignEntry;
use App\Kits\FanClip;
use App\Kits\Kit;
use App\Kits\KitOpen;
use Illuminate\Support\Str;

final class CampaignFixtures
{
    public static function kit(string $token = 'campaignKit001'): Kit
    {
        return Kit::query()->create([
            'token' => $token,
            'version_id' => 42,
            'title' => 'Drumul de hârtie',
            'artist' => 'Mira de Hârtie',
            'fan_prompt' => 'Filmează un obiect.',
            'fragment_start' => 4,
            'fragment_end' => 12,
            'duration' => 8,
            'audio_path' => 'kits/missing/audio.m4a',
            'lyrics' => [],
            'ai_label' => 'Montaj asistat de AI',
        ]);
    }

    public static function campaign(Kit $kit, array $overrides = []): Campaign
    {
        return Campaign::query()->create(array_merge([
            'kit_id' => $kit->id,
            'partner_name' => 'Festival demo',
            'title' => 'Fă-ți clipul și câștigă',
            'reward' => '2 abonamente de 3 zile',
            'rules' => null,
            'hashtag' => '#seedfest',
            'ends_at' => now()->addDay(),
            'winners_count' => 2,
            'status' => 'activa',
        ], $overrides));
    }

    public static function open(Kit $kit, string $fanKey, string $entry = 'qr'): KitOpen
    {
        return KitOpen::query()->create([
            'kit_id' => $kit->id,
            'version_id' => $kit->version_id,
            'key_hash' => hash('sha256', $fanKey),
            'source' => 'aplicatie',
            'entry' => $entry,
        ]);
    }

    public static function clipForOpen(KitOpen $open, string $status = 'gata', int $savedCount = 0): FanClip
    {
        return FanClip::query()->create([
            'kit_id' => $open->kit_id,
            'version_id' => $open->version_id,
            'kit_open_id' => $open->id,
            'request_id' => (string) Str::uuid(),
            'body_hash' => hash('sha256', (string) Str::uuid()),
            'upload_path' => 'fan-clips/upload.mov',
            'source' => 'camera',
            'client_duration_ms' => 5000,
            'audio_offset_ms' => 0,
            'status' => $status,
            'saved_count' => $savedCount,
        ]);
    }

    public static function clip(Kit $kit, string $fanKey = 'fan-key', string $status = 'gata'): FanClip
    {
        return self::clipForOpen(self::open($kit, $fanKey), $status);
    }

    public static function entry(Campaign $campaign, FanClip $clip, array $overrides = []): CampaignEntry
    {
        return CampaignEntry::query()->create(array_merge([
            'campaign_id' => $campaign->id,
            'fan_clip_id' => $clip->id,
            'post_url' => 'https://www.tiktok.com/@demo/video/7312345678901234567',
            'platform' => 'tiktok',
            'video_id' => '7312345678901234567',
            'code' => CampaignEntry::generateCode(),
            'status' => 'verificata',
            'post_author' => 'demo',
            'post_title' => 'Clip demo #seedfest',
            'post_thumbnail_url' => null,
            'tiktok_account_id' => null,
            'views' => null,
            'likes' => null,
            'comments' => null,
            'shares' => null,
            'metrics_at' => null,
            'note' => null,
        ], $overrides));
    }
}
