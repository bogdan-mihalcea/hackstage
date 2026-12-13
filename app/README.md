# Seed for iOS

The [repository guide](../docs/guide.md) covers the web studio, the fan workflow, demo access, the JSON API and troubleshooting. Start with [the iOS walkthrough](../docs/guide.md#try-the-ios-app) for a local run with sample media.

## Development

On a Mac with Xcode, an iOS Simulator runtime, CocoaPods and a compatible Node.js version, run these commands from this directory.

```sh
npm ci
npm run typecheck
npx expo run:ios
```

Use Seed's development client for native controls, video and camera support. After the first build, run `npx expo start --dev-client` for JavaScript changes. Rebuild the app for native dependency or config plugin changes.

Select **Folosește datele de probă** to try the local flow. Drag [the four-second test clip](assets/fixtures/fan-clip-sample.mp4) into the simulator to make it available in Photos. Follow [Connect an iPhone](../docs/guide.md#connect-an-iphone) to use the real renderer and [Release rehearsal](../docs/guide.md#release-rehearsal) before a demo.

## Source map

- [Screens and navigation](src/app/) use Expo Router. [Shared controls](src/components/) include SwiftUI components for iOS.
- [Fan media and recovery](src/fan/) covers recording, local history and pending uploads. [The API client](src/api/) separates sample data and server traffic.
- [App configuration](app.json) and [config plugins](plugins/) control the generated native project. Keep credentials and signing files outside version control.
- [Third-party inventory](THIRD_PARTY.md) lists the dependencies and fonts used by the app.
