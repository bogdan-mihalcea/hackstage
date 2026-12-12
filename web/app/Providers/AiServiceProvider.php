<?php

namespace App\Providers;

use App\Ai\ChoosesFragments;
use App\Ai\Codex\CodexChoosesFragments;
use App\Ai\Codex\CodexInterpretsCorrection;
use App\Ai\InterpretsCorrection;
use Illuminate\Support\ServiceProvider;

class AiServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        if (config('seed.ai.driver') === 'codex') {
            $this->app->bind(ChoosesFragments::class, CodexChoosesFragments::class);
            $this->app->bind(InterpretsCorrection::class, CodexInterpretsCorrection::class);
        }
    }
}
