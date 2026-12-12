<?php

namespace App\Console\Commands;

use App\Video\RenderFailed;
use App\Video\RenderPlan;
use Illuminate\Console\Command;
use Illuminate\Support\Str;
use JsonException;

class RenderPlanCommand extends Command
{
    protected $signature = 'seed:render-plan {plan : Calea către fișierul JSON al planului} {--audio= : Calea către piesa audio} {--footage=* : Mapare footage_id=cale} {--out= : Calea de export fără extensie}';

    protected $description = 'Randează un plan de montaj Seed în MP4 și poster JPG';

    public function handle(RenderPlan $renderer): int
    {
        $planPath = (string) $this->argument('plan');
        $audioPath = (string) $this->option('audio');

        if (! is_file($planPath) || ! is_readable($planPath)) {
            $this->error('Fișierul planului nu este disponibil.');

            return self::FAILURE;
        }

        if ($audioPath === '' || ! is_file($audioPath) || ! is_readable($audioPath)) {
            $this->error('Fișierul audio nu este disponibil.');

            return self::FAILURE;
        }

        try {
            $plan = json_decode((string) file_get_contents($planPath), true, flags: JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            $this->error('Fișierul planului nu conține JSON valid.');

            return self::FAILURE;
        }

        if (! is_array($plan)) {
            $this->error('Fișierul planului nu conține un plan valid.');

            return self::FAILURE;
        }

        $footage = [];

        foreach ($this->option('footage') as $mapping) {
            $separator = strpos($mapping, '=');

            if ($separator === false || $separator === 0 || $separator === strlen($mapping) - 1) {
                $this->error('Folosește maparea footage_id=cale pentru fiecare cadru.');

                return self::FAILURE;
            }

            $footage[substr($mapping, 0, $separator)] = substr($mapping, $separator + 1);
        }

        $outputBase = (string) ($this->option('out') ?: storage_path('app/renders/plan-'.Str::uuid()));

        try {
            $result = $renderer->run($plan, $audioPath, $footage, $outputBase);
        } catch (RenderFailed $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $this->info('Video: '.$result['video_path']);
        $this->info('Poster: '.$result['poster_path']);
        $this->info('Randare: '.$result['render_ms'].' ms');

        return self::SUCCESS;
    }
}
