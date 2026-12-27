# App Store Connect Metadata

## Basic
- App Name: Rainbow Weight Log
- Subtitle: Local-first weight tracking
- Primary Category: Health & Fitness
- Secondary Category: Lifestyle
- Content Rights: No third-party protected content
- Age Rating: 4+
- SKU: rainbow-weight-log-ios

## Promotional Text
Track weight with photo, voice, or manual entry while keeping your personal data on this device.

## Description
Rainbow Weight Log is a local-first weight tracker designed for simple daily use.

Record weight manually, by voice, or by loading a scale photo. The app shows BMI and trend history as wellness reference information, with clear non-medical messaging.

Local data includes nickname, height, age, gender, weight, measurement date, creation time, optional body fat percentage, BMI, notes and tags, entry method, photo filename, goal, language, theme, chart style and reminder preferences. Users can export data to a destination they select. Backups do not include the photo or audio. Records are stored locally on the device and are not uploaded to external servers by the current build.

The app is planned as a free release. The current build includes only a placeholder for future ad placement and does not include an ad SDK or tracking.

## Keywords
weight,bmi,health,tracker,wellness,local,privacy,scale

## Review Notes
- The app is intended for wellness and self-management only.
- BMI and charts are reference information and are not presented as medical diagnosis or treatment.
- Photo, camera, microphone, and speech recognition permissions are used only to help the user input weight.
- The current build stores profile and weight records locally on the device and does not send them to external servers.
- The current build does not include advertising SDKs or ATT tracking.

## App Privacy Answers To Prepare
- Data collection by developer: No, for the current build
- Tracking: No
- Health or fitness claims: Wellness reference only, not medical diagnosis
- User content handling: Photo and voice are used only for input assistance and are not uploaded

## URLs
- Support URL: https://toukanno.github.io/weight-rainbow/docs/support.html
- Privacy Policy URL: https://toukanno.github.io/weight-rainbow/docs/privacy-policy.html
- Marketing URL: (optional, omit if you do not have a product site yet)

## URL notes
- Both pages live in the `docs/` directory and are served by GitHub Pages from the repository root (main branch, folder: /), so the canonical URLs include `/docs/`
- Root-level `privacy-policy.html` / `support.html` are redirect stubs to the canonical `/docs/` URLs, kept so previously registered URLs keep working once Pages redeploys
- Support URL explains how users contact you and where release notes or help live
- Privacy Policy URL is public, stable, and explicitly states that data is stored locally on device

## Review information to prepare
- Contact first name / last name
- Contact email and phone number
- Demo account: not required for the current local-only build
- Notes for App Review:
  - The app is a local-first wellness tracker, not a medical device
  - BMI and charts are reference information only
  - Camera, photo library, microphone, and speech recognition permissions are used only to help enter weight records
  - The current build stores data on device and does not upload user data to external servers
  - No ad SDK, ATT prompt, or tracking is included in this build

## Remaining fill-ins before submission
- GitHub Pages is enabled from the repository root (Settings > Pages > main branch, / folder); do not switch it to /docs or the canonical URLs above will break
- Confirm the Support URL and Privacy Policy URL are accessible
- Confirm whether you want to provide a Marketing URL
- Confirm the final app name shown in App Store Connect matches the localized display name strategy
