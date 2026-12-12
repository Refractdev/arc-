# arc for iOS

Native SwiftUI app. The web app in `../` is the specification and stays untouched.

## Requirements

- Xcode 26 (iOS 26 SDK) on macOS, or the GitHub Actions workflow in `.github/workflows/ios.yml`.

## Build locally

```sh
brew install xcodegen
cd ios
xcodegen generate
open Arc.xcodeproj
```

## Build the unsigned IPA in CI

Push to any branch touching `ios/` or run the **iOS** workflow manually.
The `arc-unsigned-ipa` artifact contains `Payload/arc.app`. SideStore signs it on the phone.

## Assets

The icon and launch logo are generated from the brand geometry:

```sh
python3 ios/Tools/make_assets.py
```

## Scope

- Bundle id `dev.refract.arc`, display name `arc`, dark only, portrait only.
- No entitlements, no push, no iCloud, no App Groups, no Associated Domains.
- Target iOS 26.0.
