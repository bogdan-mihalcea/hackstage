<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PagesTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_landing_page_renders()
    {
        $this->get(route('home'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Welcome'));
    }

    public function test_the_empty_studio_renders()
    {
        $this->get(route('studio'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Studio')->has('songs', 0));
    }
}
