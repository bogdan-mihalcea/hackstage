<?php

use Illuminate\Support\Facades\Storage;

it('serves a version file with HTTP byte ranges', function () {
    Storage::fake('local');
    Storage::disk('local')->put('media/versions/77.mp4', '0123456789');

    $this->get('/media/versions/77.mp4', ['Range' => 'bytes=2-5'])
        ->assertStatus(206)
        ->assertHeader('Content-Range', 'bytes 2-5/10');
});

it('does not expose paths outside the version media directory', function () {
    $this->getJson('/media/versions/not-a-file')
        ->assertNotFound()
        ->assertExactJson(['message' => 'Fișierul nu există.']);
});
