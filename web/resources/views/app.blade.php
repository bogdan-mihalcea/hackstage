<!DOCTYPE html>
@php($studioPages = ['Dashboard', 'Studio', 'songs/Show', 'artists/Index', 'artists/Show', 'campaigns/Index', 'campaigns/Show'])
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}"
    data-studio-pages="{{ implode(' ', $studioPages) }}"
    @class([
        'palette-festival' => $page['component'] === 'Welcome',
        'theme-festival' => $page['component'] === 'kit/Live',
        'theme-studio' => in_array($page['component'], $studioPages, true),
    ])>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        <link rel="icon" href="/favicon.svg" type="image/svg+xml">

        @if(in_array($page['component'], $studioPages, true))
            {{-- Keep public font preloads out of the studio response's Link header. --}}
            <script type="application/json" id="seed-public-fonts">@json((clone app(\Illuminate\Foundation\Vite::class))->fonts()->toHtml())</script>
        @else
            @fonts
        @endif

        @vite(['resources/css/app.css', 'resources/js/app.ts', "resources/js/pages/{$page['component']}.vue"])
        <x-inertia::head>
            <title>{{ config('app.name', 'Laravel') }}</title>
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
    </body>
</html>
