# EnergyHub21 App Publisher

EnergyHub21 is a branded version of the [evcc app](https://github.com/evcc-io/app) for Android and iOS. Fork this repository to build and publish your own version without maintaining a separate fork of the app.

[Set up your fork](#set-up-your-fork) · [Build and submit](#build-and-submit) · [Store screenshots](#store-screenshots) · [Scheduled releases](#scheduled-releases)

## Set up your fork

Enable GitHub Actions in your fork and select or create an Expo Application Services (EAS) project. The workflow runs without prompts, so set up signing for each target platform before your first build.

### Connect GitHub Actions to Expo

Replace the EnergyHub21 values in [`eas.json`](eas.json) under `build.production.env`.

| Variable | Value |
| --- | --- |
| `EVCC_APP_CUSTOM_NAME` | App name users see on their device |
| `EVCC_APP_CUSTOM_EXPO_OWNER` | Expo account or organization that owns the project |
| `EVCC_APP_CUSTOM_EXPO_SLUG` | Project slug in Expo |
| `EVCC_APP_CUSTOM_EAS_PROJECT_ID` | Project ID (UUID) from the Expo project settings |

Each fork needs its own `EXPO_TOKEN` because GitHub does not copy repository secrets.

1. Generate an Expo access token. For an organization, use a robot with the **Developer** role.
2. In your fork, go to **Settings → Secrets and variables → Actions → New repository secret** and save the token as `EXPO_TOKEN`.

### Android signing

Set `EVCC_APP_CUSTOM_ANDROID_PACKAGE` in `build.production.env` to your application ID, such as `com.example.charging`. Configure a [keystore in EAS](https://docs.expo.dev/app-signing/managed-credentials/) for that ID. For an existing Google Play app, reuse its exact package name and current upload key.

### iOS signing

1. Set `EVCC_APP_CUSTOM_IOS_BUNDLE_IDENTIFIER`, `EVCC_APP_CUSTOM_IOS_APPLE_TEAM_ID` and `EVCC_APP_CUSTOM_IOS_APP_GROUP` in `build.production.env`.
2. Register the App Group with your Apple Developer team. Assign it to both the app and its `.widget` extension, then include it in both provisioning profiles.
3. For submission, set `submit.production.ios.ascAppId` in `eas.json` to the numeric Apple ID of your App Store Connect listing.

### Add your branding

Replace the icons, splash images, onboarding SVG, favicon and fonts in [`custom-assets/app/`](custom-assets/app/). Update the paths in `build.production.env` or remove individual overrides to use evcc defaults. Paths start with `../custom-assets/app/` because Expo runs from the `app/` checkout.

- Set `EVCC_APP_CUSTOM_SPLASH_BACKGROUND_COLOR_LIGHT` and `EVCC_APP_CUSTOM_SPLASH_BACKGROUND_COLOR_DARK` to `#RRGGBB` colors.
- Set `EVCC_APP_CUSTOM_SPLASH_IMAGE_WIDTH` to a positive integer string such as `"200"` for both themes. Omit it for Expo's default width of `100`.

These settings apply to the app. [Customize the evcc web UI](#customize-the-screenshots) separately for store screenshots.

## Build and submit

The [Release build workflow](.github/workflows/build.yml) uses the [latest stable evcc app release](https://github.com/evcc-io/app/releases/latest) and the Node.js version specified in that release.

1. Push your changes to the default branch of your fork.
2. Open **Actions → Release build → Run workflow**.
3. Choose `android` (default), `ios` or `all` under `platform`. For a first build, leave `auto_submit` and `upload_screenshots` unchecked.
4. Select **Run workflow** and follow the EAS link in the job log.

With `auto_submit` off, the job finishes as soon as EAS queues the build. Check the build status in EAS. For Android, download the signed App Bundle (`.aab`) there once the build succeeds.

### Submit to the stores

Configure submission credentials in EAS for each selected store before enabling `auto_submit`.

- **Google Play** — EAS requests a **full rollout** on the `production` track. Grant the [Google service account](https://docs.expo.dev/submit/android/) permission to release to production. If managed publishing is enabled, publish approved changes in Play Console.
- **App Store Connect** — [EAS Submit](https://docs.expo.dev/submit/ios/) uploads the build for TestFlight. To publish it, select the build in App Store Connect, add release notes and submit the version for App Review.

With `auto_submit` enabled, the workflow waits for EAS to finish each submission. To update store screenshots in the same run, configure the [screenshot credentials](#upload-screenshots) and enable `upload_screenshots` as well. The screenshot workflow runs once, after all selected platforms succeed.

<details>
<summary>Who receives the TestFlight build?</summary>

Existing TestFlight groups keep their distribution settings. If there are no groups, Expo tries to create an internal `Team (Expo)` group with access to all builds and invite the admins.

</details>

## Store screenshots

Open **Actions → Store screenshots → Run workflow**. Leave `upload_to` set to `none` to preview the images without changing either store listing.

Download the `store-screenshots` artifact from the workflow run. Each device size has six JPGs in English (`en-US`) and six in German (`de-DE`).

| Store | Device folders |
| --- | --- |
| Google Play (`android`) | `phoneScreenshots`, `sevenInchScreenshots`, `tenInchScreenshots` |
| App Store (`ios`) | `phoneMediumScreenshots`, `phoneScreenshots`, `tenInchScreenshots` |

### Upload screenshots

Add the following GitHub Actions **repository secrets** for the stores you use. These credentials are separate from the submission credentials stored in EAS.

| Store | Secret | Required contents and permissions |
| --- | --- | --- |
| Google Play | `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` | [Service account JSON](https://docs.fastlane.tools/actions/supply/#setup) with **Manage store presence** permission for the app |
| App Store Connect | `APP_STORE_CONNECT_API_KEY_JSON` | [Fastlane API key JSON](https://docs.fastlane.tools/app-store-connect-api/#using-fastlane-api-key-json-file) with `key_id`, `issuer_id` and the `.p8` contents in `key`. The key must allow creating and updating app versions. |

Run **Store screenshots** with `upload_to` set to `android`, `ios` or `all`. The workflow saves the artifact first. The [upload script](scripts/upload-store-screenshots.sh) then reads the app identifiers from `eas.json` and uses Fastlane to upload only the screenshots.

- **Google Play** uses `de-DE` and `en-US`. For a British English listing, set the Actions repository **variable** `GOOGLE_PLAY_ENGLISH_LOCALE` to `en-GB`.
- **App Store Connect** replaces the `de-DE` and `en-US` screenshots on the editable version. Fastlane creates or updates that version using the latest stable evcc version number, even for manual uploads.

### Customize the screenshots

| Element | Where to change it |
| --- | --- |
| Light background | `EVCC_APP_CUSTOM_THEME_PRIMARY_LIGHT` in `eas.json` |
| Dark theme title | `EVCC_APP_CUSTOM_THEME_PRIMARY_DARK` in `eas.json` |
| Dark background | `EVCC_APP_CUSTOM_SPLASH_BACKGROUND_COLOR_DARK` in `eas.json` |
| Caption fonts | Replace the files in [`custom-assets/screenshots/fonts/`](custom-assets/screenshots/fonts/) with one `*-Bold.ttf` and one `*-Medium.ttf` file (or `.otf` equivalents). |
| Demo branding | Set the CSS and logo paths, brand name and contact details in [`start-evcc.sh`](custom-assets/evcc/start-evcc.sh). |
| English and German demo labels | Edit [`demo-names.json`](custom-assets/evcc/demo-names.json). |

To show a different installation, add `demo.yaml` and an optional SQLite backup named `demo.db` to [`custom-assets/evcc/`](custom-assets/evcc/). Include a charging plan, forecast, battery, energy history and charging sessions that match the date in the app's `scripts/store-screenshots/slides.mts`. Omit stored network settings so the demo can use port `7170`.

The [screenshot workflow](.github/workflows/screenshots.yml) runs Playwright on macOS and pins the evcc app revision independently of release builds. When updating its `ref`, choose a revision that supports `EVCC_SCREENSHOTS_PUBLISHER`.

## Scheduled releases

**Daily checks are paused.** To resume them at 04:17 UTC, uncomment the `schedule` block in [`build.yml`](.github/workflows/build.yml). Configure signing, submission and screenshot credentials for both platforms first.

The workflow compares the latest stable evcc version with the highest `evcc-build/<version>` tag in your fork, falling back to `1.7.3` if no tag exists. For a newer release, it tags the publisher commit, builds and submits the app for both platforms, then uploads screenshots to both stores.

If a build, submission or screenshot upload fails, select **Re-run failed jobs** on the original run. The next daily check skips that version because the workflow creates the tag before EAS starts.

## License

The [MIT license](LICENSE) covers the publisher configuration and documentation. EnergyHub21 artwork is excluded. The Roboto fonts retain their [Apache 2.0 license](custom-assets/app/fonts/LICENSE).
