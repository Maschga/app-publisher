# EnergyHub21 App Publisher

This repository builds EnergyHub21, a branded Android and iOS app based on the [evcc app](https://github.com/evcc-io/app). Fork it to build your own branded app without maintaining a fork of the evcc app itself.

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

   To resize the splash logo in both light and dark mode, set `EVCC_APP_CUSTOM_SPLASH_IMAGE_WIDTH` to a positive integer as a string in `build.production.env`. Omit the setting for Expo's default of `100`.

4. **Give GitHub Actions access to your Expo project.** In the Expo organization that owns the project, create a robot with the **Developer** role and generate an access token. In your GitHub fork, add it as a repository secret named `EXPO_TOKEN` under **Settings → Secrets and variables → Actions → New repository secret**. Secrets are not copied when you fork a repository.
5. **Set up Android signing in EAS.** Configure a [keystore](https://docs.expo.dev/app-signing/managed-credentials/) for your project and application ID before running the non-interactive workflow. For an existing Google Play app, use its current upload key.

## Build a release

Push the configuration to the default branch of your fork. Open **Actions → Release build → Run workflow**, choose Android, iOS or both, and follow the EAS build link in the job log. For Android, download the signed `.aab` from EAS once the build succeeds. Enable `auto_submit` when you want EAS to submit the build using your store credentials.

Enable `upload_screenshots` to run the same screenshot workflow for the selected platforms after the builds succeed. With `auto_submit` enabled, the upload also waits for the EAS submissions to finish. Set up the [store upload credentials](#upload-screenshots-from-the-workflow) and prepare an editable iOS version for App Store screenshots.

For iOS, set your bundle identifier, Apple Team ID and `EVCC_APP_CUSTOM_IOS_APP_GROUP` in `eas.json`. Register the App Group with your Apple Developer team, assign it to the app and its `.widget` App ID, and use provisioning profiles that include it. Set `submit.production.ios.ascAppId` for submission to your App Store Connect listing.

## Generate store screenshots

Open **Actions → Store screenshots → Run workflow**. The job runs evcc's Playwright capture and render commands on macOS and uploads a `store-screenshots` artifact. It contains six JPGs each for English (`en-US`) and German (`de-DE`) in these store folders.

| Store | Screenshot folders |
| --- | --- |
| Google Play (`android`) | `phoneScreenshots`, `sevenInchScreenshots`, `tenInchScreenshots` |
| App Store (`ios`) | `phoneMediumScreenshots`, `phoneScreenshots`, `tenInchScreenshots` |

### Upload screenshots from the workflow

Choose `upload_to` when you run **Store screenshots**. `none` is the default and produces the artifact for manual review. Choose `android` for Google Play, `ios` for App Store Connect, or `all` for both. Every run makes the artifact available before starting any store upload. Fastlane reads the destination app IDs from `build.production.env` in `eas.json` and uploads the screenshots without submitting a build.

Add the credentials for your selected store under **Settings → Secrets and variables → Actions → New repository secret**.

- **Google Play** uses `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` containing the service account JSON. Grant the account **Manage store presence** for your Android app in Play Console. The job sends German as `de-DE` and English as `en-US` by default. Set the Actions repository variable `GOOGLE_PLAY_ENGLISH_LOCALE` to `en-GB` if your listing uses British English. [Fastlane Google Play setup](https://docs.fastlane.tools/actions/supply/#setup)
- **App Store Connect** uses `APP_STORE_CONNECT_API_KEY_JSON` containing `key_id`, `issuer_id`, and the `.p8` contents in `key`. The key needs permission to update the app. Prepare an editable iOS version in App Store Connect before running the job. The job replaces the screenshot sets for `de-DE` and `en-US` in that version. Submit the version for review separately in App Store Connect. [Fastlane API key format](https://docs.fastlane.tools/app-store-connect-api/#using-fastlane-api-key-json-file)

### Brand the images and customize the demo

- Render uses `EVCC_APP_CUSTOM_THEME_PRIMARY_LIGHT` for the light background, `EVCC_APP_CUSTOM_THEME_PRIMARY_DARK` for the dark title, and `EVCC_APP_CUSTOM_SPLASH_BACKGROUND_COLOR_DARK` for the dark background. Set them in `eas.json`. A `*-Bold.ttf` and `*-Medium.ttf` pair (or `.otf`) in [`custom-assets/screenshots/fonts/`](custom-assets/screenshots/fonts/) sets the caption font.
- [`custom-assets/evcc/start-evcc.sh`](custom-assets/evcc/start-evcc.sh) exports the demo's web UI branding, including custom CSS and logos. [`demo-names.json`](custom-assets/evcc/demo-names.json) maps demo labels to customized English and German strings.
- To capture a different simulated evcc installation, add `custom-assets/evcc/demo.yaml` and, optionally, a SQLite backup named `demo.db` beside it. Include a charging plan, forecast, battery, and session and energy history that match the pinned date in the app's `scripts/store-screenshots/slides.mts`. Omit stored network settings so the capture can use port 7170.

### Generate locally

On a Mac with Google Chrome and evcc installed, check out the app revision from `screenshots.yml` and run these commands from its root. Use the Node version in the app's `.node-version`.

```bash
export EVCC_SCREENSHOTS_PUBLISHER=/absolute/path/to/app-publisher
export EVCC_BIN="$(command -v evcc)"
branding="$EVCC_SCREENSHOTS_PUBLISHER/custom-assets/evcc/start-evcc.sh"
if [[ -f "$branding" ]]; then
  source "$branding"
fi
npm ci
npm run screenshots:capture
npm run screenshots:render
```

The publisher checkout gets raw captures in `screenshots/raw` and store images in `screenshots/metadata`.

## Update the evcc app version

You can keep the existing app revision for your first build. To upgrade, change `ref` in the **Check out evcc app** step of [`.github/workflows/build.yml`](.github/workflows/build.yml) to the full commit SHA of an `evcc-io/app` revision that supports the overrides in your profile. Keep `build.production.node` in `eas.json` aligned with `.node-version` at that revision.

The [screenshots workflow](.github/workflows/screenshots.yml) pins the app revision separately. Update it to a revision that supports `EVCC_SCREENSHOTS_PUBLISHER` when upgrading the screenshot scripts.

MIT applies to the publisher configuration and documentation, not the EnergyHub21 artwork. Roboto fonts retain their [own license](custom-assets/app/fonts/LICENSE).
