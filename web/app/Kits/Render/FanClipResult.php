<?php

namespace App\Kits\Render;

final readonly class FanClipResult
{
    public function __construct(
        public string $outputPath,
        public string $posterPath,
        public int $renderMs,
        public float $duration,
        public ?string $warning,
    ) {}
}
