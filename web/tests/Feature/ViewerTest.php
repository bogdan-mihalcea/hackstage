<?php

use App\Access\Viewer;
use Illuminate\Http\Request;

function viewerFor(array $server = [], array $headers = []): Viewer
{
    $request = Request::create('/studio', 'GET', server: $server + ['REMOTE_ADDR' => '127.0.0.1']);
    $request->headers->add($headers);

    return new Viewer($request);
}

beforeEach(fn () => config(['seed.team_users' => 'echipa', 'seed.local_is_team' => true]));

it('treats a request typed on the server as the team', function () {
    expect(viewerFor()->isTeam())->toBeTrue();
});

it('does not trust requests that came through the tunnel or a proxy', function (array $headers) {
    expect(viewerFor(headers: $headers)->isTeam())->toBeFalse();
})->with([
    'tunnel' => [['X-Forwarded-For' => '203.0.113.9']],
    'forwarded host' => [['X-Forwarded-Host' => 'example.test']],
    'forwarded' => [['Forwarded' => 'for=203.0.113.9']],
]);

it('does not trust another machine, an evaluator account or a server without the switch', function () {
    expect(viewerFor(['REMOTE_ADDR' => '192.168.1.20'])->isTeam())->toBeFalse()
        ->and(viewerFor(['PHP_AUTH_USER' => 'demo', 'PHP_AUTH_PW' => 'x'])->isTeam())->toBeFalse()
        ->and(viewerFor(['PHP_AUTH_USER' => 'Echipa', 'PHP_AUTH_PW' => 'x'])->isTeam())->toBeTrue();

    config(['seed.local_is_team' => false]);
    expect(viewerFor()->isTeam())->toBeFalse();
});
