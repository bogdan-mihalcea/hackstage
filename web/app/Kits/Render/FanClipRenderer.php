<?php

namespace App\Kits\Render;

use Throwable;

final class FanClipRenderer implements FanClipRendererInterface
{
    private const WIDTH = 1080;

    private const HEIGHT = 1920;

    private const FPS = 30;

    private const AI_LABEL = 'Montaj asistat de AI';

    public function render(FanClipInput $in): FanClipResult
    {
        $startedAt = hrtime(true);
        $this->lyricTimes = [];
        $ffmpeg = $this->binary('FFMPEG_BINARY', 'ffmpeg');
        $ffprobe = $this->binary('FFPROBE_BINARY', 'ffprobe');
        $this->assertInput($in->footagePath, 'filmarea');
        $this->assertInput($in->fragmentAudioPath, 'fragmentul audio');

        $probe = $this->probe($ffprobe, $in->footagePath);
        $video = $this->videoStream($probe);

        if ($video === null) {
            throw new FanClipRenderException('Fișierul nu conține o filmare video.');
        }

        $sourceDuration = $this->duration($probe, $video);
        $rotation = $this->rotation($video);

        if ($sourceDuration < 3.0) {
            throw new FanClipRenderException('Filmarea are sub 3 secunde. Filmează puțin mai mult.');
        }

        if ($in->maxSeconds <= 0) {
            throw new FanClipRenderException('Limita filmării trebuie să fie mai mare decât zero.');
        }

        $duration = min($sourceDuration, (float) $in->maxSeconds);
        $warnings = [];

        if ($sourceDuration > $in->maxSeconds) {
            $warnings[] = 'Am păstrat primele '.$this->decimal((float) $in->maxSeconds).' secunde din filmare.';
        }

        $transfer = strtolower((string) ($video['color_transfer'] ?? ''));
        $isHdr = in_array($transfer, ['arib-std-b67', 'smpte2084'], true);

        if ($isHdr) {
            $warnings[] = 'Filmarea era HDR și a fost convertită în SDR BT.709.';
        }

        $fontPath = dirname(__DIR__, 3).'/resources/fonts/BricolageGrotesque-Variable.ttf';

        if (! is_file($fontPath) || ! function_exists('imagettftext')) {
            throw new FanClipRenderException('Fontul pentru versuri sau suportul FreeType lipsește de pe server.');
        }

        if (! function_exists('imagecreatetruecolor')) {
            throw new FanClipRenderException('Randarea textului nu este disponibilă pe server.');
        }

        if (! is_dir($in->outputDirectory) && ! mkdir($in->outputDirectory, 0775, true) && ! is_dir($in->outputDirectory)) {
            throw new FanClipRenderException('Nu am putut crea dosarul pentru clipul randat.');
        }

        $stem = 'fan-clip-'.date('Ymd-His').'-'.bin2hex(random_bytes(4));
        $outputPath = rtrim($in->outputDirectory, DIRECTORY_SEPARATOR).DIRECTORY_SEPARATOR.$stem.'.mp4';
        $posterPath = rtrim($in->outputDirectory, DIRECTORY_SEPARATOR).DIRECTORY_SEPARATOR.$stem.'.jpg';
        $tempDirectory = rtrim($in->outputDirectory, DIRECTORY_SEPARATOR).DIRECTORY_SEPARATOR.'.'.$stem;

        if (! mkdir($tempDirectory, 0775, true) && ! is_dir($tempDirectory)) {
            throw new FanClipRenderException('Nu am putut pregăti fișierele temporare pentru montaj.');
        }

        try {
            $aiLabel = trim($in->aiLabel) === '' ? self::AI_LABEL : $in->aiLabel;
            $overlayPaths = [$this->makeAiLabelOverlay($tempDirectory, $fontPath, $aiLabel)];

            foreach ($in->lyrics as $index => $line) {
                if (! is_array($line) || ! isset($line['start'], $line['end'], $line['text'])) {
                    continue;
                }

                $start = max(0.0, (float) $line['start']);
                $end = min($duration, (float) $line['end']);
                $text = trim((string) $line['text']);

                if ($text === '' || $end <= $start) {
                    continue;
                }

                $overlayPaths[] = $this->makeLyricOverlay($tempDirectory, $fontPath, $text, $index, $start, $end);
            }

            $filterGraph = $this->filterGraph($overlayPaths, $duration, $in->audioOffsetMs, $transfer);
            $command = [$ffmpeg, '-y', '-hide_banner', '-loglevel', 'error', '-nostats'];

            if ($rotation !== 0.0) {
                // FFmpeg applies the stream display matrix before our scaling/cropping filters.
                $command[] = '-autorotate';
            }

            $command = [...$command, '-i', $in->footagePath, '-i', $in->fragmentAudioPath];

            foreach ($overlayPaths as $overlayPath) {
                $command = [...$command, '-loop', '1', '-framerate', (string) self::FPS, '-i', $overlayPath];
            }

            $command = [
                ...$command,
                '-filter_complex', $filterGraph,
                '-map', '[vout]',
                '-map', '[aout]',
                '-t', $this->decimal($duration),
                '-r', (string) self::FPS,
                '-fps_mode', 'cfr',
                '-c:v', 'libx264',
                '-profile:v', 'high',
                '-preset', 'veryfast',
                '-crf', '20',
                '-pix_fmt', 'yuv420p',
                '-color_primaries', 'bt709',
                '-color_trc', 'bt709',
                '-colorspace', 'bt709',
                '-color_range', 'tv',
                '-c:a', 'aac',
                '-b:a', '192k',
                '-movflags', '+faststart',
                '-map_metadata', '-1',
                '-map_chapters', '-1',
                '-metadata', 'comment='.$aiLabel,
                '-metadata', 'description='.$aiLabel,
                $outputPath,
            ];

            $this->run($command, 'Nu am putut randa clipul fanului.');
            $this->run([
                $ffmpeg, '-y', '-hide_banner', '-loglevel', 'error', '-nostats',
                '-ss', $this->decimal(min(0.5, max(0.0, $duration - 0.01))),
                '-i', $outputPath, '-frames:v', '1', '-q:v', '2', $posterPath,
            ], 'Clipul a fost randat, dar posterul nu a putut fi creat.');
        } catch (FanClipRenderException $exception) {
            throw $exception;
        } catch (Throwable $exception) {
            throw new FanClipRenderException('Nu am putut pregăti montajul: '.$exception->getMessage(), previous: $exception);
        } finally {
            $this->removeDirectory($tempDirectory);
        }

        return new FanClipResult(
            outputPath: $outputPath,
            posterPath: $posterPath,
            renderMs: (int) round((hrtime(true) - $startedAt) / 1_000_000),
            duration: $duration,
            warning: $warnings === [] ? null : implode(' ', $warnings),
        );
    }

    /** @return array<string, mixed> */
    private function probe(string $ffprobe, string $path): array
    {
        $json = $this->run([
            $ffprobe, '-v', 'error', '-show_streams', '-show_format', '-of', 'json', $path,
        ], 'Nu am putut citi informațiile filmării.');
        $decoded = json_decode($json, true);

        if (! is_array($decoded)) {
            throw new FanClipRenderException('Informațiile filmării nu au putut fi interpretate.');
        }

        return $decoded;
    }

    /** @param array<string, mixed> $probe
     * @return array<string, mixed>|null
     */
    private function videoStream(array $probe): ?array
    {
        foreach (($probe['streams'] ?? []) as $stream) {
            if (($stream['codec_type'] ?? null) === 'video' && (int) ($stream['disposition']['attached_pic'] ?? 0) !== 1) {
                return $stream;
            }
        }

        return null;
    }

    /** @param array<string, mixed> $probe
     * @param  array<string, mixed>  $video
     */
    private function duration(array $probe, array $video): float
    {
        $duration = (float) ($probe['format']['duration'] ?? 0);

        if ($duration <= 0) {
            $duration = (float) ($video['duration'] ?? 0);
        }

        if ($duration <= 0) {
            throw new FanClipRenderException('Durata filmării nu a putut fi citită.');
        }

        return $duration;
    }

    /** @param array<string, mixed> $video */
    private function rotation(array $video): float
    {
        foreach (($video['side_data_list'] ?? []) as $sideData) {
            if (isset($sideData['rotation'])) {
                return (float) $sideData['rotation'];
            }
        }

        return (float) ($video['tags']['rotate'] ?? 0);
    }

    private function filterGraph(array $overlayPaths, float $duration, int $audioOffsetMs, string $transfer): string
    {
        $videoFilters = [];

        // FFmpeg autorotates input according to displaymatrix/rotate metadata before this filtergraph.
        if (in_array($transfer, ['arib-std-b67', 'smpte2084'], true)) {
            $linear = $transfer === 'arib-std-b67'
                ? 'if(lte(val,0.5),pow(max(val,0),2)/3,(exp((val-0.55991073)/0.17883277)+0.28466892)/12)'
                : 'pow(max(pow(max(val,0),0.0126833135)-0.8359375,0)/(18.8515625-18.6875*pow(max(val,0),0.0126833135)),1/0.1593017578)*100';
            $linear = str_replace(',', '\\,', $linear);
            $videoFilters[] = 'setparams=colorspace=bt2020nc:color_primaries=bt2020';
            $videoFilters[] = 'format=gbrpf32le';
            $videoFilters[] = "lutrgb=r='{$linear}':g='{$linear}':b='{$linear}'";
            $videoFilters[] = 'setparams=colorspace=gbr:color_primaries=bt2020:color_trc=linear:range=pc';
            $videoFilters[] = 'tonemap=tonemap=hable:desat=0';
            $videoFilters[] = 'colorspace=ispace=gbr:iprimaries=bt2020:itrc=linear:irange=pc:space=bt709:primaries=bt709:trc=bt709:range=tv';
        }

        $videoFilters[] = 'fps=30';
        $videoFilters[] = 'scale=1080:1920:force_original_aspect_ratio=increase:flags=lanczos';
        $videoFilters[] = 'crop=1080:1920:(in_w-1080)/2:(in_h-1920)/2';
        $videoFilters[] = 'setsar=1';
        $videoFilters[] = 'format=yuv420p';

        $graph = '[0:v]'.implode(',', $videoFilters).'[base]';
        $previous = 'base';

        foreach ($overlayPaths as $index => $_path) {
            $inputIndex = $index + 2;
            $next = 'v'.$index;
            $enable = $index === 0
                ? "between(t,0,{$this->decimal($duration)})"
                : null;

            if ($enable === null) {
                $enable = $this->overlayEnable($index - 1);
            }

            $graph .= ";[{$previous}][{$inputIndex}:v]overlay=x=0:y=0:format=auto:shortest=1:enable='{$enable}'[{$next}]";
            $previous = $next;
        }

        $graph .= ";[{$previous}]setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=limited,format=yuv420p[vout]";

        $audio = '[1:a]';

        if ($audioOffsetMs > 0) {
            $audio .= 'adelay=delays='.$audioOffsetMs.':all=1,';
        } elseif ($audioOffsetMs < 0) {
            $audio .= 'atrim=start='.$this->decimal(abs($audioOffsetMs) / 1000).',asetpts=PTS-STARTPTS,';
        }

        $fadeDuration = min(0.4, $duration);
        $fadeStart = max(0.0, $duration - $fadeDuration);
        $audio .= 'apad,atrim=duration='.$this->decimal($duration).',afade=t=out:st='.$this->decimal($fadeStart).':d='.$this->decimal($fadeDuration).'[aout]';

        return $graph.';'.$audio;
    }

    private function overlayEnable(int $lyricIndex): string
    {
        return $this->lyricTimes[$lyricIndex] ?? 'between(t,0,8)';
    }

    /** @var array<int, string> */
    private array $lyricTimes = [];

    private function makeAiLabelOverlay(string $directory, string $fontPath, string $label): string
    {
        $image = $this->transparentImage();
        $size = 28;
        $x = 82;
        $baseline = 300;
        $bbox = imagettfbbox($size, 0, $fontPath, $label);
        $width = max(1, $bbox[2] - $bbox[0]);
        $left = 72;
        $top = 250;
        $right = min(896, $left + $width + 36);
        imagefilledrectangle($image, $left, $top, $right, 316, imagecolorallocatealpha($image, 8, 4, 20, 45));
        $this->drawText($image, $size, $x, $baseline, $fontPath, $label, 255);

        return $this->saveOverlay($image, $directory.'/ai-label.png');
    }

    private function makeLyricOverlay(string $directory, string $fontPath, string $text, int $index, float $start, float $end): string
    {
        $maxWidth = 632;
        $fontSize = 75;
        $lines = [];

        while ($fontSize >= 20) {
            $lines = $this->wrapText($text, $fontSize, $fontPath, $maxWidth);

            if (count($lines) <= 3) {
                break;
            }

            $fontSize -= 2;
        }

        if ($lines === []) {
            $lines = [$text];
        }

        if (count($lines) > 3) {
            $overflow = implode(' ', array_slice($lines, 2));
            $characters = preg_split('//u', $overflow, -1, PREG_SPLIT_NO_EMPTY) ?: [];

            while ($characters !== [] && $this->textWidth(implode('', $characters).'…', $fontSize, $fontPath) > $maxWidth) {
                array_pop($characters);
            }

            $lines = [$lines[0], $lines[1], rtrim(implode('', $characters)).'…'];
        }

        $lineHeight = (int) round($fontSize * 1.18);
        $blockHeight = count($lines) * $lineHeight;
        $centerY = (int) round(self::HEIGHT * 0.66);
        $textTop = $centerY - (int) floor($blockHeight / 2);
        $paddingX = 40;
        $bandLeft = (int) round((self::WIDTH - ($maxWidth + 2 * $paddingX)) / 2);
        $bandWidth = $maxWidth + 2 * $paddingX;
        $bandTop = max((int) round(self::HEIGHT * 0.125), $textTop - 24);
        $bandBottom = min((int) round(self::HEIGHT * 0.78), $textTop + $blockHeight + 20);
        $image = $this->transparentImage();
        imagefilledrectangle($image, $bandLeft, $bandTop, $bandLeft + $bandWidth, $bandBottom, imagecolorallocatealpha($image, 8, 4, 20, 56));

        foreach ($lines as $lineIndex => $line) {
            $bbox = imagettfbbox($fontSize, 0, $fontPath, $line);
            $lineWidth = max(0, $bbox[2] - $bbox[0]);
            $x = (int) round((self::WIDTH - $lineWidth) / 2);
            $baseline = $textTop + $lineIndex * $lineHeight + $fontSize;
            $this->drawText($image, $fontSize, $x, $baseline, $fontPath, $line, 255);
        }

        $path = $this->saveOverlay($image, $directory.'/lyric-'.$index.'.png');
        $this->lyricTimes[] = "between(t,{$this->decimal($start)},{$this->decimal($end)})";

        return $path;
    }

    /** @return array<int, string> */
    private function wrapText(string $text, int $fontSize, string $fontPath, int $maxWidth): array
    {
        $words = preg_split('/\s+/u', trim($text), -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $lines = [];
        $current = '';

        foreach ($words as $word) {
            $parts = $this->splitLongWord($word, $fontSize, $fontPath, $maxWidth);

            foreach ($parts as $part) {
                $candidate = $current === '' ? $part : $current.' '.$part;

                if ($current !== '' && $this->textWidth($candidate, $fontSize, $fontPath) > $maxWidth) {
                    $lines[] = $current;
                    $current = $part;
                } else {
                    $current = $candidate;
                }
            }
        }

        if ($current !== '') {
            $lines[] = $current;
        }

        return $lines;
    }

    /** @return array<int, string> */
    private function splitLongWord(string $word, int $fontSize, string $fontPath, int $maxWidth): array
    {
        if ($this->textWidth($word, $fontSize, $fontPath) <= $maxWidth) {
            return [$word];
        }

        $characters = preg_split('//u', $word, -1, PREG_SPLIT_NO_EMPTY) ?: [$word];
        $parts = [];
        $current = '';

        foreach ($characters as $character) {
            if ($current !== '' && $this->textWidth($current.$character, $fontSize, $fontPath) > $maxWidth) {
                $parts[] = $current;
                $current = $character;
            } else {
                $current .= $character;
            }
        }

        if ($current !== '') {
            $parts[] = $current;
        }

        return $parts;
    }

    private function textWidth(string $text, int $fontSize, string $fontPath): int
    {
        $bbox = imagettfbbox($fontSize, 0, $fontPath, $text);

        return max(0, $bbox[2] - $bbox[0]);
    }

    private function drawText(\GdImage $image, int $fontSize, int $x, int $baseline, string $fontPath, string $text, int $opacity): void
    {
        foreach ([[2, 2], [1, 2], [2, 1]] as [$dx, $dy]) {
            imagettftext($image, $fontSize, 0, $x + $dx, $baseline + $dy, imagecolorallocatealpha($image, 0, 0, 0, 78), $fontPath, $text);
        }

        imagettftext($image, $fontSize, 0, $x, $baseline, imagecolorallocatealpha($image, 255, 255, 255, 127 - (int) round($opacity * 127 / 255)), $fontPath, $text);
    }

    private function transparentImage(): \GdImage
    {
        $image = imagecreatetruecolor(self::WIDTH, self::HEIGHT);
        imagealphablending($image, false);
        imagesavealpha($image, true);
        imagefill($image, 0, 0, imagecolorallocatealpha($image, 0, 0, 0, 127));
        imagealphablending($image, true);

        return $image;
    }

    private function saveOverlay(\GdImage $image, string $path): string
    {
        if (! imagepng($image, $path, 6)) {
            imagedestroy($image);
            throw new FanClipRenderException('Un strat de text nu a putut fi salvat.');
        }

        imagedestroy($image);

        return $path;
    }

    private function assertInput(string $path, string $name): void
    {
        if (! is_file($path) || ! is_readable($path)) {
            throw new FanClipRenderException('Fișierul pentru '.$name.' nu există sau nu poate fi citit.');
        }
    }

    private function binary(string $environmentKey, string $fallback): string
    {
        $configured = getenv($environmentKey);

        return is_string($configured) && $configured !== '' ? $configured : $fallback;
    }

    /** @param array<int, string> $command */
    private function run(array $command, string $failureMessage): string
    {
        $process = proc_open($command, [0 => ['file', '/dev/null', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);

        if (! is_resource($process)) {
            throw new FanClipRenderException($failureMessage);
        }

        $stdout = stream_get_contents($pipes[1]);
        fclose($pipes[1]);
        $stderr = stream_get_contents($pipes[2]);
        fclose($pipes[2]);
        $exitCode = proc_close($process);

        if ($exitCode !== 0) {
            $detail = trim((string) $stderr);

            throw new FanClipRenderException($failureMessage.($detail === '' ? '' : ' '.$detail));
        }

        return (string) $stdout;
    }

    private function decimal(float $value): string
    {
        return rtrim(rtrim(number_format($value, 3, '.', ''), '0'), '.');
    }

    private function removeDirectory(string $directory): void
    {
        if (! is_dir($directory)) {
            return;
        }

        foreach (new \FilesystemIterator($directory) as $entry) {
            if ($entry->isDir() && ! $entry->isLink()) {
                $this->removeDirectory($entry->getPathname());
            } else {
                @unlink($entry->getPathname());
            }
        }

        @rmdir($directory);
    }
}
