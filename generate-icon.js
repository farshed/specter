import { copyFileSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { $ } from "bun";

const icons = readFileSync("ui/icons.svg", "utf8");
const ghost = icons.match(/<symbol id="ghost"[^>]*>\s*<path [^>]*\bd="([^"]+)"/)?.[1];
if (!ghost) throw new Error("Missing Specter ghost in ui/icons.svg");

const defs = `
  <defs>
    <linearGradient id="night" x2=".3" y2="1">
      <stop stop-color="#45416d"/>
      <stop offset=".45" stop-color="#22213f"/>
      <stop offset="1" stop-color="#111126"/>
    </linearGradient>
    <radialGradient id="glow" cx=".68" cy="1.15" r=".9">
      <stop stop-color="#7961d7"/>
      <stop offset=".52" stop-color="#554194" stop-opacity=".55"/>
      <stop offset="1" stop-color="#302763" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="rim" x2=".3" y2="1">
      <stop stop-color="#dad4ff" stop-opacity=".65"/>
      <stop offset=".5" stop-color="#8274b8" stop-opacity=".12"/>
      <stop offset="1" stop-color="#afa0ff" stop-opacity=".45"/>
    </linearGradient>
    <linearGradient id="pearl" x1=".25" x2=".6" y2="1">
      <stop stop-color="#fff"/>
      <stop offset=".45" stop-color="#e5deff"/>
      <stop offset=".82" stop-color="#c1b1ff"/>
      <stop offset="1" stop-color="#a08bfa"/>
    </linearGradient>
    <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="3"/>
    </filter>
  </defs>`;

const mark = `
  <g transform="translate(62 64) rotate(-7) scale(1.19) translate(-28 -28)">
    <path d="${ghost}" fill="#090722" opacity=".6" transform="translate(0 3)" filter="url(#shadow)"/>
    <ellipse cx="27" cy="26" rx="17" ry="12" fill="#1a1735"/>
    <path d="${ghost}" fill="#7966cf" fill-rule="evenodd" transform="translate(0 1.25)"/>
    <path d="${ghost}" fill="url(#pearl)" fill-rule="evenodd" stroke="#fff" stroke-opacity=".48" stroke-width=".55"/>
  </g>
  <path d="M90 27 Q91 35 99 36 Q91 37 90 45 Q89 37 81 36 Q89 35 90 27Z" fill="#f4efff"/>`;

const tile = 'x="12" y="12" width="104" height="104" rx="23.5"';
const desktop = `
  <rect ${tile} fill="#06051b" opacity=".32" transform="translate(0 2)" filter="url(#shadow)"/>
  <rect ${tile} fill="url(#night)"/>
  <rect ${tile} fill="url(#glow)" stroke="url(#rim)" stroke-width="1.1"/>
  ${mark}`;
const mobile = `
  <rect width="128" height="128" fill="url(#night)"/>
  <rect width="128" height="128" fill="url(#glow)"/>
  <g transform="translate(64 64) scale(1.15) translate(-64 -64)">${mark}</g>`;

const temp = mkdtempSync(join(tmpdir(), "specter-icons-"));
function svg(name, body) {
  const file = join(temp, name + ".svg");
  writeFileSync(file, `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 128 128">${defs}${body}</svg>`);
  return file;
}

try {
  const source = svg("desktop", desktop);
  await $`bun run tauri icon ${source} --png 1024 --output ${temp}`;
  copyFileSync(join(temp, "1024x1024.png"), "app-icon.png");
  await $`bun run tauri icon app-icon.png`;

  const manifest = join(temp, "mobile.json");
  svg("mobile", mobile);
  svg("foreground", mark);
  writeFileSync(manifest, JSON.stringify({
    default: "mobile.svg",
    android_fg: "foreground.svg",
    android_fg_scale: 100,
    bg_color: "#282344",
  }));
  await $`bun run tauri icon ${manifest} --output ${temp}`;
  for (const platform of ["android", "ios"]) {
    cpSync(join(temp, platform), join("src-tauri/icons", platform), { recursive: true });
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
