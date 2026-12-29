# Specter

Specter is a desktop browser that helps keep your tabs and sign-in windows out of screenshots and screen recordings.

Screen protection is on by default on macOS and Windows. Some tools can still capture the window, so test your setup before sharing sensitive information. Screen protection is unavailable on Linux.

## Get started

[Download Specter](https://github.com/farshed/specter/releases) for your computer.

- **Mac** · Choose `aarch64` for Apple Silicon or `x86_64` for Intel. Open the disk image and drag Specter into Applications.
- **Windows** · Run the `.exe` installer.
- **Linux** · Install the `.deb` on Debian or Ubuntu, or make the `.AppImage` executable and open it.

Open a new tab and start typing to search or visit a website. Click the icon beside the search box to choose Google, DuckDuckGo or Brave Search. Your choice also applies to the address bar.

## Make it yours

- Click the **star** in the address bar to add a site to your start page. Right-click a shortcut to edit or remove it.
- Click **Customize** on a new tab to change the background or hide shortcuts.
- Drag tabs to reorder them. To find an open page, click the overlapping squares at the top right and type part of its title or address.

## What Specter remembers

By default, Specter forgets the addresses it uses for suggestions when you quit. To keep suggestions across restarts, open **Privacy** and turn on **Save history between sessions**.

Turning this setting off leaves previously saved addresses on your computer. Choose **Privacy → Clear address history** to remove them, including addresses saved by older versions of Specter.

Clearing address history keeps your shortcuts, settings, downloads, cookies and other site data. You may still be signed in to websites.

## Keyboard shortcuts

Use Command on Mac and Ctrl on Windows or Linux.

- **Cmd/Ctrl + L** selects the address bar.
- **Cmd/Ctrl + T** opens a new tab.
- **Cmd/Ctrl + W** closes the current tab.
- **Cmd/Ctrl + Shift + A** searches open tabs.
- **Cmd/Ctrl + 1–9** jumps to a tab by position.
- **Cmd/Ctrl + R** reloads the page.
- **Cmd/Ctrl + [** goes back. **Cmd/Ctrl + ]** goes forward.
- **Cmd/Ctrl + Shift + W** closes the window.

On all platforms, use **Ctrl + Tab** for the next tab and **Ctrl + Shift + Tab** for the previous one.

## Build from source

Install [Bun](https://bun.sh/), [Rust](https://rustup.rs/) and the [Tauri prerequisites for your operating system](https://v2.tauri.app/start/prerequisites/). From the project folder, run

```sh
bun install
bun run build
```

You’ll find the installer in `src-tauri/target/release/bundle/`.

To run Specter locally without building an installer, use `bun run dev`. See the [developer guide](.github/DEVELOPMENT.md) for tests and release instructions.
