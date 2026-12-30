#!/usr/bin/env bash
set -euo pipefail

app_id() {
  node -e '
    const key = process.argv[1];
    const value = require("./eas.json").build?.production?.env?.[key];
    if (typeof value !== "string" || !value.trim()) {
      console.error(`Set ${key} in build.production.env in eas.json`);
      process.exit(1);
    }
    console.log(value);
  ' "$1"
}

staging=$(mktemp -d)
trap 'rm -rf -- "$staging"' EXIT
metadata=screenshots/metadata

case "${1:-}" in
  android)
    : "${SUPPLY_JSON_KEY_DATA:?Set the GOOGLE_PLAY_SERVICE_ACCOUNT_JSON repository secret}"
    english_locale=${GOOGLE_PLAY_ENGLISH_LOCALE:-en-US}
    case "$english_locale" in
      en-US | en-GB) ;;
      *) echo 'GOOGLE_PLAY_ENGLISH_LOCALE must be en-US or en-GB' >&2; exit 1 ;;
    esac

    package=$(app_id EVCC_APP_CUSTOM_ANDROID_PACKAGE)
    mkdir "$staging/android"
    cp -R "$metadata/android/de-DE" "$staging/android/de-DE"
    cp -R "$metadata/android/en-US" "$staging/android/$english_locale"

    fastlane supply \
      --package_name "$package" \
      --metadata_path "$staging/android" \
      --skip_upload_apk \
      --skip_upload_aab \
      --skip_upload_changelogs \
      --skip_upload_metadata \
      --skip_upload_images \
      --sync_image_upload
    ;;

  ios)
    : "${APP_STORE_CONNECT_API_KEY_JSON:?Set the APP_STORE_CONNECT_API_KEY_JSON repository secret}"
    bundle=$(app_id EVCC_APP_CUSTOM_IOS_BUNDLE_IDENTIFIER)
    tag=$(gh api repos/evcc-io/app/releases/latest --jq .tag_name)
    version=${tag#v}
    if [[ ! "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
      echo "Unexpected release tag: $tag" >&2
      exit 1
    fi
    key="$staging/app-store-connect.json"
    (umask 077; printf '%s\n' "$APP_STORE_CONNECT_API_KEY_JSON" > "$key")

    for locale in de-DE en-US; do
      mkdir -p "$staging/ios/$locale"
      for screenshot_set in phoneMediumScreenshots phoneScreenshots tenInchScreenshots; do
        for image in "$metadata/ios/$locale/images/$screenshot_set"/*.jpg; do
          cp "$image" "$staging/ios/$locale/$screenshot_set-${image##*/}"
        done
      done
    done

    fastlane deliver \
      --app_identifier "$bundle" \
      --platform ios \
      --api_key_path "$key" \
      --screenshots_path "$staging/ios" \
      --metadata_path "$staging/metadata" \
      --skip_binary_upload \
      --skip_metadata \
      --app_version "$version" \
      --overwrite_screenshots \
      --run_precheck_before_submit false \
      --submit_for_review false \
      --force
    ;;

  *)
    echo 'Usage: upload-store-screenshots.sh android|ios' >&2
    exit 2
    ;;
esac
