<?php

namespace App\Access;

use Illuminate\Http\Request;

class Viewer
{
    public function __construct(private Request $request) {}

    public function isTeam(): bool
    {
        $names = array_filter(
            array_map(trim(...), explode(',', (string) config('seed.team_users'))),
            fn (string $name) => $name !== '',
        );
        if ($names === []) {
            return true;
        }

        $user = $this->request->getUser();

        return $user !== null && in_array(mb_strtolower($user), array_map(mb_strtolower(...), $names), true);
    }
}
