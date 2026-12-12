# Seed · Third-party software, services and notices

[AI and data disclosures](../README.md#ai-assistance-and-third-party-materials) · [Package inventory](dependencies.csv) · [iOS dependency list](../app/THIRD_PARTY.md)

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
- **AI-assisted design and development**. [The main disclosure](../README.md#what-ai-contributed) maps models, agents and design skills to their tasks. The design skills provided guidance. The team used T3 Code, agent-device, Expo CLI, Apple Xcode, iOS Simulator, CocoaPods, npm, Composer and Git for development and verification.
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
