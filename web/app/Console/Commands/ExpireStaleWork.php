<?php

namespace App\Console\Commands;

use App\Songs\ExpireStaleWork as ExpireArtistWork;
use Illuminate\Console\Command;

class ExpireStaleWork extends Command
{
    protected $signature = 'seed:expire-stale';

    protected $description = 'Mark stale artist preparation and renders as failed';

    public function handle(ExpireArtistWork $expiry): int
    {
        $expiry->run();

        return self::SUCCESS;
    }
}
