<?php

namespace Tests\Feature;

use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PagesTest extends TestCase
{
    public function test_the_landing_page_renders()
    {
        $this->get(route('home'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Welcome'));
    }

    public function test_the_studio_placeholder_renders()
    {
        $this->get(route('studio'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Studio'));
    }
}
