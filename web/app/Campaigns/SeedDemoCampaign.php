<?php

namespace App\Campaigns;

use App\Kits\Kit;
use App\Kits\SeedDemoKit;
use Closure;
use Illuminate\Support\Carbon;

class SeedDemoCampaign
{
    /**
     * @param  Closure(string): void  $info
     * @param  Closure(string): void  $line
     * @param  Closure(string): void  $error
     */
    public function handle(Closure $info, Closure $line, Closure $error): int
    {
        $kit = Kit::query()->where('token', 'demoKit001')->first();
        if ($kit === null) {
            $result = app(SeedDemoKit::class)->handle($info, $line, $error);
            if ($result !== 0) {
                return $result;
            }
            $kit = Kit::query()->where('token', 'demoKit001')->first();
        }

        if ($kit === null) {
            $error('Kitul demo nu este disponibil.');

            return 1;
        }

        $campaign = Campaign::query()->where('kit_id', $kit->id)->first();
        if ($campaign === null) {
            $campaign = Campaign::query()->create([
                'kit_id' => $kit->id,
                'partner_name' => 'Festival demo',
                'title' => 'Fă-ți clipul pe «'.$kit->title.'» și câștigă',
                'reward' => '2 abonamente de 3 zile',
                'rules' => null,
                'hashtag' => '#seedfest',
                'ends_at' => Carbon::now()->addDays(3),
                'winners_count' => 2,
                'status' => 'activa',
            ]);
        } elseif ($campaign->status !== 'activa'
            || ($campaign->ends_at !== null && $campaign->ends_at->isPast())) {
            $campaign->forceFill([
                'partner_name' => 'Festival demo',
                'title' => 'Fă-ți clipul pe «'.$kit->title.'» și câștigă',
                'reward' => '2 abonamente de 3 zile',
                'hashtag' => '#seedfest',
                'ends_at' => Carbon::now()->addDays(3),
                'winners_count' => 2,
                'status' => 'activa',
            ])->save();
        }

        $info('Campanie demo: /campaigns/'.$campaign->id);
        $line(route('campaigns.show', $campaign));

        return 0;
    }
}
