<?php

use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;

class CodexTestBinary
{
    public readonly string $directory;

    public function __construct(string $answer = '', string $action = 'cat "$fixture/answer" > "$output"')
    {
        $this->directory = sys_get_temp_dir().'/seed-test-codex-'.Str::uuid();
        File::makeDirectory($this->directory, 0700);
        File::put($this->directory.'/answer', $answer);

        $script = <<<'SH'
            #!/bin/sh
            set -eu
            fixture=$(dirname "$0")
            printf '%s\n' "$@" > "$fixture/arguments"
            printf '%s\n' "$HOME" "$PATH" "${SEED_TEST_PRIVATE-unset}" > "$fixture/environment"
            while [ "$#" -gt 0 ]; do
                case "$1" in
                    --output-schema) schema="$2"; shift ;;
                    -o) output="$2"; shift ;;
                    -C) work="$2"; shift ;;
                esac
                shift
            done
            [ "$(pwd -P)" = "$(cd "$work" && pwd -P)" ]
            [ -z "$(ls -A)" ]
            printf '%s' "$work" > "$fixture/work"
            cp "$schema" "$fixture/schema"
            cat > "$fixture/prompt"
            SH;

        $binary = $this->directory.'/fake-codex';
        File::put($binary, $script."\n".$action."\n");
        chmod($binary, 0700);
        config(['seed.ai.codex_binary' => $binary]);
    }

    public function read(string $file): string
    {
        return File::get($this->directory.'/'.$file);
    }

    public function __destruct()
    {
        File::deleteDirectory($this->directory);
    }
}
