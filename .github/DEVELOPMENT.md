# Developing Specter

Specter uses Tauri 2. Follow the [build instructions](../README.md#build-from-source) to get started.

Use `bun test` and `cargo test --manifest-path src-tauri/Cargo.toml` for unit tests.

See [Releasing Specter](release/RELEASING.md) for manual builds, version tags and optional macOS signing.

The local toolbar in `ui/` uses plain HTML, CSS and JavaScript. It fills the window for the start page and dialogs. Each website runs in a separate native webview. Rust manages tab order, focus, window layout and keyboard shortcuts in `src-tauri/src/main.rs`. The `tabs-changed` event keeps the toolbar in sync.

## Artwork

The start page loads [the Alpine wallpaper](../ui/alpine.png) and [icons](../ui/icons.svg) locally.

<details>
<summary>Alpine wallpaper prompt for the built-in image generator</summary>

Wide 2048x1152 desktop wallpaper, full bleed original illustration. A hushed, starry alpine wilderness at night in a restrained inky indigo and dusty lavender palette. Atmospheric, art-directed, detailed graphic landscape print with a very fine screen printed grain, soft light and smooth gradients. Lots of deep midnight negative space. Upper 65 percent is vast dark ink navy sky with sparse tiny stars and two very faint fine shooting stars. A small luminous pale ivory crescent moon with a very subtle halo at 82% width and 23% height. Lower third is an expansive valley of receding layers of rugged mountain ridges, jagged peaks on the far left and right, delicate violet moonlight grazing the facets, distant periwinkle glow in the mist between the mountains, still lake reflecting the light at bottom center, richly detailed near-black silhouettes of pine trees framing both lower corners. Strong depth, elegant, a little magical. Keep the central half quiet, dark and open all the way down to 68% height to accommodate foreground content later. No buildings, people, lettering, logos, borders, UI or text anywhere.

</details>

Run `bun generate-icon.js` to rebuild the app icon and all platform sizes from the ghost in `ui/icons.svg`.
