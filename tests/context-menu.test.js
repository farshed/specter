import { expect, test } from "bun:test";

const script = await Bun.file("src-tauri/src/context-menu.js").text();
const png = "data:image/png;base64,cGl4ZWxz";

function setup({ tainted = false } = {}) {
  class Image {}
  class Anchor {}
  const image = Object.assign(new Image(), {
    src: "https://example.org/fallback",
    currentSrc: "https://cdn.example.org/photo.jpg",
    naturalWidth: 2,
    naturalHeight: 2,
  });
  const link = Object.assign(new Anchor(), { href: "https://example.org/page" });
  const window = { addEventListener(type, listener) { this[type] = listener; } };
  const location = { origin: "https://example.org" };
  const downloads = [];
  const document = {
    createElement(tag) {
      if (tag === "a") return { click() { downloads.push(this.href); } };
      return {
        getContext: () => ({ drawImage() {} }),
        toDataURL() {
          if (tainted) throw new Error("Cross-origin image");
          return png;
        },
      };
    },
  };
  const install = new Function("window", "document", "location", "HTMLImageElement", "HTMLAnchorElement", script);
  install(window, document, location, Image, Anchor);

  function click(path, options) {
    let prevented = false;
    window.contextmenu({
      composedPath: () => path,
      isTrusted: true,
      preventDefault() { prevented = true; },
      stopImmediatePropagation() {},
      ...options,
    });
    return prevented;
  }
  return { click, image, link, downloads, target: window.__specterMenuTarget };
}

test("a linked image offers both targets and keeps pixels separate from addresses", () => {
  const { click, image, link, target } = setup();
  for (const [action, expected] of [
    ["copy-image", png],
    ["address-image", image.currentSrc],
    ["address-link", link.href],
    ["open-image", image.currentSrc],
    ["open-link", link.href],
  ]) {
    expect(click([image, link])).toBe(true);
    const [id, hasImage, hasLink] = target(0, "menu");
    expect(hasImage && hasLink).toBe(true);
    expect(target(id, action)).toBe(expected);
    expect(target(id, action)).toBeNull();
  }
});

test("cross-origin images can be fetched by Specter when canvas access is blocked", () => {
  const { click, image, target } = setup({ tainted: true });
  for (const action of ["copy-image", "download-image"]) {
    click([image]);
    const [id] = target(0, "menu");
    expect(target(id, action)).toBe(image.currentSrc);
  }
});

test("the webview handles downloads that depend on a page session", () => {
  const { click, link, downloads, target } = setup();
  click([link]);
  const [id] = target(0, "menu");
  expect(target(id, "download-link")).toBe("handled");
  expect(downloads).toEqual([link.href]);
});

test("ordinary right clicks and Shift keep the native menu", () => {
  const { click, image, target } = setup();
  expect(click([])).toBe(false);
  expect(click([image], { shiftKey: true })).toBe(false);
  expect(click([image], { isTrusted: false })).toBe(false);
  expect(target(0, "menu")).toBeNull();
});
