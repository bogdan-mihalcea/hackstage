# Seed · Third-party software, services and notices

[Seed](../README.md) · [AI and data disclosures](#ai-assistance-and-third-party-materials) · [Package inventory](dependencies.csv) · [iOS dependency list](../app/THIRD_PARTY.md)

## AI assistance and third-party materials

This disclosure covers development, the running prototype and the material used in testing. It accompanies the project description under [HackStage 2026 rules, Article 5.2](https://hackstage.ai/rules).

### What AI contributed

| Tool or workflow | Contribution |
| --- | --- |
| Anthropic Claude Code, including Claude Fable 5.2 and Opus 5.5 | Assisted the team with planning, coordinating development, coding, debugging, reviewing changes and preparing demo materials. |
| OpenAI Codex, including GPT-6 Luna, GPT-6.2 Sol and GPT-6.3 Astra | Assisted with implementation across Laravel, Vue, React Native and TypeScript, tests, privacy reviews, interface copy, simulator checks and documentation. The team used T3 Code for agent coordination, separate checkouts and device testing. |
| Codex image generation | Produced the [festival illustrations and fictional crowd imagery](../web/public/images/landing/) for the website. The [iOS artwork](../app/assets/festival/) reuses those images on the festival home screen, in the music catalog and on the song and invitation screens. Image generation also helped explore icon concepts. The shipped mobile icon uses the [Seed studio mark](../app/assets/brand/seed-icon.svg). |
| Design and engineering skills | The [Apple design skill](https://github.com/dickwu/apple-design-skill) informed the iOS and studio design reviews. Expo skills `expo-native-ui`, `expo-ui`, `expo-design-system`, `expo-router` and `expo-animation` guided native components, navigation, motion and accessibility. These were development guides. |
| [Codex CLI](https://github.com/openai/codex) on the server | The [Codex adapter](../web/app/Ai/Codex/) proposes song fragments and interprets natural-language edit requests. The team tested GPT-6 Luna and GPT-6.2 Sol. The chosen model is configurable. Seed validates the plan, computes timing and renders with FFmpeg. The artist approves the version. |
| [MLX Whisper](https://github.com/ml-explore/mlx-examples/tree/main/whisper) with [Whisper large-v3-turbo](https://huggingface.co/mlx-community/whisper-large-v3-turbo) | Optional local transcription provides words and timing for lyrics. Published lyrics can be compared with the transcription when lookup is enabled. |

The server records `simulat` when rules supply the selection or interpretation. On iOS, the artist screens [label each selection or correction](../app/src/lib/ai-mode.ts) using the reported mode. They show **Codex**, **Claude** or **AI simulat**, with **AI** for an unknown mode. The mobile sample flow uses fixed responses. The player and exported clips carry an AI disclosure. Any clip containing generated imagery should carry the generated-image disclosure, including when a file was manually uploaded.

### Data and media sources

- **Reproducible sample.** The team created fictional song and campaign data, [Romanian timed lyrics](../web/database/demo/lyrics.lrc), [API fixtures](../app/src/fixtures/), [sample audio and video](../app/assets/fixtures/) and abstract festival graphics. [The demo kit generator](../web/app/Kits/SeedDemoKit.php) creates synthetic media with FFmpeg. The fictional festival illustrates a possible integration. No partnership is implied.
- **Artist rehearsal.** Event testing used The Motans’ *Jackpot*, including audio, lyrics and footage from the official music video on YouTube. [LRCLIB](https://lrclib.net/) supplied synchronized lyrics for comparison with the local transcription. Those recordings and lyrics are separate from the fictional sample above. This disclosure gives no permission to reuse them.
- **Fan and campaign data.** Fan recordings come from the camera or a selected file. The optional TikTok integration reads connected-account videos and post metrics. The team tested the integration in the TikTok sandbox. The screenshots use local fixtures. Sample counts do not represent audience results.

## Software and licenses

Seed started with the Laravel blank Vue starter kit (MIT) and the [Expo default template](../app/LICENSE) (MIT). The studio uses Laravel, Inertia, Vue, Tailwind CSS, Vite Plus, Wayfinder, QRCode and GSAP with ScrollTrigger. The media pipeline uses FFmpeg, ffprobe, libx264, PHP GD and FreeType. Optional imports use yt-dlp. The iOS app uses React Native, Expo Router, Expo UI, Expo Camera, Expo Video, Gesture Handler and Reanimated.

## Reading the inventory

[dependencies.csv](dependencies.csv) lists each distinct package and version within a project and ecosystem. The snapshot covers the following sources for the demo build. Counts include development tools, test packages and platform-specific optional packages. Multiple releases of one package can appear. A package can also back several native modules.

| Source | Direct packages | Package/version rows | Evidence |
| --- | ---: | ---: | --- |
| App · npm | 42 | 601 | [Manifest](../app/package.json) and [lockfile](../app/package-lock.json) |
| Web · npm | 23 | 313 | [Manifest](../web/package.json) and [lockfile](../web/package-lock.json) |
| Web · Composer | 15 | 135 | [Manifest](../web/composer.json) and [lockfile](../web/composer.lock). PHP is a platform requirement. |
| iOS · CocoaPods | — | 134 | Local `Podfile.lock` and installed podspecs from the iOS build at `41c5e2f`, grouped by root pod. See the [generated notices](licenses/iOS-acknowledgements.md). |

The scope column identifies direct runtime, development, optional, transitive and native components. The final column reports package metadata. For native wrappers in React Native's prebuilt distribution, the underlying component matters. See [Boost](https://www.boost.org/LICENSE_1_0.txt), [Folly](https://github.com/facebook/folly/blob/main/LICENSE), [double-conversion](https://github.com/google/double-conversion/blob/master/LICENSE) and [glog](https://github.com/google/glog/blob/v0.3.5/COPYING).

Use the license text shipped with each exact version when distributing software. Retain required notices. The snapshot documents the build and should be refreshed after dependencies change. The repository's [Expo template license](../app/LICENSE) covers that starting material. Third-party components retain their own licenses.

## Templates, assets and development tools

- **Laravel blank Vue starter kit** (MIT). The team started from the official Vue starter without authentication. [Composer metadata](../web/composer.json) identifies the template. **create-expo-app** supplied the default mobile starter.
- **Bricolage Grotesque** and **Unbounded**. SIL Open Font License 1.1. [Bricolage notice](../web/resources/fonts/OFL.txt) and [Unbounded notice](licenses/Unbounded-OFL.txt). The Expo npm packages also include MIT-licensed wrappers. The web design uses Bunny Fonts and the system font where configured.
- **GSAP and ScrollTrigger**. Covered by the [GSAP Standard License](https://gsap.com/standard-license/). Review its conditions for the intended distribution.
- **AI-assisted design and development**. [The AI disclosure](#what-ai-contributed) maps models, agents and design skills to their tasks. The design skills provided guidance. The team used T3 Code, agent-device, Expo CLI, Apple Xcode, iOS Simulator, CocoaPods, npm, Composer and Git for development and verification.
- **Serving and access**. Laravel Herd and ngrok supported local development and temporary device testing. A development tunnel is tied to its running host.

## Media tools and external services

| Component | How Seed uses it | Terms or source |
| --- | --- | --- |
| FFmpeg, ffprobe and libx264 | Generate sample media, inspect input, cut footage, combine audio and video, export MP4 and poster frames | [FFmpeg licensing](https://ffmpeg.org/legal.html). Check the actual binary and enabled codecs before redistribution. GPL components such as libx264 affect the build's terms. |
| PHP GD and FreeType | Draw lyric and disclosure overlays | [PHP image functions](https://www.php.net/manual/en/book.image.php) and [FreeType licenses](https://freetype.org/license.html) |
| Python, uv and uvx | Run the optional import and transcription tools | [Python license](https://docs.python.org/3/license.html) and [uv project](https://github.com/astral-sh/uv) |
| MLX Whisper and the MLX conversion of Whisper large-v3-turbo | Transcription and word timing | [MLX implementation](https://github.com/ml-explore/mlx-examples/tree/main/whisper), [model card](https://huggingface.co/mlx-community/whisper-large-v3-turbo), [Whisper](https://github.com/openai/whisper) |
| Codex CLI | Propose edits using the configured server account | [CLI source and license](https://github.com/openai/codex) and the account's service terms |
| yt-dlp | Optional link import on the server | [Project and distribution-specific license information](https://github.com/yt-dlp/yt-dlp#license). Verify permission for the work, the source platform and the intended use before import. |
| LRCLIB | Optional lookup of synchronized lyrics | [API documentation](https://lrclib.net/docs). Lyrics can have separate rights. |
| TikTok Login Kit and Display API | Connect an account, select an existing post and read available metrics | [Developer documentation](https://developers.tiktok.com/doc/display-api-overview/). The user controls publication. |

The linked accounts and external services have their own conditions. A software license does not grant rights to the songs, videos, lyrics or likenesses processed with that software.
