<?php

namespace App\Studio;

use App\Access\Viewer;
use App\Models\Artist;
use Illuminate\Support\Arr;

final class LabelDashboard
{
    public function __construct(private StudioOverview $overview, private ArtistRoster $roster) {}

    public function props(Viewer $viewer): array
    {
        $data = null;
        $roster = function () use ($viewer, &$data): array {
            return $data ??= $this->roster->forDashboard($viewer);
        };

        return [
            'label' => fn () => ['name' => config('seed.label_name')],
            'overview' => fn () => $this->overview->for($viewer),
            'artists' => fn () => collect($roster()['artists'])->sortBy([
                ['fan_clips', 'desc'],
                ['kit_opens', 'desc'],
                fn (array $first, array $second) => Artist::nameKey($first['name']) <=> Artist::nameKey($second['name']),
            ])->values()->all(),
            'songs' => fn () => array_map(fn (array $song) => Arr::except($song, 'has_approval'), $roster()['songs']),
            'campaigns' => fn () => $roster()['campaigns'],
            'attention' => fn () => $this->attention($roster()),
        ];
    }

    private function attention(array $roster): array
    {
        $items = [];

        foreach ($roster['songs'] as $song) {
            $batch = $song['batch'];
            $label = match ($song['status']) {
                'versuri' => 'Verifică versurile',
                'eroare' => 'Piesă în eroare',
                'gata' => $batch && $batch['total'] > 0 && $batch['rendered'] === $batch['total'] && ! $song['has_approval']
                    ? 'Lot gata, nicio versiune aprobată'
                    : null,
                default => null,
            };

            if ($label !== null) {
                $items[] = [
                    'key' => "song-{$song['id']}",
                    'title' => $song['title'],
                    'label' => $label,
                    'href' => route('songs.show', $song['id'], absolute: false),
                ];
            }
        }

        foreach ($roster['kits_without_campaign'] as $kit) {
            $items[] = [
                'key' => "kit-{$kit->id}",
                'title' => $kit->title,
                'label' => 'Kit fără campanie',
                'href' => route('campaigns.index', absolute: false),
            ];
        }

        foreach ($roster['campaigns'] as $campaign) {
            if ($campaign['status'] === 'activa' && ! $campaign['is_active']) {
                $items[] = [
                    'key' => "campaign-{$campaign['id']}",
                    'title' => $campaign['title'],
                    'label' => 'Termen depășit, alege câștigătorii',
                    'href' => route('campaigns.show', $campaign['id'], absolute: false),
                ];
            }
        }

        return $items;
    }
}
