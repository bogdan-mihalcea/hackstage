<?php

namespace App\Console\Commands;

use App\Songs\LoadDemoSong;
use Illuminate\Console\Command;

class SeedDemoSong extends Command
{
    protected $signature = 'seed:demo-song {--fresh : delete the existing demo song first}';

    protected $description = 'Create the demo song and send it into batch generation';

    public function handle(LoadDemoSong $loader): int
    {
        $song = $loader->load((bool) $this->option('fresh'));

        $this->info("Piesa demo #{$song->id} este pregătită pentru generarea lotului.");

        return self::SUCCESS;
    }
}
