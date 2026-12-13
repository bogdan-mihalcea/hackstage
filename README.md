# Seed · HackStage 2026

**[Open the live demo](https://reboot-antitoxic-tux.ngrok-free.dev)** &nbsp;·&nbsp; **[Watch the final presentation on YouTube](https://www.youtube.com/watch?v=UBAPkL17WGw)**

Seed turns one song into AI-generated, artist-approved vertical clips. Each approved cut becomes a **fan kit** that a festival, label or brand can embed in its app with a single link.

Fans film a few seconds, get their own clip with studio audio and synced lyrics, then post it on TikTok to enter a prize campaign. Seed checks each post against the fan’s connected account and ranks eligible entries by the views TikTok reports.

<p align="center">
  <a href="docs/screenshots/studio-edits.png"><img src="docs/screenshots/studio-edits.png" width="58%" alt="Artist comparing three edits in Seed Studio, with the second version of the first cut approved"></a>
  <a href="docs/screenshots/festival.png"><img src="docs/screenshots/festival.png" width="19%" alt="Festival app home on iPhone with a QR scanner and new music"></a>
  <a href="docs/screenshots/invitation.png"><img src="docs/screenshots/invitation.png" width="19%" alt="Fan invitation with the song preview, filming prompt and prize"></a>
</p>

*Studio and iPhone screenshots use sample data and AI-generated festival artwork.*

[All screenshots](docs/guide.md#see-seed-in-action) · [Demo walkthrough](docs/guide.md#walk-through-the-demo) · [Run locally](docs/guide.md#choose-a-starting-point)

## Tech stack

| Component | Technology |
| --- | --- |
| [Web studio and API](web/) | Laravel, SQLite, Inertia, Vue, Tailwind CSS, TypeScript |
| [iOS app](app/) | React Native, Expo, TypeScript |
| Video rendering | FFmpeg, ffprobe, libx264 |
| Campaigns | TikTok Login Kit and Display API |

## AI and data sources

**Codex** proposes edits and interprets artist feedback. **MLX Whisper** transcribes lyrics and timestamps words.

We used Claude Code and Codex for planning, design, coding, tests and documentation. Codex generated the festival artwork. [Tools, skills and contributions](docs/third-party.md#what-ai-contributed)

The demo uses fictional campaigns, synthetic media and team-written lyrics. Tests also used The Motans’ *Jackpot*, LRCLIB lyrics and TikTok sandbox data. [Data and media sources](docs/third-party.md#data-and-media-sources)

## Open-source software and licenses

The Laravel Vue and Expo starters use MIT licenses. [Bricolage Grotesque](web/resources/fonts/OFL.txt) and [Unbounded](docs/licenses/Unbounded-OFL.txt) use OFL 1.1. GSAP has its own [Standard License](https://gsap.com/standard-license/).

[Packages and licenses](docs/dependencies.csv) · [Third-party notices](docs/third-party.md) · [iOS acknowledgements](docs/licenses/iOS-acknowledgements.md)
