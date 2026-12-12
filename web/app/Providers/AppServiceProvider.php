<?php

namespace App\Providers;

use App\Access\Viewer;
use App\Models\Song;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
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

        Route::bind('song', fn (string $id) => Song::visibleTo(app(Viewer::class))->find($id)
            ?? abort(404, 'Piesa nu există.'));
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
