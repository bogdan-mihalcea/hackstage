<?php

namespace App\Video;

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * The video engine: one edit plan in, one vertical MP4 and its poster out.
 *
 * The plan is the JSON described in plan/03 ("Planul de montaj"); the output
 * follows plan/05 ("Ieșirea").
 */
class RenderPlan
{
    private const WIDTH = 1080;

    private const HEIGHT = 1920;

    private const FPS = 30;

    private const AI_LABEL_FALLBACK = 'Montaj asistat de AI';

    private const SAFE_LEFT = 59;

    private const SAFE_RIGHT = 896;

    private const SAFE_TOP = 240;

    private const SAFE_BOTTOM = 1498;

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
        $startedAt = hrtime(true);
        $duration = $this->planDuration($plan);

        if (! is_file($audioPath) || ! is_readable($audioPath)) {
            throw new RenderFailed('Fișierul audio nu este disponibil.');
        }

        if (! str_starts_with($outputBase, DIRECTORY_SEPARATOR) || basename($outputBase) === '') {
            throw new RenderFailed('Calea pentru export nu este validă.');
        }

        $outputDirectory = dirname($outputBase);

        if (! is_dir($outputDirectory) && ! @mkdir($outputDirectory, 0775, true) && ! is_dir($outputDirectory)) {
            throw new RenderFailed('Directorul pentru export nu poate fi creat.');
        }

        $workspace = $outputDirectory.'/.'.basename($outputBase).'-'.bin2hex(random_bytes(6));

        if (! @mkdir($workspace, 0700)) {
            throw new RenderFailed('Directorul temporar pentru export nu poate fi creat.');
        }

        $videoPath = $outputBase.'.mp4';
        $posterPath = $outputBase.'.jpg';
        $temporaryVideo = $workspace.'/render.mp4';
        $temporaryPoster = $workspace.'/poster.jpg';
        $temporaryOutputs = [];

        try {
            $label = $this->aiLabel($plan);
            $labelPath = $workspace.'/ai-label.png';
            $this->writeAiLabel($label, $labelPath);
            $temporaryOutputs[] = $labelPath;
            $textOverlays = $this->buildTextOverlays($plan, $duration, $workspace);
            $subtitlePath = $this->writeSubtitleTrack($plan, $duration, $workspace);

            $command = $this->buildFfmpegCommand(
                $plan,
                $audioPath,
                $footage,
                $labelPath,
                $label,
                $textOverlays,
                $subtitlePath,
                $duration,
                $temporaryVideo,
                $temporaryPoster,
            );

            $this->executeFfmpeg($command, (int) config('video.timeout', 120));

            if (! is_file($temporaryVideo) || filesize($temporaryVideo) === 0 || ! is_file($temporaryPoster) || filesize($temporaryPoster) === 0) {
                throw new RenderFailed('Clipul nu a putut fi randat. Încearcă din nou.');
            }

            $this->publishOutputs($temporaryVideo, $temporaryPoster, $videoPath, $posterPath);

            return [
                'video_path' => $videoPath,
                'poster_path' => $posterPath,
                'render_ms' => (int) round((hrtime(true) - $startedAt) / 1_000_000),
            ];
        } catch (RenderFailed $exception) {
            throw $exception;
        } catch (Throwable $exception) {
            Log::warning('Randarea clipului a eșuat.', [
                'error' => $exception->getMessage(),
            ]);

            throw new RenderFailed('Clipul nu a putut fi randat. Încearcă din nou.', previous: $exception);
        } finally {
            foreach ($temporaryOutputs as $temporaryOutput) {
                if (is_file($temporaryOutput)) {
                    @unlink($temporaryOutput);
                }
            }

            File::deleteDirectory($workspace);
        }
    }

    private function planDuration(array $plan): float
    {
        $duration = $plan['duration'] ?? null;

        if (! is_numeric($duration) || (float) $duration <= 0) {
            throw new RenderFailed('Planul de montaj nu este valid.');
        }

        return (float) $duration;
    }

    private function aiLabel(array $plan): string
    {
        $label = $plan['ai_label'] ?? self::AI_LABEL_FALLBACK;

        if (! is_string($label) || trim($label) === '') {
            return self::AI_LABEL_FALLBACK;
        }

        return trim(str_replace(["\r", "\n", "\0"], ' ', $label));
    }

    private function writeAiLabel(string $label, string $path): void
    {
        if (! function_exists('imagettftext') || ! function_exists('imagecreatetruecolor')) {
            throw new RenderFailed('Randarea textului nu este disponibilă pe server.');
        }

        $font = resource_path('fonts/BricolageGrotesque-ExtraBold.ttf');

        if (! is_file($font)) {
            throw new RenderFailed('Fontul pentru randare nu este disponibil.');
        }

        $scale = 2;
        $fontSize = 22 * $scale;
        $paddingX = 12 * $scale;
        $paddingY = 7 * $scale;
        $bounds = imagettfbbox($fontSize, 0, $font, $label);

        if ($bounds === false) {
            throw new RenderFailed('Eticheta AI nu poate fi desenată.');
        }

        $textWidth = max($bounds[2], $bounds[4]) - min($bounds[0], $bounds[6]);
        $textHeight = max($bounds[1], $bounds[3], $bounds[5], $bounds[7]) - min($bounds[1], $bounds[3], $bounds[5], $bounds[7]);
        $width = $textWidth + $paddingX * 2;
        $height = $textHeight + $paddingY * 2;
        $large = imagecreatetruecolor($width, $height);
        imagealphablending($large, false);
        imagesavealpha($large, true);
        $transparent = imagecolorallocatealpha($large, 0, 0, 0, 127);
        imagefill($large, 0, 0, $transparent);
        imagealphablending($large, true);

        $pill = imagecolorallocatealpha($large, 8, 4, 20, 34);
        imagefilledrectangle($large, 0, 0, $width, $height, $pill);
        $white = imagecolorallocatealpha($large, 255, 255, 255, 0);
        $baseline = $paddingY - min($bounds[1], $bounds[3], $bounds[5], $bounds[7]);

        imagettftext($large, $fontSize, 0, $paddingX - min($bounds[0], $bounds[6]), $baseline, $white, $font, $label);

        $small = imagecreatetruecolor((int) ceil($width / $scale), (int) ceil($height / $scale));
        imagealphablending($small, false);
        imagesavealpha($small, true);
        imagecopyresampled($small, $large, 0, 0, 0, 0, imagesx($small), imagesy($small), $width, $height);
        imagealphablending($small, true);
        $saved = imagepng($small, $path);
        imagedestroy($small);
        imagedestroy($large);

        if (! $saved) {
            throw new RenderFailed('Eticheta AI nu poate fi salvată.');
        }
    }

    /**
     * @param  array<string, mixed>  $plan
     * @return list<array{path: string, start: float, end: float, x: int, y: int}>
     */
    private function buildTextOverlays(array $plan, float $duration, string $workspace): array
    {
        $texts = $plan['texts'] ?? [];

        if (! is_array($texts)) {
            return [];
        }

        $format = (string) ($plan['format'] ?? '');
        $hasMessageRole = collect($texts)->contains(fn ($text) => is_array($text) && ($text['role'] ?? null) === 'mesaj');
        $overlays = [];

        foreach (array_values($texts) as $index => $text) {
            if (! is_array($text) || ! is_string($text['text'] ?? null) || trim($text['text']) === '') {
                continue;
            }

            $role = $text['role'] ?? null;

            if (! in_array($role, ['pov', 'vers', 'mesaj'], true)) {
                continue;
            }

            if ($format === 'mesaj' && $role === 'vers') {
                continue;
            }

            if ($format === 'tranzitie' && $role === 'pov') {
                // The shared fixture includes POV copy on transition plans; this format opens on image only.
                continue;
            }

            $style = match (true) {
                $role === 'vers' => 'lyric',
                $role === 'mesaj' => 'message',
                $format === 'mesaj' && ! $hasMessageRole && $role === 'pov' => 'message',
                default => 'card',
            };
            $start = is_numeric($text['start'] ?? null) ? max(0, (float) $text['start']) : 0.0;
            $end = is_numeric($text['end'] ?? null) ? min($duration, (float) $text['end']) : $duration;

            if ($format === 'mesaj' && ! $hasMessageRole && $role === 'pov') {
                // The shared fixture uses the existing POV copy as the message bubble text.
                $start = min($start, min(0.6, $duration / 4));
                $end = $duration;
            }

            if ($end <= $start) {
                continue;
            }

            $path = $workspace.'/text-'.$index.'.png';
            $position = is_string($text['position'] ?? null) ? $text['position'] : 'jos';

            if ($style === 'lyric') {
                array_push($overlays, ...$this->writeLyricOverlays(
                    $text['text'],
                    $text['words'] ?? null,
                    $position,
                    $path,
                    $start,
                    $end,
                    $duration,
                ));

                continue;
            }

            $overlayPosition = $style === 'message'
                ? $this->writeMessageOverlay($text['text'], $position, $path)
                : $this->writeCardOverlay($text['text'], $position, $path);

            $overlays[] = [
                'path' => $path,
                'start' => $start,
                'end' => $end,
                'x' => $overlayPosition['x'],
                'y' => $overlayPosition['y'],
            ];
        }

        return $overlays;
    }

    /**
     * @return list<array{path: string, start: float, end: float, x: int, y: int}>
     */
    private function writeLyricOverlays(
        string $text,
        mixed $wordTimings,
        string $position,
        string $path,
        float $start,
        float $end,
        float $duration,
    ): array
    {
        $font = resource_path('fonts/BricolageGrotesque-ExtraBold.ttf');
        $layout = $this->fitText($text, $font, 66, $this->safeTextWidth(), 3);
        $lineHeight = (int) round($layout['font_size'] * 1.5);
        $textHeight = $lineHeight * count($layout['lines']);
        $fadeHeight = 96;
        $canvasHeight = $textHeight + 2 * $fadeHeight;
        $scale = 2;
        $lines = $this->layoutLyricWords($text, $font, $layout['font_size'], $this->safeTextWidth());
        $textTop = $fadeHeight;
        $centerY = $this->positionCenter($position);
        $y = (int) round($centerY - $textHeight / 2 - $fadeHeight);
        $times = $this->lyricWordTimes($text, $wordTimings, $start, $end);
        $basePath = preg_replace('/\.png$/', '-dim.png', $path) ?: $path;

        $this->writeLyricImage($lines, $font, $layout['font_size'], $lineHeight, $canvasHeight, $textTop, $basePath, true, [], null);

        $overlays = [[
            'path' => $basePath,
            'start' => $start,
            'end' => $end,
            'x' => 0,
            'y' => $y,
        ]];

        foreach ($times as $wordIndex => $wordTime) {
            if ($wordTime < 0 || $wordTime > $duration) {
                continue;
            }

            $overlayStart = max($start, $wordTime - 0.04);
            $nextWordTime = $times[$wordIndex + 1] ?? null;
            $overlayEnd = min($end, $nextWordTime === null ? $end : $nextWordTime - 0.04);

            if ($overlayEnd <= $overlayStart) {
                continue;
            }

            $litWords = [];

            for ($previousIndex = 0; $previousIndex <= $wordIndex; $previousIndex++) {
                $previousTime = $times[$previousIndex];

                if ($previousTime >= 0 && $previousTime <= $duration) {
                    $litWords[] = $previousIndex;
                }
            }

            $spritePath = preg_replace('/\.png$/', '-word-'.$wordIndex.'.png', $path) ?: $path.'-'.$wordIndex;
            $this->writeLyricImage($lines, $font, $layout['font_size'], $lineHeight, $canvasHeight, $textTop, $spritePath, false, $litWords, $wordIndex);
            $overlays[] = [
                'path' => $spritePath,
                'start' => $overlayStart,
                'end' => $overlayEnd,
                'x' => 0,
                'y' => $y,
            ];
        }

        return $overlays;
    }

    /**
     * @return list<float>
     */
    private function lyricWordTimes(string $text, mixed $wordTimings, float $start, float $end): array
    {
        $words = preg_split('/\s+/u', trim($text), flags: PREG_SPLIT_NO_EMPTY) ?: [$text];
        $timingsMatch = is_array($wordTimings) && count($wordTimings) === count($words);
        $times = [];

        if ($timingsMatch) {
            foreach ($wordTimings as $timing) {
                if (! is_array($timing) || ! is_string($timing[0] ?? null) || ! is_numeric($timing[1] ?? null)) {
                    $timingsMatch = false;
                    break;
                }

                $times[] = (float) $timing[1];
            }
        }

        if ($timingsMatch) {
            return $times;
        }

        $weights = array_map(static function (string $word): int {
            preg_match_all('/\p{L}/u', $word, $letters);

            return count($letters[0] ?? []) + 2;
        }, $words);
        $totalWeight = array_sum($weights);
        $lineDuration = max(0, $end - $start);
        $timedDuration = min($lineDuration * 0.85, count($words) * 0.55 + 0.2);
        $cursor = $start;

        foreach ($weights as $weight) {
            $times[] = $cursor;
            $cursor += $totalWeight > 0 ? $timedDuration * $weight / $totalWeight : 0;
        }

        return $times;
    }

    /**
     * @return list<array{text: string, tokens: list<array{text: string, word_index: int, separator: bool}>}>
     */
    private function layoutLyricWords(string $text, string $font, int $fontSize, int $maxWidth): array
    {
        $words = preg_split('/\s+/u', trim($text), flags: PREG_SPLIT_NO_EMPTY) ?: [$text];
        $lines = [];
        $lineText = '';
        $lineTokens = [];

        foreach ($words as $wordIndex => $word) {
            foreach ($this->splitLongWord($word, $font, $fontSize, $maxWidth) as $partIndex => $part) {
                $separator = $partIndex === 0 && $lineText !== '';
                $candidate = $lineText.($separator ? ' ' : '').$part;

                if ($lineText !== '' && $this->textWidth($candidate, $font, $fontSize) > $maxWidth) {
                    $lines[] = ['text' => $lineText, 'tokens' => $lineTokens];
                    $lineText = $part;
                    $lineTokens = [['text' => $part, 'word_index' => $wordIndex, 'separator' => false]];

                    continue;
                }

                $lineText = $candidate;
                $lineTokens[] = ['text' => $part, 'word_index' => $wordIndex, 'separator' => $separator];
            }
        }

        if ($lineText !== '') {
            $lines[] = ['text' => $lineText, 'tokens' => $lineTokens];
        }

        return $lines;
    }

    /**
     * @param  list<array{text: string, tokens: list<array{text: string, word_index: int, separator: bool}>}>  $lines
     * @param  list<int>  $litWords
     */
    private function writeLyricImage(
        array $lines,
        string $font,
        int $fontSize,
        int $lineHeight,
        int $canvasHeight,
        int $textTop,
        string $path,
        bool $drawBand,
        array $litWords,
        ?int $currentWord,
    ): void {
        $scale = 2;
        $largeWidth = self::WIDTH * $scale;
        $largeHeight = $canvasHeight * $scale;
        $large = $this->transparentCanvas($largeWidth, $largeHeight);

        if ($drawBand) {
            $bandColors = [];

            for ($row = 0; $row < $largeHeight; $row++) {
                $outputY = $row / $scale;
                $edgeDistance = min($outputY, $canvasHeight - $outputY);
                $fade = min(1, max(0, $edgeDistance / 96));
                $fade = $fade * $fade * (3 - 2 * $fade);
                $alpha = (int) round(127 * (1 - 0.56 * $fade));
                $bandColors[$alpha] ??= imagecolorallocatealpha($large, 8, 4, 20, $alpha);
                imageline($large, 0, $row, $largeWidth - 1, $row, $bandColors[$alpha]);
            }
        }

        $shadow = imagecolorallocatealpha($large, 0, 0, 0, 74);
        $dim = imagecolorallocatealpha($large, 255, 255, 255, 62);
        $white = imagecolorallocatealpha($large, 255, 255, 255, 0);
        $dimmedWords = [];
        $litWordSet = array_fill_keys($litWords, true);

        foreach ($lines as $lineIndex => $line) {
            $baseline = (int) round(($textTop + $lineIndex * $lineHeight + $fontSize * 1.1) * $scale);
            $lineX = (self::WIDTH - $this->textWidth($line['text'], $font, $fontSize)) / 2;
            $prefix = '';

            foreach ($line['tokens'] as $token) {
                if ($token['separator']) {
                    $prefix .= ' ';
                }

                $tokenX = $lineX + $this->textWidth($prefix, $font, $fontSize);
                $entry = [
                    'text' => $token['text'],
                    'word_index' => $token['word_index'],
                    'x' => $tokenX,
                    'baseline' => $baseline,
                ];
                $dimmedWords[] = $entry;
                $prefix .= $token['text'];
            }
        }

        if ($drawBand) {
            foreach ($dimmedWords as $word) {
                $this->drawTextLine($large, $word['text'], $font, $fontSize, $word['x'], $word['baseline'] + 2, $shadow, 'left');
                $this->drawTextLine($large, $word['text'], $font, $fontSize, $word['x'], $word['baseline'], $dim, 'left');
            }
        } else {
            foreach ($dimmedWords as $word) {
                if ($word['word_index'] === $currentWord) {
                    $glow = imagecolorallocatealpha($large, 255, 255, 255, 115);

                    foreach ([[-10, 0], [-7, -7], [0, -10], [7, -7], [10, 0], [7, 7], [0, 10], [-7, 7], [-5, 0], [0, -5], [5, 0], [0, 5]] as [$offsetX, $offsetY]) {
                        $this->drawTextLine($large, $word['text'], $font, $fontSize, $word['x'] + $offsetX / $scale, $word['baseline'] + $offsetY, $glow, 'left');
                    }
                }
            }

            foreach ($dimmedWords as $word) {
                if (isset($litWordSet[$word['word_index']])) {
                    $this->drawTextLine($large, $word['text'], $font, $fontSize, $word['x'], $word['baseline'], $white, 'left');
                }
            }
        }

        $this->saveDownsampledPng($large, $path);
    }

    /**
     * @return array{x: int, y: int}
     */
    private function writeCardOverlay(string $text, string $position, string $path): array
    {
        $font = resource_path('fonts/BricolageGrotesque-ExtraBold.ttf');
        $layout = $this->fitText($text, $font, 44, $this->safeTextWidth(), 3);
        $paddingX = 24;
        $paddingY = 18;
        $lineHeight = (int) round($layout['font_size'] * 1.5);
        $width = min(self::SAFE_RIGHT - self::SAFE_LEFT, $layout['max_width'] + 2 * $paddingX);
        $height = count($layout['lines']) * $lineHeight + 2 * $paddingY;
        $scale = 2;
        $large = $this->transparentCanvas($width * $scale, $height * $scale);
        $white = imagecolorallocatealpha($large, 250, 249, 246, 0);
        $dark = imagecolorallocatealpha($large, 8, 4, 20, 0);
        $this->drawRoundedRectangle($large, 0, 0, $width * $scale - 1, $height * $scale - 1, 16 * $scale, $white);
        $this->drawTextLines($large, $layout, $font, $width / 2, $paddingY, $lineHeight, $dark, 'center');
        $this->saveDownsampledPng($large, $path);

        $x = (int) round(self::WIDTH / 2 - $width / 2);
        $y = match ($position) {
            'centru' => (int) round(960 - $height / 2),
            'jos' => (int) round(1267 - $height / 2),
            default => self::SAFE_TOP + 75,
        };

        return [
            'x' => max(self::SAFE_LEFT, min($x, self::SAFE_RIGHT - $width)),
            'y' => max(self::SAFE_TOP, min($y, self::SAFE_BOTTOM - $height)),
        ];
    }

    /**
     * @return array{x: int, y: int}
     */
    private function writeMessageOverlay(string $text, string $position, string $path): array
    {
        $font = resource_path('fonts/BricolageGrotesque-ExtraBold.ttf');
        $layout = $this->fitText($text, $font, 48, $this->safeTextWidth(), 3);
        $paddingX = 26;
        $paddingY = 18;
        $lineHeight = (int) round($layout['font_size'] * 1.5);
        $bubbleWidth = min(self::SAFE_RIGHT - self::SAFE_LEFT, $layout['max_width'] + 2 * $paddingX);
        $bubbleHeight = count($layout['lines']) * $lineHeight + 2 * $paddingY;
        $statusHeight = 50;
        $canvasHeight = $bubbleHeight + $statusHeight;
        $scale = 2;
        $large = $this->transparentCanvas($bubbleWidth * $scale, $canvasHeight * $scale);
        $blue = imagecolorallocatealpha($large, 10, 132, 255, 0);
        $white = imagecolorallocatealpha($large, 255, 255, 255, 0);
        $this->drawRoundedRectangle($large, 0, 0, $bubbleWidth * $scale - 1, $bubbleHeight * $scale - 1, 28 * $scale, $blue);
        $this->drawTextLines($large, $layout, $font, $bubbleWidth - $paddingX, $paddingY, $lineHeight, $white, 'right');

        $statusFontSize = 30;
        $statusText = 'Netrimis';
        $statusWidth = $this->textWidth($statusText, $font, $statusFontSize);
        $circleDiameter = 34;
        $statusGap = 10;
        $statusStart = $bubbleWidth - $paddingX - $statusWidth - $statusGap - $circleDiameter;
        $statusBaseline = (int) round(($bubbleHeight + $statusHeight / 2 + $statusFontSize * 0.35) * $scale);
        $statusShadow = imagecolorallocatealpha($large, 0, 0, 0, 72);
        $statusColor = imagecolorallocatealpha($large, 255, 255, 255, 0);
        $alertColor = imagecolorallocatealpha($large, 255, 59, 48, 0);
        $this->drawTextLine($large, $statusText, $font, $statusFontSize, $statusStart + 1, $statusBaseline + 2, $statusShadow, 'left');
        $this->drawTextLine($large, $statusText, $font, $statusFontSize, $statusStart, $statusBaseline, $statusColor, 'left');

        $circleCenterX = $statusStart + $statusWidth + $statusGap + $circleDiameter / 2;
        $circleCenterY = $bubbleHeight + $statusHeight / 2;
        imagesetthickness($large, 4);
        imageellipse(
            $large,
            (int) round($circleCenterX * $scale),
            (int) round($circleCenterY * $scale),
            $circleDiameter * $scale,
            $circleDiameter * $scale,
            $statusColor,
        );
        imagesetthickness($large, 1);
        $this->drawTextLine($large, '!', $font, $statusFontSize, $circleCenterX, (int) round(($circleCenterY + 10) * $scale), $alertColor, 'center');
        $this->saveDownsampledPng($large, $path);

        $centerY = match ($position) {
            'sus' => self::SAFE_TOP + $canvasHeight / 2 + 75,
            'centru' => 960,
            'jos' => 1267,
            default => 1160,
        };
        $x = self::SAFE_RIGHT - $bubbleWidth;

        return [
            'x' => max(self::SAFE_LEFT, $x),
            'y' => max(self::SAFE_TOP, min((int) round($centerY - $canvasHeight / 2), self::SAFE_BOTTOM - $canvasHeight)),
        ];
    }

    /**
     * @return array{lines: list<string>, font_size: int, max_width: int}
     */
    private function fitText(string $text, string $font, int $fontSize, int $maxWidth, int $maxLines): array
    {
        $words = preg_split('/\s+/u', trim($text), flags: PREG_SPLIT_NO_EMPTY) ?: [$text];

        for ($size = $fontSize; $size >= 16; $size -= 2) {
            $lines = [];
            $currentLine = '';

            foreach ($words as $word) {
                $parts = $this->splitLongWord($word, $font, $size, $maxWidth);

                foreach ($parts as $part) {
                    $candidate = $currentLine === '' ? $part : $currentLine.' '.$part;

                    if ($currentLine !== '' && $this->textWidth($candidate, $font, $size) > $maxWidth) {
                        $lines[] = $currentLine;
                        $currentLine = $part;
                    } else {
                        $currentLine = $candidate;
                    }
                }
            }

            if ($currentLine !== '') {
                $lines[] = $currentLine;
            }

            $lineWidths = array_map(fn (string $line): int => $this->textWidth($line, $font, $size), $lines);

            if (count($lines) <= $maxLines && max($lineWidths ?: [0]) <= $maxWidth) {
                return [
                    'lines' => $lines,
                    'font_size' => $size,
                    'max_width' => max($lineWidths ?: [0]),
                ];
            }
        }

        throw new RenderFailed('Textul din plan este prea lung pentru ecran.');
    }

    /**
     * @return list<string>
     */
    private function splitLongWord(string $word, string $font, int $fontSize, int $maxWidth): array
    {
        if ($this->textWidth($word, $font, $fontSize) <= $maxWidth) {
            return [$word];
        }

        $characters = preg_split('//u', $word, -1, PREG_SPLIT_NO_EMPTY) ?: str_split($word);
        $parts = [];
        $current = '';

        foreach ($characters as $character) {
            $candidate = $current.$character;

            if ($current !== '' && $this->textWidth($candidate, $font, $fontSize) > $maxWidth) {
                $parts[] = $current;
                $current = $character;
            } else {
                $current = $candidate;
            }
        }

        if ($current !== '') {
            $parts[] = $current;
        }

        return $parts;
    }

    private function safeTextWidth(): int
    {
        $center = self::WIDTH / 2;

        return (int) min(
            self::WIDTH * 0.7,
            2 * min($center - self::SAFE_LEFT, self::SAFE_RIGHT - $center),
        );
    }

    private function textWidth(string $text, string $font, int $fontSize): int
    {
        $bounds = imagettfbbox($fontSize * 2, 0, $font, $text);

        if ($bounds === false) {
            throw new RenderFailed('Textul din plan nu poate fi măsurat.');
        }

        $width = max($bounds[0], $bounds[2], $bounds[4], $bounds[6]) - min($bounds[0], $bounds[2], $bounds[4], $bounds[6]);

        return (int) ceil($width / 2);
    }

    private function positionCenter(string $position): float
    {
        return match ($position) {
            'sus' => self::HEIGHT * 0.32,
            'centru' => self::HEIGHT * 0.5,
            default => self::HEIGHT * 0.66,
        };
    }

    private function transparentCanvas(int $width, int $height): \GdImage
    {
        $image = imagecreatetruecolor($width, $height);
        imagealphablending($image, false);
        imagesavealpha($image, true);
        $transparent = imagecolorallocatealpha($image, 0, 0, 0, 127);
        imagefill($image, 0, 0, $transparent);
        imagealphablending($image, true);

        return $image;
    }

    /**
     * @param  array{lines: list<string>, font_size: int, max_width: int}  $layout
     */
    private function drawTextLines(\GdImage $image, array $layout, string $font, float $x, int $top, int $lineHeight, int $color, string $alignment): void
    {
        foreach ($layout['lines'] as $index => $line) {
            $baseline = (int) round(($top + $index * $lineHeight + $layout['font_size'] * 1.1) * 2);
            $this->drawTextLine($image, $line, $font, $layout['font_size'], $x, $baseline, $color, $alignment);
        }
    }

    private function drawTextLine(\GdImage $image, string $text, string $font, int $fontSize, float $x, int $baseline, int $color, string $alignment): void
    {
        $bounds = imagettfbbox($fontSize * 2, 0, $font, $text);

        if ($bounds === false) {
            return;
        }

        $minimumX = min($bounds[0], $bounds[2], $bounds[4], $bounds[6]);
        $maximumX = max($bounds[0], $bounds[2], $bounds[4], $bounds[6]);
        $width = $maximumX - $minimumX;
        $originX = match ($alignment) {
            'center' => (int) round($x * 2 - $width / 2 - $minimumX),
            'right' => (int) round($x * 2 - $width - $minimumX),
            default => (int) round($x * 2 - $minimumX),
        };

        imagettftext($image, $fontSize * 2, 0, $originX, $baseline, $color, $font, $text);
    }

    private function drawRoundedRectangle(\GdImage $image, int $left, int $top, int $right, int $bottom, int $radius, int $color): void
    {
        $radius = min($radius, (int) floor(($right - $left) / 2), (int) floor(($bottom - $top) / 2));
        imagefilledrectangle($image, $left + $radius, $top, $right - $radius, $bottom, $color);
        imagefilledrectangle($image, $left, $top + $radius, $right, $bottom - $radius, $color);
        imagefilledellipse($image, $left + $radius, $top + $radius, $radius * 2, $radius * 2, $color);
        imagefilledellipse($image, $right - $radius, $top + $radius, $radius * 2, $radius * 2, $color);
        imagefilledellipse($image, $left + $radius, $bottom - $radius, $radius * 2, $radius * 2, $color);
        imagefilledellipse($image, $right - $radius, $bottom - $radius, $radius * 2, $radius * 2, $color);
    }

    private function saveDownsampledPng(\GdImage $large, string $path): void
    {
        $width = (int) ceil(imagesx($large) / 2);
        $height = (int) ceil(imagesy($large) / 2);
        $small = $this->transparentCanvas($width, $height);
        imagecopyresampled($small, $large, 0, 0, 0, 0, $width, $height, imagesx($large), imagesy($large));
        $saved = imagepng($small, $path);
        imagedestroy($small);
        imagedestroy($large);

        if (! $saved) {
            throw new RenderFailed('Un text din plan nu poate fi salvat.');
        }
    }

    private function writeSubtitleTrack(array $plan, float $duration, string $workspace): ?string
    {
        $lyrics = $plan['lyrics'] ?? [];

        if (! is_array($lyrics) || $lyrics === []) {
            return null;
        }

        $cues = [];
        $cueNumber = 1;

        foreach ($lyrics as $lyric) {
            if (! is_array($lyric) || ! is_string($lyric['text'] ?? null) || trim($lyric['text']) === '') {
                continue;
            }

            if (! is_numeric($lyric['start'] ?? null) || ! is_numeric($lyric['end'] ?? null)) {
                continue;
            }

            $start = max(0, (float) $lyric['start']);
            $end = min($duration, (float) $lyric['end']);

            if ($end <= $start) {
                continue;
            }

            $text = trim(str_replace(["\r\n", "\r", "\n", "\0"], ' ', $lyric['text']));

            if ($text === '') {
                continue;
            }

            $cues[] = $cueNumber."\n".$this->srtTimestamp($start).' --> '.$this->srtTimestamp($end)."\n".$text;
            $cueNumber++;
        }

        if ($cues === []) {
            return null;
        }

        $path = $workspace.'/lyrics.srt';

        if (file_put_contents($path, implode("\n\n", $cues)."\n") === false) {
            throw new RenderFailed('Pista de subtitrare nu poate fi pregătită.');
        }

        return $path;
    }

    private function srtTimestamp(float $seconds): string
    {
        $milliseconds = (int) round($seconds * 1000);
        $hours = (int) floor($milliseconds / 3_600_000);
        $minutes = (int) floor(($milliseconds % 3_600_000) / 60_000);
        $wholeSeconds = (int) floor(($milliseconds % 60_000) / 1000);
        $millisecondPart = $milliseconds % 1000;

        return sprintf('%02d:%02d:%02d,%03d', $hours, $minutes, $wholeSeconds, $millisecondPart);
    }

    /**
     * @param  array<string, mixed>  $plan
     * @param  array<int|string, string>  $footage
     * @return list<string>
     */
    private function buildFfmpegCommand(
        array $plan,
        string $audioPath,
        array $footage,
        string $labelPath,
        string $label,
        array $textOverlays,
        ?string $subtitlePath,
        float $duration,
        string $temporaryVideo,
        string $temporaryPoster,
    ): array {
        $shots = $plan['shots'] ?? null;

        if (! is_array($shots) || $shots === []) {
            throw new RenderFailed('Planul de montaj nu conține cadre.');
        }

        $arguments = [(string) config('video.ffmpeg', 'ffmpeg'), '-hide_banner', '-loglevel', 'error', '-y'];
        $filters = [];
        $shotLabels = [];
        $inputIndex = 0;
        $expectedStart = 0.0;
        $stillShotIndex = 0;

        foreach (array_values($shots) as $shotIndex => $shot) {
            if (! is_array($shot) || ! is_numeric($shot['duration'] ?? null) || (float) $shot['duration'] <= 0) {
                throw new RenderFailed('Un cadru din plan nu este valid.');
            }

            $shotStart = is_numeric($shot['start'] ?? null) ? (float) $shot['start'] : $expectedStart;

            if (abs($shotStart - $expectedStart) > 0.05) {
                throw new RenderFailed('Timpii cadrelor din plan nu sunt consecutivi.');
            }

            $shotDuration = (float) $shot['duration'];
            $footageId = $shot['footage_id'] ?? null;
            $footagePath = is_int($footageId) || is_string($footageId)
                ? ($footage[(string) $footageId] ?? $footage[$footageId] ?? null)
                : null;

            if (! is_string($footagePath) || ! is_file($footagePath) || ! is_readable($footagePath)) {
                throw new RenderFailed('Unul dintre cadrele video nu este disponibil.');
            }

            $extension = strtolower(pathinfo($footagePath, PATHINFO_EXTENSION));
            $isStillImage = in_array($extension, ['jpg', 'jpeg', 'png', 'webp'], true);

            if ($isStillImage) {
                if (@getimagesize($footagePath) === false) {
                    throw new RenderFailed('Unul dintre cadrele video nu este valid.');
                }

                array_push($arguments, '-loop', '1', '-framerate', (string) self::FPS, '-t', $this->seconds($shotDuration), '-i', $footagePath);
            } elseif (in_array($extension, ['mp4', 'mov'], true)) {
                array_push($arguments, '-ss', $this->seconds(max(0, (float) ($shot['in'] ?? 0))), '-t', $this->seconds($shotDuration), '-i', $footagePath);
            } else {
                throw new RenderFailed('Formatul unuia dintre cadre nu este acceptat.');
            }

            $shotLabel = 'shot'.$shotIndex;
            $shotLabels[] = '['.$shotLabel.']';

            if ($isStillImage && (bool) config('video.still_motion', true)) {
                $progress = 'min(max(t/'.$this->seconds($shotDuration).',0),1)';
                $easedProgress = '(0.5-0.5*cos(PI*'.$progress.'))';
                $zoom = $stillShotIndex % 2 === 0
                    ? '(1+0.05*'.$easedProgress.')'
                    : '(1.05-0.05*'.$easedProgress.')';
                $filters[] = sprintf(
                    '[%d:v]scale=w=\'trunc(%d*%s/2)*2\':h=\'trunc(%d*%s/2)*2\':force_original_aspect_ratio=increase:flags=bilinear:eval=frame,crop=%d:%d:x=\'(in_w-out_w)/2\':y=\'(in_h-out_h)/2\',fps=%d,setsar=1,trim=duration=%s,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=%s,trim=duration=%s,setpts=PTS-STARTPTS[%s]',
                    $inputIndex,
                    self::WIDTH,
                    $zoom,
                    self::HEIGHT,
                    $zoom,
                    self::WIDTH,
                    self::HEIGHT,
                    self::FPS,
                    $this->seconds($shotDuration),
                    $this->seconds($shotDuration),
                    $this->seconds($shotDuration),
                    $shotLabel,
                );
                $stillShotIndex++;
            } else {
                $filters[] = sprintf(
                    '[%d:v]scale=%d:%d:force_original_aspect_ratio=increase:flags=lanczos,crop=%d:%d,fps=%d,setsar=1,trim=duration=%s,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=%s,trim=duration=%s,setpts=PTS-STARTPTS[%s]',
                    $inputIndex,
                    self::WIDTH,
                    self::HEIGHT,
                    self::WIDTH,
                    self::HEIGHT,
                    self::FPS,
                    $this->seconds($shotDuration),
                    $this->seconds($shotDuration),
                    $this->seconds($shotDuration),
                    $shotLabel,
                );
            }

            $inputIndex++;
            $expectedStart += $shotDuration;
        }

        if (abs($expectedStart - $duration) > 0.15) {
            throw new RenderFailed('Durata cadrelor nu corespunde planului.');
        }

        $filters[] = implode('', $shotLabels).'concat=n='.count($shotLabels).':v=1:a=0[scene]';
        array_push($arguments, '-loop', '1', '-framerate', (string) self::FPS, '-i', $labelPath);
        $labelInput = $inputIndex++;
        $filters[] = sprintf(
            '[scene][%d:v]overlay=x=%d:y=%d:format=auto:enable=\'between(t,0,%s)\'[labelled]',
            $labelInput,
            (int) round(self::WIDTH * 0.055),
            (int) round(self::HEIGHT * 0.125),
            $this->seconds($duration),
        );

        $currentVideo = 'labelled';

        foreach ($textOverlays as $overlayIndex => $overlay) {
            array_push($arguments, '-loop', '1', '-framerate', '1', '-i', $overlay['path']);
            $overlayInput = $inputIndex++;
            $nextVideo = 'text'.$overlayIndex;
            $filters[] = sprintf(
                '[%s][%d:v]overlay=x=%d:y=%d:format=auto:enable=\'between(t,%s,%s)\'[%s]',
                $currentVideo,
                $overlayInput,
                $overlay['x'],
                $overlay['y'],
                $this->seconds($overlay['start']),
                $this->seconds($overlay['end']),
                $nextVideo,
            );
            $currentVideo = $nextVideo;
        }

        $fragmentStart = is_numeric($plan['fragment']['start'] ?? null) ? (float) $plan['fragment']['start'] : 0.0;
        array_push($arguments, '-ss', $this->seconds(max(0, $fragmentStart)), '-t', $this->seconds($duration), '-i', $audioPath);
        $audioInput = $inputIndex++;
        $subtitleInput = null;

        if ($subtitlePath !== null) {
            array_push($arguments, '-i', $subtitlePath);
            $subtitleInput = $inputIndex++;
        }

        $posterFrame = max(0, min(
            (int) floor($this->posterTime($duration) * self::FPS),
            (int) floor($duration * self::FPS) - 1,
        ));
        $filters[] = sprintf(
            '[%s]split=2[videoout][posterbase];[posterbase]select=\'eq(n,%d)\',setpts=PTS-STARTPTS[poster]',
            $currentVideo,
            $posterFrame,
        );

        array_push($arguments,
            '-filter_complex', implode(';', $filters),
            '-map', '[videoout]',
            '-map', $audioInput.':a:0',
            '-c:v', 'libx264',
            '-preset', 'superfast',
            '-crf', '23',
            '-pix_fmt', 'yuv420p',
            '-r', (string) self::FPS,
            '-color_primaries', 'bt709',
            '-color_trc', 'bt709',
            '-colorspace', 'bt709',
            '-color_range', 'tv',
            '-c:a', 'aac',
            '-b:a', '192k',
            '-af', sprintf(
                'aresample=48000,atrim=duration=%1$s,asetpts=PTS-STARTPTS,loudnorm=I=-14:TP=-1.5:LRA=11,alimiter=limit=0.75,afade=t=out:st=%2$s:d=0.4',
                $this->seconds($duration),
                $this->seconds(max(0, $duration - 0.4)),
            ),
            '-t', $this->seconds($duration),
            '-metadata', 'comment='.$label,
            '-metadata', 'description='.$label,
            '-movflags', '+faststart',
        );

        if ($subtitleInput !== null) {
            array_push($arguments, '-map', $subtitleInput.':s:0', '-c:s', 'mov_text', '-metadata:s:s:0', 'language=ron');
        }

        array_push(
            $arguments,
            $temporaryVideo,
            '-map', '[poster]',
            '-frames:v', '1',
            '-q:v', '3',
            '-update', '1',
            $temporaryPoster,
        );

        return $arguments;
    }

    private function posterTime(float $duration): float
    {
        return $duration < 1 ? $duration / 2 : 0.5;
    }

    private function seconds(float $seconds): string
    {
        return number_format($seconds, 3, '.', '');
    }

    /**
     * @param  list<string>  $command
     */
    private function executeFfmpeg(array $command, int $timeout): void
    {
        $process = @proc_open($command, [
            0 => ['pipe', 'r'],
            1 => ['pipe', 'w'],
            2 => ['pipe', 'w'],
        ], $pipes);

        if (! is_resource($process)) {
            throw new RenderFailed('FFmpeg nu poate porni pe server.');
        }

        fclose($pipes[0]);
        stream_set_blocking($pipes[1], false);
        stream_set_blocking($pipes[2], false);
        $stderr = '';
        $deadline = microtime(true) + max(1, $timeout);
        $timedOut = false;
        $exitCode = null;

        do {
            $status = proc_get_status($process);
            $stderr .= (string) stream_get_contents($pipes[2]);
            $stderr = substr($stderr, -16_000);

            if (! $status['running']) {
                $exitCode = $status['exitcode'];
                break;
            }

            if (microtime(true) >= $deadline) {
                $timedOut = true;
                proc_terminate($process, 9);
                break;
            }

            usleep(100_000);
        } while (true);

        if ($timedOut) {
            $stderr .= (string) stream_get_contents($pipes[2]);
        }

        fclose($pipes[1]);
        fclose($pipes[2]);
        proc_close($process);

        if ($timedOut || $exitCode !== 0) {
            Log::warning('FFmpeg a eșuat la randarea clipului.', [
                'timed_out' => $timedOut,
                'exit_code' => $exitCode,
                'stderr_tail' => trim(substr($stderr, -4_000)),
            ]);

            throw new RenderFailed($timedOut
                ? 'Randarea a durat prea mult. Încearcă din nou.'
                : 'Clipul nu a putut fi randat. Încearcă din nou.');
        }
    }

    private function publishOutputs(string $temporaryVideo, string $temporaryPoster, string $videoPath, string $posterPath): void
    {
        $backupVideo = dirname($temporaryVideo).'/previous.mp4';
        $backupPoster = dirname($temporaryPoster).'/previous.jpg';
        $backups = [];

        foreach ([[$videoPath, $backupVideo], [$posterPath, $backupPoster]] as [$output, $backup]) {
            if (is_file($output)) {
                if (! @rename($output, $backup)) {
                    foreach ($backups as [$original, $saved]) {
                        @rename($saved, $original);
                    }

                    throw new RenderFailed('Clipul existent nu poate fi înlocuit.');
                }

                $backups[] = [$output, $backup];
            }
        }

        $published = [];

        try {
            if (! @rename($temporaryPoster, $posterPath)) {
                throw new RenderFailed('Posterul clipului nu a putut fi salvat.');
            }

            $published[] = $posterPath;

            if (! @rename($temporaryVideo, $videoPath)) {
                throw new RenderFailed('Clipul nu a putut fi salvat.');
            }

            $published[] = $videoPath;
        } catch (RenderFailed $exception) {
            foreach ($published as $output) {
                @unlink($output);
            }

            foreach ($backups as [$original, $saved]) {
                @rename($saved, $original);
            }

            throw $exception;
        }
    }
}
