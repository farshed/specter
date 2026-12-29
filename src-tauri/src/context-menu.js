(() => {
  let target;
  let sequence = 0;

  window.addEventListener("contextmenu", event => {
    if (!event.isTrusted || event.shiftKey) return;
    const path = event.composedPath();
    const image = path.find(node => node instanceof HTMLImageElement);
    const anchor = path.find(node => node instanceof HTMLAnchorElement && node.href);
    const src = image?.currentSrc || image?.src;
    const href = anchor && /^(https?:|blob:|data:)/i.test(anchor.href) ? anchor.href : null;
    if (!src && !href) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    target = { image, src, href, id: ++sequence };
    location.href = "specter-menu://localhost/";
  }, true);

  function pixels(image) {
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height || width * height > 32000000) return;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d").drawImage(image, 0, 0);
      const png = canvas.toDataURL("image/png");
      if (png.startsWith("data:image/png;base64,")) return png;
    } catch {}
  }

  Object.defineProperty(window, "__specterMenuTarget", {
    value(id, action) {
      if (action === "menu" && target && !target.shown) {
        target.shown = true;
        return [target.id, !!target.src, !!target.href];
      }
      if (!target || target.id !== id) return null;
      const { image, src, href } = target;
      target = null;
      const url = action.endsWith("link") ? href : src;
      if (!url) return null;
      if (action === "copy-image") return pixels(image) || src;
      if (action.startsWith("download-")) {
        const resource = new URL(url);
        if (resource.protocol === "specterfile:" && image) return pixels(image);
        if (resource.protocol === "blob:" ||
            (resource.origin !== "null" && resource.origin === location.origin)) {
          const a = document.createElement("a");
          a.href = url;
          a.download = "";
          a.click();
          return "handled";
        }
      }
      return url;
    },
  });
})();
