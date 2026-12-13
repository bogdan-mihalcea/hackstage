# Seed · HackStage 2026

Seed turns a song into a short video that fans can make their own. An artist picks a cut, asks for changes in everyday language and approves a version. A fan scans its QR code, films a few seconds with the lyrics on screen and saves a finished vertical MP4. An optional campaign lets the fan enter a published post for a prize.

The live demo uses the **web studio for the artist** and the **iOS app for the fan**. The app also includes artist screens, and the same invitation opens in a browser. The interface is in Romanian. This guide keeps the on-screen labels in Romanian so you can follow along.

[Screenshots](#see-seed-in-action) · [Try the iOS app](#try-the-ios-app) · [Run the studio](#run-the-studio) · [Connect an iPhone](#connect-an-iphone) · [Architecture](#architecture) · [API](#api) · [Configuration](#configuration-reference) · [Checks](#checks) · [Troubleshooting](#troubleshooting)

## See Seed in action

<!-- PRESENTATION_VIDEO · Insert the approved YouTube watch link here once the recording is cleared for publication. -->
**[Walk through the demo](#walk-through-the-demo)** · [AI and source disclosures](#ai-assistance-and-third-party-materials) · [Submission notes](docs/hackstage-submission.md)

### Web studio · Artist and label

| 1 · Review the label dashboard | 2 · Explore the song |
| --- | --- |
| [![Label dashboard with Mira de Hârtie, her active kit and the festival campaign](docs/screenshots/studio-dashboard.png)](docs/screenshots/studio-dashboard.png) | [![Song timeline showing the verse and chorus selected for six edits of Drumul de hârtie](docs/screenshots/studio-song.png)](docs/screenshots/studio-song.png) |

| 3 · Compare edits and approve a version | 4 · Share the invitation |
| --- | --- |
| [![Three vertical edits with the approved second version and a summary of the lyric and shot changes](docs/screenshots/studio-edits.png)](docs/screenshots/studio-edits.png) | [![Festival poster for Drumul de hârtie with an example QR code](docs/screenshots/studio-qr.png)](docs/screenshots/studio-qr.png) |

These Chrome screenshots follow the fictional song *Drumul de hârtie* through a local studio run. **AI simulat** means rules selected the excerpts and interpreted the edit request. FFmpeg rendered the clips using AI-generated festival artwork. The QR code points to `seed.example`. For a live scan, [connect an iPhone](#connect-an-iphone) and use the code from your own studio.

### iOS app · Fan

| 1 · Discover | 2 · Pick a song | 3 · Follow the words | 4 · Save the edit | 5 · Enter |
| --- | --- | --- | --- | --- |
| [![Festival home with the countdown and new music](docs/screenshots/festival.png)](docs/screenshots/festival.png) | [![Drumul de hârtie poster with audio preview, filming prompt and prize](docs/screenshots/song.png)](docs/screenshots/song.png) | [![Waiting preview with the current lyric highlighted](docs/screenshots/lyrics.png)](docs/screenshots/lyrics.png) | [![Finished clip with AI disclosure, prize and save actions](docs/screenshots/result.png)](docs/screenshots/result.png) | [![Contest sheet above the paused clip](docs/screenshots/contest.png)](docs/screenshots/contest.png) |

These are unedited screenshots of the iOS Release build on an iPhone 17e simulator. **Date de probă** means sample data. The festival, artist and campaign are fictional. The festival artwork is AI-generated. The color bars come from the [four-second test clip](app/assets/fixtures/fan-clip-sample.mp4). Select any screen to see it at full size.

## Choose a starting point

| What you want to try | What you need | What you can verify |
| --- | --- | --- |
| [Explore the iPhone experience](#try-the-ios-app) | A Mac, Xcode and the app | Local sample data, capture or selection, player, Photos, history and a simulated entry |
| [Render a clip locally](#run-the-studio) | PHP, Node.js, SQLite, FFmpeg and the web project | The browser invitation, real files, the queue and the video renderer |
| [Run the complete workflow](#connect-an-iphone) | Both projects, an HTTPS origin reachable by the phone and demo access | Approval, QR handoff, upload, rendering, private playback and saving |
| [Work on campaign reporting](#campaigns-and-measurement) | The web project and a campaign | Entries, moderation and the difference between app events and measured post metrics |

A **kit** is the invitation attached to one approved version. It bundles a music excerpt, timed lyrics, a filming prompt, a reference clip and capture limits. The QR code encodes the kit address. Each fan makes a separate clip from that kit.

## Try the iOS app

Use a Mac with Xcode, an iOS Simulator runtime, CocoaPods and npm. Node.js **22.18+ on the 22.x line** or **24.11+ on the 24.x line** satisfies the engine requirements of both projects. The [iOS project](app/README.md) uses Expo SDK 58, React Native 0.88, Expo Router and TypeScript. The iOS app is the supported mobile target.

From the repository root, build the project's own development client.

```sh
cd app
npm ci
npm run typecheck
npx expo run:ios
```

The first build generates the native project and starts Metro. For a later JavaScript-only session, run `npx expo start --dev-client` from `app/` and open the installed Seed client. Metro normally listens on port 8081. The native modules in this project require the development build.

1. Choose **Folosește datele de probă** on the access screen. If you already see the festival, open **Setări demo** and enable the same switch. The **Date de probă** badge identifies the local data source.
2. In **NEW MUSIC**, open **Drumul de hârtie**. On a simulator, **SCAN QR → Alege o piesă** also opens the song list. Tap play to hear the excerpt. Choose **Fă-ți clipul** to stop the preview and open the [invitation](docs/screenshots/invitation.png).
3. On the simulator, drag [the sample MP4](app/assets/fixtures/fan-clip-sample.mp4) from Finder into the simulator to add it to Photos. Tap **Alege o filmare**, then **Alege din Poze** on the [recording selection screen](docs/screenshots/recording.png). Pick the sample, [preview it with the song](docs/screenshots/preview.png) and tap **Vezi clipul de probă**. On a physical phone, record a vertical shot for the duration shown on the invitation. Try the evening sky or city lights on the way to a concert. Keep people out of the frame.
4. Watch the reveal, save the clip with **Salvează în Poze** and reopen it from **MY CLIPS**. Open **Intră în concurs** to see the prize and the entry flow.

Sample mode uses [local responses](app/src/fixtures/) and [bundled media](app/assets/fixtures/). It simulates the processing steps and plays a fixed result. The selected footage can appear in the waiting preview. To see the finished edit of your own footage, [connect to the server](#connect-an-iphone). Saving in sample mode still adds a real file to Photos.

### Physical device and release builds

With a trusted iPhone connected, select a signing team for the generated iOS project in Xcode. Use a valid bundle identifier for that team. From `app/`, replace `<device-udid>` with the target device identifier.

```sh
npx expo run:ios --device "<device-udid>"
```

For a standalone rehearsal, build the **Release** configuration of the `Seed` scheme in Xcode or use `npx expo run:ios --configuration Release --device "<device-udid>"`. Launch the installed build with Metro stopped. Server mode still needs network access.

The camera and QR scanner need camera permission. The simulator offers a Photos picker for footage. Allow adding to Photos when saving. The final soundtrack comes from the kit. Test the timing of the words, audio interruptions and capture haptics on a physical iPhone.

The generated `app/ios/` directory stays outside version control. [App configuration](app/app.json) and [config plugins](app/plugins/) define the native setup. Rebuild after changing native dependencies, the icon or the launch screen. Preserve local signing settings before regenerating an existing native project. [The launch plugin](app/plugins/withFestivalLaunch.js) creates the black launch screen and centered Seed mark.

## Run the studio

The web project contains the Laravel 13 backend, an Inertia 3 and Vue 3 studio, Tailwind CSS 4 styles, the mobile JSON API, the browser kit and the video jobs. Frontend scripts use Vite Plus.

### Prerequisites

| Dependency | Use |
| --- | --- |
| PHP 8.4.1+ on a compatible 8.x release and Composer 2 | The application declares PHP `^8.3`. The locked development suite includes Pest 5 and PHPUnit 13, which require a newer runtime. |
| PDO SQLite, fileinfo, GD with FreeType, mbstring and XML support | Local database, upload validation, text rendering and tests. Run `composer check-platform-reqs` after installation for the complete extension check. |
| Node.js and npm | Use the same Node line as the app. Each project has its own lockfile. |
| `ffmpeg` and `ffprobe` | Audio extraction, media inspection, video encoding and poster generation. Install a build with the `libx264` and AAC encoders. |

### First installation

Run these commands in a **fresh local checkout**. If the project already has an application key or a database, keep them. The steps below create a key only when creating the local environment file.

```sh
cd web
composer install
composer check-platform-reqs
if [ ! -f .env ]; then
  cp .env.example .env
  php artisan key:generate
fi
touch database/database.sqlite
```

Configure the local Laravel environment in `web/`. Use `APP_URL=http://127.0.0.1:8000` for the local-only example, `DB_CONNECTION=sqlite` and `QUEUE_CONNECTION=database`. Leave `DB_DATABASE` unset to use Laravel's default SQLite path, or set it to the absolute path of the file above. Keep the environment file private.

```sh
php artisan migrate
npm ci
npm run build
php artisan seed:demo-campaign
```

The campaign command prepares the synthetic `demoKit001` invitation if needed and creates a prize campaign. Running it again can reopen an expired demo campaign. For just the invitation, run `php artisan seed:demo-kit`. To exercise the artist workflow too, run `php artisan seed:demo-song` with the worker running. The loader can generate placeholder audio when local demo material is absent.

The [Composer setup script](web/composer.json) is a shortcut for a new environment. It generates an application key on every run. Use the individual steps above for an existing installation.

### Start the processes

Run each long-lived process in a separate terminal, from `web/`.

| Process | Command | When to run it |
| --- | --- | --- |
| Laravel HTTP server | `php artisan serve --host=127.0.0.1 --port=8000` | Local studio and API. A configured Laravel Herd site can also serve the project. |
| Queue worker | `php artisan queue:work --queue=priority,default --tries=1 --timeout=900` | Keep running while preparing songs or rendering clips. |
| Frontend dev server | `npm run dev` | For live changes to Vue or CSS. The built assets are sufficient for a rehearsal. |
| Scheduler | `php artisan schedule:work` | Runs `seed:track-posts` every five minutes. Check credentials and external service access before enabling it. |

Open the [local studio](http://127.0.0.1:8000/studio) or the [synthetic browser invitation](http://127.0.0.1:8000/k/demoKit001?e=qr). The [campaigns page](http://127.0.0.1:8000/campaigns) lists campaigns. A quick check from a separate terminal should return JSON with `ok` set to `true`.

```sh
curl -fsS http://127.0.0.1:8000/api/ping
```

The ping checks the HTTP process. To check the video toolchain independently, run this from `web/`.

```sh
ffmpeg -version
ffprobe -version
php artisan kits:render-test ../app/assets/fixtures/fan-clip-sample.mp4
```

The render command prints the MP4 and poster paths, duration and elapsed render time. Its output lives under `web/storage/app/kits/fan-clips/`. A successful direct render still leaves queue processing and phone access to be checked.

## Connect an iPhone

A local HTTP URL works for the browser example. An iPhone needs a reachable HTTPS address. On the phone, `127.0.0.1` points to the phone itself.

1. Serve the Laravel application through an HTTPS host or protected development tunnel. Configure the demo's HTTP Basic access at the gateway. Forward the intended host, scheme and authorization information to Laravel.
2. Set `APP_URL` and `SEED_PUBLIC_URL` to the same external origin, including any nonstandard port. Enter the matching origin in the appropriate `SERVERS` entry in [app/src/config.ts](app/src/config.ts). Use the origin only, without `/api` or a kit path.
3. Run `php artisan config:clear` and `php artisan queue:restart` from `web/`. Restart a manually launched worker after it exits. For a tunnel rehearsal, stop the frontend development server and run `npm run build` so the phone can load the compiled assets.
4. Reload the development client or rebuild the installed Release app after changing its bundled configuration. Open **Setări demo → Server și acces** and choose **Principal** or **Rezervă**. Switch off sample data and enter the demo credentials on the device.
5. Check the connection in Settings. Scan the current kit QR code in Seed. Verify that the reference video and audio both load, then make and save a new clip.

The scanner accepts HTTPS kit links on the selected origin, with a path of the form `/k/{token}`. The query `?e=qr` records QR attribution. A different host, port or protocol can break scanning or signed media delivery. Generate a fresh invitation link after changing the public origin.

> Keep the gateway private. In [Viewer](web/app/Access/Viewer.php), an empty `SEED_TEAM_USERS` list gives every visitor team visibility. Configure the team usernames before sharing access. `SEED_LOCAL_IS_TEAM` controls the special case for direct local requests. These settings determine visibility inside Seed. The gateway authenticates the visitor.

## Walk through the demo

### Artist

1. Open `/studio`, select a demo song or add audio and visual material you have permission to use. Check the timed lyrics. The song page is `/songs/{song}`.
2. Generate a **lot**, the set of candidate edits for that song. Play a version and check the excerpt, framing and lyric timing.
3. Ask for a change in Romanian, such as **„Mută versurile mai sus”**. Read **Ce am înțeles** to see how Seed interpreted it, then inspect the new version before approving.
4. Approve the version you want fans to use. In **Kit de fan**, select **Mărește codul QR** to display the [invitation poster](docs/screenshots/studio-qr.png). Add a campaign if the invitation should carry a prize. The artist pages are also available on iOS under **Setări demo → Ecranele artistului (rezervă)**.

### Fan

1. On an iPhone, tap **SCAN QR** and frame the code inside the green corners. The flashlight button is in the top right. You can also pick a song from the festival home screen. On the song page you can play the excerpt and share the invitation. Sample mode shares only the song title and artist. The invitation shows the filming prompt, time limit and any prize. The artist’s video appears when available.
2. The [audio player](app/src/components/SongPreview.tsx) shows playback progress and time remaining on the song page, on sample invitations and when choosing footage. The app [reuses the downloaded excerpt](app/src/fan/kit-audio.ts) for recording. Playback pauses when you leave the screen or open the camera or Photos. Tap the red button to start the three-second countdown. Follow the highlighted words above the button. The ring shows recording progress. Tap the square to stop early or let the timer finish, then review the footage before uploading.
3. While the server renders, the app shows a local preview. A newly finished clip plays once. The integrated player has a SwiftUI seek bar, mute and fullscreen controls. Drag down to leave fullscreen at the same playback position.
4. **Intră în concurs** shows the prize alongside the primary actions. Open it before or after saving. Drag the sheet up for more room or down to return to the paused clip. An existing entry shows its code and status.
5. **Salvează în Poze** creates a copy in Photos. The round share button opens the iOS share sheet. **Gata** leaves the result. In **MY CLIPS**, tap a thumbnail for the player, press and hold for the menu, or swipe left to open or refilm. Reopening from history starts paused. Refilming goes through the invitation so an unfinished upload can be recovered.

Without the app, open the same `/k/{token}` link in a browser and select a video file. The [browser kit](web/resources/js/pages/kit/Show.vue) uses the same server renderer.

### Campaigns and measurement

An organizer can inspect entries on `/campaigns/{id}`, reject entries, select winners or close the campaign. The [browser and campaign routes](web/routes/kits-web.php) also expose the kit's live view at `/kits/{token}/live`. A fan's permission to display a clip on the live wall is a separate choice.

| Event | What it establishes |
| --- | --- |
| Kit opened | Someone reached an invitation through the recorded entry point. |
| Upload accepted | The server received the recording and assigned work. Rendering can still fail. |
| Clip saved | The app reported a successful save to Photos. |
| Share action | The app handed the file to the share flow. Publication remains unconfirmed. |
| Contest entry | A post URL or a selected video was submitted. The entry has its own moderation status. |
| Post metrics | Only values returned by the connected service are measurements. Check the timestamp and keep missing values distinct from zero. |

Creating and saving a clip works without TikTok. **A real contest entry requires a connected TikTok account**, even when pasting a public post URL. Configure the registered callback and server-side credentials before testing OAuth. The fan can select a video or paste a supported link from that account. A real post is published by the fan outside Seed. Sample videos, sample entries and sample metrics are for rehearsal.

## Architecture

| Area | Main implementation | Responsibility |
| --- | --- | --- |
| Web surfaces | [Vue pages](web/resources/js/pages/), [studio queries](web/app/Studio/), [web routes](web/routes/web.php) | Label dashboard, artist roster, studio, song and version screens |
| Song preparation | [Songs](web/app/Songs/), [lyrics](web/app/Lyrics/), [jobs](web/app/Jobs/) | Audio and footage ingestion, lyric preparation, candidate batches and version rendering |
| Edit decisions | [AI adapters](web/app/Ai/), [corrections](web/app/Corrections/), [video](web/app/Video/) | Choose material, interpret edits, validate plans and render versions |
| Fan workflow | [Kits](web/app/Kits/), [fan renderer](web/app/Kits/Render/), [kit pages](web/resources/js/pages/kit/) | Invitations, upload validation, rendering, private media and live display |
| Campaigns | [Campaigns](web/app/Campaigns/), [tracking](web/app/Tracking/) | Entries, moderation, TikTok connections and post snapshots |
| iOS navigation | [Routes](app/src/app/), [festival shell](app/src/host/), [theme](app/src/theme.ts) | Native tabs and stacks, access, artist and fan screens, Festival colors and typography |
| iOS media | [Player](app/src/components/ClipPlayer.tsx), [playback controls](app/src/components/ClipPlayback.tsx), [fan modules](app/src/fan/) | Playback, word timing, recording recovery, downloads, history and reset |
| Data boundary | [API client](app/src/api/), [types](app/src/api/types.ts), [migrations](web/database/migrations/) | HTTP transport, local sample responses, server selection, data shapes and schema |

### From a song to a reusable invitation

A song is prepared with lyrics and available footage. Batch generation selects excerpts and builds edit plans. The server validates choices and computes timing before FFmpeg runs. The model can choose content and interpret a correction. The application owns the media references and rendering commands. Rule-based selection and interpretation are recorded as `simulat` when used.

A correction creates a new version that the artist can review. Approval ties a kit to a specific version. Fan uploads use that kit's music and timing with the fan's own footage. This keeps the artist's version independent of subsequent fan renders.

### Rendering and recovery

- The worker checks `priority` before `default`. A worker listening only to `default` can leave fan uploads waiting indefinitely. For the database queue, keep `DB_QUEUE_RETRY_AFTER` above the worker timeout. The configured default is 960 seconds.
- The upload carries a UUID `request_id`. Retrying an uncertain submission with the same identifier allows the server to recognize it. After a confirmed render error, a fresh render request can reuse the local recording with a new identifier.
- The fan clip moves from `in_coada` to `randare` and then to `gata` or `eroare`. The app polls for status and downloads the finished file. A temporary status failure is different from a failed render.
- [Pending footage](app/src/fan/pending-clip.ts) is tracked per kit and data source. If an upload is interrupted, reopen the same invitation on the same server before filming again. If demo access expires, sign in again first.

## API

The [artist API](web/routes/api.php) and [kit API](web/routes/kits.php) are mounted under `/api`. The following table uses paths relative to that prefix. [The shared contract](plan/03-date-si-fluxuri.md) and [TypeScript definitions](app/src/api/types.ts) cover the full request and response shapes.

| Method and path | Purpose |
| --- | --- |
| `GET /ping` | Check access and server time. |
| `GET /songs`, `GET /songs/{id}/lot` | List songs and read a batch with its variants and versions. |
| `POST /songs/{id}/generate` | Request batch generation. |
| `POST /variants/{id}/correct`, `POST /variants/{id}/approve` | Interpret an edit or approve a version. |
| `GET /campaigns` | Load campaigns for the festival experience. |
| `POST /k/{token}/open` | Register a visit and return the kit, media, timed lyrics, capture limits and optional campaign. |
| `GET /k/{token}/audio`, `GET /k/{token}/clip`, `GET /k/{token}/poster` | Retrieve the invitation's reference material. |
| `POST /k/{token}/fan-clips` | Submit a multipart recording. Use the returned `fan_clip_id` to follow the render. |
| `GET /fan-clips/{fanClip}` | Read status, warnings, signed media URLs, consent and any entry for the current fan. |
| `GET /fan-clips/{fanClip}/video`, `GET /fan-clips/{fanClip}/poster` | Fetch private media using the signed URLs from the response. |
| `PUT /fan-clips/{fanClip}/consent` | Set or withdraw live display permission. |
| `POST /fan-clips/{fanClip}/saved`, `POST /k/{token}/share` | Report the app's save and share events. |
| `POST /fan-clips/{fanClip}/tiktok/connect`, `GET /fan-clips/{fanClip}/tiktok/videos`, `DELETE /fan-clips/{fanClip}/tiktok` | Begin authorization, list videos or disconnect. |
| `POST /fan-clips/{id}/entry` | Submit a `video_id` or `post_url` for an open campaign. |

A fan upload contains `video` (MP4 or MOV), `duration_ms`, `audio_offset_ms`, `source` (`camera` or `fisier`) and `request_id` (UUID). The server checks the file with ffprobe, requires a video stream and at least three seconds of footage, and limits the file to 150 MiB. Use the kit's `limits` for the actual capture window. Leave room for multipart overhead in the proxy and PHP request limits.

### Private media and reset

- Demo access and fan identity serve different purposes. The app keeps demo credentials in SecureStore per server. Changing the server clears the open access forms. Fan requests send `X-Fan-Key`. A kit token identifies the invitation. Private video and poster requests also need the owning fan's key and a valid signed URL.
- Use [the HTTP client](app/src/api/http.ts) to attach headers only to the selected origin. Treat signed links as transient. Keep credentials, authorization headers, fan keys, OAuth tokens and signing material out of source control, screenshots and logs.
- [Clip history](app/src/fan/clip-history.ts) holds up to 20 recent entries per fan, source and origin. The list fetches authorized posters without caching private thumbnails on disk. Reopening checks the clip again. The app also rechecks a ready clip when you return from the contest or bring the result back to the foreground. An explicit 403 or 404 from the clip status endpoint removes the player and its actions. Save important files to Photos for a separate copy.
- **Resetează demo-ul** asks for confirmation and removes local fan identity, history, pending recordings, cached media and remembered kits. This can prevent reopening older private clips. Copies already saved in Photos, server records, the server selection and saved demo access remain. Review [the reset implementation](app/src/fan/demo-reset.ts) before using it on a shared rehearsal device.
- If a test database is rebuilt and identifiers are reused, save anything you need first and reset that test device's demo state before another run. An old kit token and a reused numeric clip ID may otherwise refer to different material.

## Configuration reference

Keep service credentials in the server environment. The phone needs a server address and the access information entered by the operator. Local sample mode works without external accounts.

| Settings | Effect |
| --- | --- |
| `APP_URL`, `SEED_PUBLIC_URL` | Laravel links, kit addresses and QR handoff. Keep the public origin consistent across HTTP requests and workers. |
| `SEED_TEAM_USERS`, `SEED_LOCAL_IS_TEAM` | Visibility rules for the studio and team-only material. |
| `QUEUE_CONNECTION`, `DB_QUEUE_RETRY_AFTER` | Queue backend and job redelivery timing. |
| `SEED_FFMPEG`, `SEED_FFPROBE`, `SEED_EXTRA_PATH` | Executables and search path for the Seed media tools. |
| `FFMPEG_BINARY`, `FFPROBE_BINARY`, `FFMPEG_TIMEOUT`, `VIDEO_STILL_MOTION` | Video renderer binaries, timeout and still-image motion. Check both media configurations if CLI and worker results differ. |
| `SEED_AI_DRIVER`, `SEED_AI_MODE` | The driver selects the implementation. The mode records how a successful selection or correction was produced. The Codex adapter requires a configured server-side CLI. |
| `SEED_WHISPER`, `SEED_LYRICS_LOOKUP` | Optional transcription and lyrics lookup. Local MLX transcription needs a compatible Mac, `uvx` and the model. |
| `SEED_LINK_IMPORT`, `SEED_IMPORT_AS_STAGE` | Optional import by link and visibility of the resulting material. Check the worker's `uvx`, Node and FFmpeg paths. |
| `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_REDIRECT_URI` | Server-side TikTok authorization. Register the HTTPS callback ending in `/tiktok/callback` for the intended host. |

See [Seed configuration](web/config/seed.php), [video configuration](web/config/video.php), [queue configuration](web/config/queue.php), [TikTok configuration](web/config/tiktok.php) and [the scheduled commands](web/routes/console.php). Restart long-running processes after changing configuration.

## Checks

Run commands from the directory in the first column. Use a disposable local environment for tests and synthetic or cleared media for rehearsals.

| Directory | Command | Coverage |
| --- | --- | --- |
| `app/` | `npm run typecheck` | TypeScript project, including the native component variants |
| `web/` | `php artisan test` | Laravel feature and unit tests |
| `web/` | `php artisan test --filter=FanClipsTest` | Focused fan upload and private media checks |
| `web/` | `npm run types:check` | Vue and TypeScript types |
| `web/` | `npm run check` | Frontend checks through Vite Plus |
| `web/` | `composer test` | Clears cached configuration, checks Pint formatting, runs PHPStan and executes the PHP suite |
| `web/` | `composer ci:check` | Frontend checks and the Composer test script |
| `web/` | `npm run build` | Production frontend assets |
| Repository root | `git diff --check` | Whitespace errors in unstaged changes |

### Release rehearsal

- [ ] Start both the HTTP process and the queue worker. Confirm the intended server in Settings and make sure the sample badge is absent for a live run.
- [ ] Generate a batch, request a correction, inspect **Ce am înțeles**, approve the right version and scan its QR code on the phone.
- [ ] Start the artist's clip and proceed to recording. Check that the reference audio stops, the current word is highlighted and recording feedback is perceptible without shaking the shot.
- [ ] Make a new clip. Check one-time autoplay, the AI disclosure, mute, scrubbing, fullscreen dismissal and the prize above the save and share actions.
- [ ] Open and expand the contest sheet, then dismiss it. Confirm the video stays paused. Save the MP4 and play it from Photos.
- [ ] Relaunch the app. Reopen a history thumbnail, return by gesture, inspect the long-press menu and swipe actions, then check that refilming returns to the correct invitation.
- [ ] On a test server, interrupt a status request and test recovery. Check access expiry with a pending recording, then sign in again and reopen the same kit.
- [ ] Test with larger text, Reduce Motion and Reduce Transparency. Verify the smallest supported screen and a physical camera before a live demo.

## Troubleshooting

| Symptom | First checks |
| --- | --- |
| The studio opens but a job stays in `in_coada` | Confirm the web process and worker share a database and queue backend. Check both queue names, `php artisan queue:failed` and the worker log. |
| A render works in a terminal but fails in a worker | Check the worker user's PATH, FFmpeg and ffprobe binaries, GD FreeType support, font files, write access to storage and available disk space. Restart the worker after config changes. |
| The tunnel shows a blank or unstyled page | Stop the frontend dev server and rebuild assets. Check for an outdated Vite hot-file reference and verify the phone can reach the public origin. |
| A QR code is rejected | Compare the HTTPS origin, server picker, kit path and QR token. Check which server created the kit. |
| Access fails or a poster disappears | A 401 calls for renewed demo access. For a signed URL failure, check the host, scheme and clock, then reopen the clip to obtain current media URLs. Keep the original fan identity. |
| Upload fails before rendering | Confirm MP4 or MOV, duration, available storage, PHP `upload_max_filesize` and `post_max_size`, and gateway request limits. |
| Every result looks like the same four-second color bars | The sample data source is active. Switch to the server for a render of the submitted footage. |
| A clip is missing from history | Check the selected server, source and fan identity. A reset removes local history. Check Photos for a previously saved copy. |
| The contest action is missing | Check whether the invitation has an active campaign with entries open, or an existing entry. A real submission also requires a connected account. |
| Photos saving was denied | Allow Seed to add photos in iOS Settings, then retry from the result. |
| TypeScript rejects a route that exists under `app/src/app/` | Start `npx expo start --dev-client` from `app/` to refresh Expo Router’s generated route types. Rerun `npm run typecheck` once Metro has started. |
| A native control or app icon looks out of date | Rebuild the native client after dependency or launch-asset changes. Confirm that the installed app uses the intended build and Metro port. |

## AI assistance and third-party materials

This disclosure covers development, the running prototype and the material used in testing. It accompanies the project description under [HackStage 2026 rules, Article 5.2](https://hackstage.ai/rules).

### What AI contributed

| Tool or workflow | Contribution |
| --- | --- |
| Anthropic Claude Code, including Claude Fable 5.2 and Opus 5.5 | Assisted the team with planning, coordinating development, coding, debugging, reviewing changes and preparing demo materials. |
| OpenAI Codex, including GPT-6 Luna, GPT-6.2 Sol and GPT-6.3 Astra | Assisted with implementation across Laravel, Vue, React Native and TypeScript, tests, privacy reviews, interface copy, simulator checks and documentation. The team used T3 Code for agent coordination, separate checkouts and device testing. |
| Codex image generation | Produced the [festival illustrations and fictional crowd imagery](web/public/images/landing/) for the website. The [iOS artwork](app/assets/festival/) reuses those images on the festival home screen, in the music catalog and on the song and invitation screens. Image generation also helped explore icon concepts. The shipped mobile icon uses the [Seed studio mark](app/assets/brand/seed-icon.svg). |
| Design and engineering skills | The [Apple design skill](https://github.com/dickwu/apple-design-skill) informed the iOS and studio design reviews. Expo skills `expo-native-ui`, `expo-ui`, `expo-design-system`, `expo-router` and `expo-animation` guided native components, navigation, motion and accessibility. These were development guides. |
| [Codex CLI](https://github.com/openai/codex) on the server | The [Codex adapter](web/app/Ai/Codex/) proposes song fragments and interprets natural-language edit requests. The team tested GPT-6 Luna and GPT-6.2 Sol. The chosen model is configurable. Seed validates the plan, computes timing and renders with FFmpeg. The artist approves the version. |
| [MLX Whisper](https://github.com/ml-explore/mlx-examples/tree/main/whisper) with [Whisper large-v3-turbo](https://huggingface.co/mlx-community/whisper-large-v3-turbo) | Optional local transcription provides words and timing for lyrics. Published lyrics can be compared with the transcription when lookup is enabled. |

The server records `simulat` when rules supply the selection or interpretation. On iOS, the artist screens [label each selection or correction](app/src/lib/ai-mode.ts) using the reported mode. They show **Codex**, **Claude** or **AI simulat**, with **AI** for an unknown mode. The mobile sample flow uses fixed responses. The player and exported clips carry an AI disclosure. Any clip containing generated imagery should carry the generated-image disclosure, including when a file was manually uploaded.

### Data and media sources

- **Reproducible sample.** The team created fictional song and campaign data, [Romanian timed lyrics](web/database/demo/lyrics.lrc), [API fixtures](app/src/fixtures/), [sample audio and video](app/assets/fixtures/) and abstract festival graphics. [The demo kit generator](web/app/Kits/SeedDemoKit.php) creates synthetic media with FFmpeg. The fictional festival illustrates a possible integration. No partnership is implied.
- **Artist rehearsal.** Event testing used The Motans’ *Jackpot*, including audio, lyrics and footage from the official music video on YouTube. [LRCLIB](https://lrclib.net/) supplied synchronized lyrics for comparison with the local transcription. Those recordings and lyrics are separate from the fictional sample above. This disclosure gives no permission to reuse them.
- **Fan and campaign data.** Fan recordings come from the camera or a selected file. The optional TikTok integration reads connected-account videos and post metrics. The team tested the integration in the TikTok sandbox. The screenshots use local fixtures. Sample counts do not represent audience results.

### Software and licenses

Seed started with the Laravel blank Vue starter kit (MIT) and the [Expo default template](app/LICENSE) (MIT). The studio uses Laravel, Inertia, Vue, Tailwind CSS, Vite Plus, Wayfinder, QRCode and GSAP with ScrollTrigger. The media pipeline uses FFmpeg, ffprobe, libx264, PHP GD and FreeType. Optional imports use yt-dlp. The iOS app uses React Native, Expo Router, Expo UI, Expo Camera, Expo Video, Gesture Handler and Reanimated.

- [Complete dependency inventory](docs/dependencies.csv) lists resolved package names, versions, scope and license metadata for both npm projects, Composer and the iOS build. [Third-party notes](docs/third-party.md) explain the inventory and the additional media tools, services and licenses. GSAP has [its own terms](https://gsap.com/standard-license/).
- [Mobile dependencies](app/THIRD_PARTY.md) and [CocoaPods notices](docs/licenses/iOS-acknowledgements.md) cover the native client. [Bricolage Grotesque](web/resources/fonts/OFL.txt) and [Unbounded](docs/licenses/Unbounded-OFL.txt) use the SIL Open Font License 1.1.
- The [submission notes](docs/hackstage-submission.md) include a short project description, the link and access checks, and the distinction between event material and a recording cleared for publication.

## Project notes

The planning documents are in Romanian. [Product scope](plan/01-ce-construim.md), [screens](plan/02-ecrane.md), [data and flows](plan/03-date-si-fluxuri.md), [lyrics](plan/04-versuri.md), [video](plan/05-video.md), [AI](plan/06-ai.md) and [mobile design](plan/10-aplicatia-mobila.md) explain the intended behavior. For rehearsal, see [the demo guide](plan/08-demo-si-pitch.md), [preparation notes](plan/09-capcane-si-pregatire.md) and the [mobile](plan/status-app.md) and [web](plan/status-web.md) status logs. Some planning documents include stretch goals. Check the current implementation and tests when deciding what to demonstrate.

Before contributing, read [AGENTS.md](AGENTS.md) and the [project rules](plan/README.md). Coordinate API changes across both projects. Keep generated native folders and local media out of commits. Use short imperative commit subjects in English.

Use media you have permission to process and share. Keep AI assistance visible on each clip, including fullscreen playback and the exported video. Use synthetic data for AI tests and avoid generating the voice or likeness of a real person.

The mobile project's [license file](app/LICENSE) and [third-party inventory](app/THIRD_PARTY.md) document its starting point and dependencies. See the [app lockfile](app/package-lock.json), [web frontend lockfile](web/package-lock.json) and [Composer lockfile](web/composer.lock) for resolved versions. Review dependency and media licenses before redistributing a build.
