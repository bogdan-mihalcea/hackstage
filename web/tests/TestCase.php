<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\File;

abstract class TestCase extends BaseTestCase
{
    private ?string $testStoragePath = null;

    protected function setUp(): void
    {
        parent::setUp();

        // Kits, fan clips and the demo song loader write under storage_path('app/…'),
        // keyed by ids that restart at 1 in the test database. Point storage at a
        // scratch folder so a test run never overwrites or deletes real clips.
        $this->testStoragePath = sys_get_temp_dir().'/seed-tests-'.getmypid().'-'.bin2hex(random_bytes(4));
        File::ensureDirectoryExists($this->testStoragePath.'/app/private');
        File::ensureDirectoryExists($this->testStoragePath.'/framework/cache');
        $this->app->useStoragePath($this->testStoragePath);
    }

    protected function tearDown(): void
    {
        parent::tearDown();

        if ($this->testStoragePath !== null) {
            File::deleteDirectory($this->testStoragePath);
        }
    }
}
