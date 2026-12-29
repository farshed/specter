const historyKey = "specter.visitHistory.v1";
const saveKey = "specter.saveHistory";
const limit = 600;

export function site(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function title(tab) {
  if (!tab.url) return "New Tab";
  if (tab.url.startsWith("/")) return tab.url.split("/").pop() || tab.url;
  return tab.title.trim() || site(tab.url) || tab.url;
}

export function website(input) {
  const value = input.trim();
  if (!value || /\s/.test(value) || value.startsWith("/")) return;
  try {
    const url = new URL(value.includes("://") ? value : "https://" + value);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return;
    if (!url.hostname.includes(".") && !url.hostname.includes(":") && url.hostname !== "localhost") return;
    return url.href;
  } catch {
    return;
  }
}

export function historyStore(storage) {
  let saved = storage.getItem(saveKey) === "true";
  let items = saved ? readSaved() : [];

  function readSaved() {
    try {
      const entries = JSON.parse(storage.getItem(historyKey) || "[]");
      return entries.filter(item => website(item.url) && typeof item.title === "string").slice(0, limit);
    } catch {
      return [];
    }
  }

  function visit(tab, increment) {
    if (!website(tab.url)) return;
    const index = items.findIndex(entry => entry.url === tab.url);
    const prior = items[index];
    if (!increment && !prior) return;
    if (increment) {
      if (prior) items.splice(index, 1);
      items.unshift({
        url: tab.url,
        title: tab.title || prior?.title || title(tab),
        host: site(tab.url),
        lastVisited: Date.now(),
        visits: (prior?.visits || 0) + 1,
      });
      if (items.length > limit) items.pop();
    } else {
      prior.title = title(tab);
    }
    if (saved) storage.setItem(historyKey, JSON.stringify(items));
  }

  function match(input) {
    if (!input || input.trim() !== input) return;
    const query = input.toLowerCase();
    let best;
    for (const item of items) {
      const short = item.url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
      const text = [short, item.url, item.title].find(s => s.toLowerCase().startsWith(query));
      if (!text || text.length === query.length) continue;
      const score = (text === item.title ? 0 : 30) + Math.min(item.visits || 1, 20)
        + Math.max(0, 30 - (Date.now() - item.lastVisited) / 86400000);
      if (!best || score > best.score) best = { text, url: item.url, score };
    }
    return best;
  }

  return {
    visit, match,
    get saved() { return saved; },
    get hasHistory() { return items.length > 0 || readSaved().length > 0; },
    set saved(value) {
      storage.setItem(saveKey, String(value));
      saved = value;
      items = saved ? readSaved() : [];
    },
    clear() {
      storage.removeItem(historyKey);
      items = [];
    },
  };
}
