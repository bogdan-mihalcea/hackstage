<?php

namespace App\Kits;

final class KitActivity
{
    /** @return array{opens: int, uploads: int, ready: int, saved: int, qr_opens: int, browser_opens: int, shares: int} */
    public static function counts(Kit $kit): array
    {
        return [
            'opens' => $kit->opens()->count(),
            'uploads' => $kit->fanClips()->count(),
            'ready' => $kit->fanClips()->where('status', 'gata')->count(),
            'saved' => $kit->fanClips()->where('saved_count', '>', 0)->count(),
            'qr_opens' => $kit->opens()->where('entry', 'qr')->count(),
            'browser_opens' => $kit->opens()->where('source', 'browser')->count(),
            'shares' => $kit->share_count,
        ];
    }
}
