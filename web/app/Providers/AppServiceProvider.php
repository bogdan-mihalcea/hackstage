<?php

namespace App\Providers;

use App\Access\Viewer;
use App\Models\Song;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Vite;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        $this->extendBinaryPath();
        $this->serveBuiltAssetsThroughTunnel();

        Route::bind('song', fn (string $id) => Song::visibleTo(app(Viewer::class))->find($id)
            ?? abort(404, 'Piesa nu există.'));
    }

    /**
     * A page opened through the public tunnel cannot reach this machine's Vite
     * dev server, so it gets the built assets even while `npm run dev` runs.
     * Run `npm run build` after a frontend change for phones to see it.
     */
    protected function serveBuiltAssetsThroughTunnel(): void
    {
        if ($this->app->runningInConsole()) {
            return;
        }

        $headers = $this->app->make('request')->headers;

        if ($headers->has('X-Forwarded-Host') || $headers->has('X-Forwarded-For')) {
            Vite::useHotFile(storage_path('framework/vite.hot.off'));
        }
    }

    /**
     * Let web requests find FFmpeg: the web server's PATH is shorter than the
     * shell's (Herd's PHP-FPM does not see Homebrew), so tools located through
     * PATH worked in artisan and failed in requests.
     */
    protected function extendBinaryPath(): void
    {
        $current = array_filter(explode(PATH_SEPARATOR, (string) getenv('PATH')));
        $extra = array_filter(explode(PATH_SEPARATOR, (string) config('seed.extra_path')));
        $missing = array_filter(array_diff($extra, $current), is_dir(...));

        if ($missing !== []) {
            putenv('PATH='.implode(PATH_SEPARATOR, [...$current, ...$missing]));
        }
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
