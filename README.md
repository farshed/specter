# Specter

Specter is a desktop browser built with Tauri 2. It asks the operating system to block screen capture for the main window and sign-in popups. Capture protection depends on the OS and recording tool.

## Browsing

Start typing on a new tab to search or open a URL. Use the icon beside the search box to switch between Google, DuckDuckGo and Brave Search. The choice also applies to the address bar.

Click the star in the address bar to save a page to your start screen. Right-click a shortcut to edit or remove it. **Customize** changes the background and toggles shortcuts.

Drag tabs to reorder them. Middle-click a tab to close it. Use the tab switcher at the top right to find a page by title or address.

- Cmd/Ctrl+L selects the address bar.
- Cmd/Ctrl+T opens a tab. Cmd/Ctrl+W closes it.
- Cmd/Ctrl+Shift+A searches open tabs.
- Cmd/Ctrl+1 through 9 selects a tab by position.
- Ctrl+Tab and Ctrl+Shift+Tab cycle through tabs.
- Cmd/Ctrl+R reloads the page. Cmd/Ctrl+[ and Cmd/Ctrl+] go back and forward.
- Cmd/Ctrl+Shift+W closes the window.

## Privacy

Address suggestions use the current session by default. **Privacy** lets you save up to 600 addresses across restarts or clear saved and in-memory suggestions. Addresses saved by earlier versions stay on disk until you clear them.

Shortcuts and preferences are stored locally. Websites can still store cookies and site data. Clearing address history leaves those and downloaded files in place.

## Development

Install Bun, Rust and the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```sh
bun install
bun run dev
```

Use `bun test` and `cargo test --manifest-path src-tauri/Cargo.toml` for unit tests. Run `bun run build` to produce a release bundle.

See [Releasing Specter](.github/release/RELEASING.md) for manual builds, version tags and optional macOS signing.

The local toolbar in `ui/` uses plain HTML, CSS and JavaScript. It fills the window for the start page and dialogs. Each website runs in a separate native webview. Rust manages tab order, focus, window layout and keyboard shortcuts in `src-tauri/src/main.rs`. The `tabs-changed` event keeps the toolbar in sync.

## Artwork

The start page loads [the Alpine wallpaper](ui/alpine.png) and [icons](ui/icons.svg) locally.

<details>
<summary>Alpine wallpaper prompt for the built-in image generator</summary>

Wide 2048x1152 desktop wallpaper, full bleed original illustration. A hushed, starry alpine wilderness at night in a restrained inky indigo and dusty lavender palette. Atmospheric, art-directed, detailed graphic landscape print with a very fine screen printed grain, soft light and smooth gradients. Lots of deep midnight negative space. Upper 65 percent is vast dark ink navy sky with sparse tiny stars and two very faint fine shooting stars. A small luminous pale ivory crescent moon with a very subtle halo at 82% width and 23% height. Lower third is an expansive valley of receding layers of rugged mountain ridges, jagged peaks on the far left and right, delicate violet moonlight grazing the facets, distant periwinkle glow in the mist between the mountains, still lake reflecting the light at bottom center, richly detailed near-black silhouettes of pine trees framing both lower corners. Strong depth, elegant, a little magical. Keep the central half quiet, dark and open all the way down to 68% height to accommodate foreground content later. No buildings, people, lettering, logos, borders, UI or text anywhere.

</details>

Run `bun generate-icon.js` to rebuild the app icon and all platform sizes from the ghost in `ui/icons.svg`.
