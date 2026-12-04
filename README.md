# EnergyHub21 App Publisher

This repository builds EnergyHub21, a branded Android app based on the [evcc app](https://github.com/evcc-io/app). Fork it to build your own branded Android App Bundle (`.aab`) without maintaining a fork of the evcc app itself.

## Configure your fork

1. **Fork this repository on GitHub.**
2. **Set your app and Expo project identity.** Create or select an EAS project in your own Expo account or organization. In [`eas.json`](eas.json), replace the EnergyHub21 values under `build.production.env`:

   | Variable | Value for your fork |
   | --- | --- |
   | `EVCC_APP_CUSTOM_NAME` | App name shown to users |
   | `EVCC_APP_CUSTOM_EXPO_OWNER` | Expo account or organization that owns the project |
   | `EVCC_APP_CUSTOM_EXPO_SLUG` | Slug of that Expo project |
   | `EVCC_APP_CUSTOM_EAS_PROJECT_ID` | Project ID (UUID) from that project's settings |
   | `EVCC_APP_CUSTOM_ANDROID_PACKAGE` | Your Android application ID, such as `com.example.charging`; for an existing Play app, use its exact package name |

3. **Replace the app branding.** Add your own icons, splash images, onboarding SVG, favicon, and fonts to [`custom-assets/app/`](custom-assets/app/). Update their paths in `build.production.env` or remove overrides you don't need to use the evcc defaults. Paths start with `../custom-assets/app/` because Expo runs from the separate `app/` checkout. Set `EVCC_APP_CUSTOM_SPLASH_BACKGROUND_COLOR_LIGHT` and `EVCC_APP_CUSTOM_SPLASH_BACKGROUND_COLOR_DARK` to `#RRGGBB` values to change the app's launch screen background. This app branding does not change the evcc web UI.
4. **Give GitHub Actions access to your Expo project.** In the Expo organization that owns the project, create a robot with the **Developer** role and generate an access token. In your GitHub fork, add it as a repository secret named `EXPO_TOKEN` under **Settings → Secrets and variables → Actions → New repository secret**. Secrets are not copied when you fork a repository.
5. **Set up Android signing in EAS.** Configure a [keystore](https://docs.expo.dev/app-signing/managed-credentials/) for your project and application ID before running the non-interactive workflow. For an existing Google Play app, use its current upload key.

## Build Android

Push the configuration to the default branch of your fork. Open **Actions → Android release build → Run workflow**, then follow the EAS build link in the job log. Download the signed `.aab` from EAS once the build succeeds. The GitHub job only queues the build; it does not upload it to Google Play. The workflow does not build iOS, so the iOS bundle identifier and Apple Team ID are not needed for this setup.

For a separate iOS build, set `EVCC_APP_CUSTOM_IOS_APP_GROUP` in `eas.json` to an App Group registered to your Apple Developer team. Assign it to the app and its `.widget` App ID, then use provisioning profiles that include it. Use an app revision that supports this override; upstream evcc defaults to `group.io.evcc.app`.

## Generate store screenshots

Open **Actions → Store screenshots → Run workflow**. Every run builds the branded Android app once with the same `EVCC_APP_CUSTOM_*` settings and `custom-assets/app/` as the release build. Two Android emulators on Linux capture the screenshots, and Appshots renders all five store formats. The iOS formats use Android captures, not native iOS captures. If [`custom-assets/evcc/start-evcc.sh`](custom-assets/evcc/start-evcc.sh) exists, each capture job sources its environment variables and starts an isolated evcc instance in demo mode. The jobs do not seed charging sessions or energy history; populated charts depend on the installed evcc release. Without `start-evcc.sh`, screenshots use `demo.evcc.io`.

Appshots uses `EVCC_APP_CUSTOM_THEME_PRIMARY_LIGHT` as the light layout background with dark text. Dark layouts use `EVCC_APP_CUSTOM_THEME_PRIMARY_DARK` for the title, white for the subtitle, and `EVCC_APP_CUSTOM_SPLASH_BACKGROUND_COLOR_DARK` for the background if set. Without a custom primary color for a mode, that layout keeps the evcc colors.

To customize screenshot titles and subtitles on both platforms, put the `.ttf` or `.otf` files of one font family in [`custom-assets/screenshots/fonts/`](custom-assets/screenshots/fonts/). Appshots uses that family without relying on fonts preinstalled on the runner. EnergyHub21 includes Roboto Bold and Medium with their license. Remove the folder to use the default Appshots typography. This does not change fonts inside the app or evcc WebView.

Download the rendered artifacts from the completed run. Each contains seven German images in `de/` and seven English images in `en/`.

| Android capture | Rendered artifacts |
| --- | --- |
| Phone (portrait) | `android-store-screenshot-phone-5`, `ios-store-screenshots-iphone-6.3` |
| 10-inch tablet (landscape) | `android-store-screenshot-tablet-7`, `android-store-screenshot-tablet-10`, `ios-store-screenshots-ipad-13` |

## Update the evcc app version

You can keep the existing app revision for your first build. To upgrade, change `ref` in the **Check out evcc app** step of [`.github/workflows/build.yml`](.github/workflows/build.yml) to the full commit SHA of an `evcc-io/app` revision that supports the overrides in your profile. Keep `build.production.node` in `eas.json` aligned with `.node-version` at that revision.

MIT applies to the publisher configuration and documentation, not the EnergyHub21 artwork. Roboto fonts retain their [own license](custom-assets/app/fonts/LICENSE).
