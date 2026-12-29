# Releasing Specter

## Test builds

Open **Actions → Release → Run workflow** and choose at least one target. Download the installers from the run’s artifacts. Manual runs never publish a release.

## Publish

Push a version tag such as `v0.1.0` to build all five targets. The tag must match the versions in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`. A tag like `v0.2.0-beta.1` creates a prerelease.

The first release uses [the installation notes](body.md). For later releases, add a short list under `## Unreleased` in [the changelog](CHANGELOG.md). Commit your changes and sync `main` with `origin/main`.

Use `bun run release 0.1.0 --dry-run` to preview the first release without changing files or Git. Remove `--dry-run` to publish. The helper tags the current commit if the first version already matches. For a version bump, it updates the version files and Cargo lockfile, dates any pending notes, commits the changes, creates the tag and pushes both together. Use `--no-push` to keep the commit and tag local.

GitHub Actions publishes seven installers and `SHA256SUMS` after all builds succeed. Mac debug symbols stay in the workflow artifacts. Specter has no in-app updater.

## Optional configuration

The default destination is this repository. To publish elsewhere, set the Actions variable `SPECTER_RELEASE_REPO` to `owner/repo` and the secret `SPECTER_RELEASE_TOKEN` to a token with **Contents** read and write access to that repository. The destination needs an initial commit.

Without Apple credentials, macOS builds use ad-hoc signing and Gatekeeper may block them. Configure these Actions secrets for distribution.

- Set `MACOS_CERTIFICATE` to a base64-encoded Developer ID Application certificate (.p12) and `MACOS_CERTIFICATE_PASSWORD` to its password. Optionally set `MACOS_SIGNING_IDENTITY` to select a certificate and `MACOS_PROVISIONING_PROFILE` to a base64-encoded provisioning profile.
- For notarization, also set `APPLE_NOTARIZATION_KEY` to the raw App Store Connect .p8 key, plus `APPLE_NOTARIZATION_KEY_ID`, `APPLE_NOTARIZATION_ISSUER_ID` and `APPLE_NOTARIZATION_TEAM` (the Apple team ID).
