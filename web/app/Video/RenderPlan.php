<?php

namespace App\Video;

/**
 * The video engine: one edit plan in, one vertical MP4 and its poster out.
 *
 * The plan is the JSON described in plan/03 ("Planul de montaj"); the output
 * follows plan/05 ("Ieșirea").
 */
class RenderPlan
{
    /**
     * @param  array<string, mixed>  $plan  the edit plan
     * @param  string  $audioPath  absolute path of the full song audio
     * @param  array<int|string, string>  $footage  footage id => absolute path of an image or a video
     * @param  string  $outputBase  absolute path without extension; writes "$outputBase.mp4" and "$outputBase.jpg"
     * @return array{video_path: string, poster_path: string, render_ms: int}
     *
     * @throws RenderFailed
     */
    public function run(array $plan, string $audioPath, array $footage, string $outputBase): array
    {
        throw new RenderFailed('Motorul video nu este încă disponibil.');
    }
}
