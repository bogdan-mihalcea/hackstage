<?php

namespace Tests\Feature;

use Tests\TestCase;

class PingTest extends TestCase
{
    public function test_ping_answers_with_json_and_sets_no_cookies()
    {
        $response = $this->getJson('/api/ping');

        $response->assertOk()
            ->assertJson(['ok' => true, 'name' => config('app.name')])
            ->assertJsonStructure(['ok', 'name', 'time']);

        $this->assertEmpty($response->headers->getCookies());
    }
}
