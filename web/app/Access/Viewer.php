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
        if ($user === null) {
            return config('seed.local_is_team') && $this->cameStraightFromThisMachine();
        }

        return in_array(mb_strtolower($user), array_map(mb_strtolower(...), $names), true);
    }

    /**
     * The tunnel and every proxy add forwarding headers, and the tunnel asks
     * for a password. A request with none of them, from the loopback address,
     * was typed on the server itself.
     */
    private function cameStraightFromThisMachine(): bool
    {
        foreach (['X-Forwarded-For', 'X-Forwarded-Host', 'X-Forwarded-Proto', 'Forwarded', 'X-Real-IP'] as $header) {
            if ($this->request->headers->has($header)) {
                return false;
            }
        }

        return in_array($this->request->server('REMOTE_ADDR'), ['127.0.0.1', '::1'], true);
    }
}
