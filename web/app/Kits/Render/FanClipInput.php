<?php

namespace App\Kits\Render;

final readonly class FanClipInput
{
    /**
     * @param  array<int, array{id?: string|int, start: int|float, end: int|float, text: string, words?: array}>  $lyrics
     */
    public function __construct(
        public string $footagePath,
        public string $fragmentAudioPath,
        public array $lyrics,
        public int|float $maxSeconds,
        public string $aiLabel,
        public string $outputDirectory,
        public int $audioOffsetMs = 0,
    ) {}
}
