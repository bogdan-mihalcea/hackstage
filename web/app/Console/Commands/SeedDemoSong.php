<?php

namespace App\Console\Commands;

use App\Songs\LoadDemoSong;
use Illuminate\Console\Command;

class SeedDemoSong extends Command
{
    protected $signature = 'seed:demo-song {--fresh : delete the selected demo song first} {--stage : load the stage copy}';

    protected $description = 'Create the demo song and send it into batch generation';

    public function handle(LoadDemoSong $loader): int
    {
        $song = $loader->load((bool) $this->option('fresh'), (bool) $this->option('stage'));

        $this->info("Piesa demo #{$song->id} este pregătită pentru generarea lotului.");

        return self::SUCCESS;
    }
}
