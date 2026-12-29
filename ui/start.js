import { $, icon, setIcon, notify } from "./controls.js";
import { website, site, title } from "./history.js";

const defaults = [
  { name: "YouTube", url: "https://www.youtube.com/" },
  { name: "GitHub", url: "https://github.com/" },
  { name: "Reddit", url: "https://www.reddit.com/" },
  { name: "X", url: "https://x.com/" },
  { name: "Wikipedia", url: "https://www.wikipedia.org/" },
];
const key = "specter.shortcuts";
const themes = document.querySelectorAll("[data-theme]");

function readShortcuts() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) return saved.filter(item => item?.name && website(item.url));
  } catch {}
  return defaults;
}

function preference(name, value) {
  try {
    localStorage.setItem("specter." + name, value);
  } catch {
    notify("Couldn’t save this preference.");
  }
}

function changeEngine() {
  const engine = $("engine");
  const label = engine.selectedOptions[0].text;
  $("query").placeholder = "Search " + label + " or enter a URL";
  engine.title = "Search with " + label;
  setIcon($("provider"), engine.value === "google" ? "google" : "search");
}

function applyTheme(theme) {
  document.documentElement.dataset.wall = theme;
  for (const choice of themes) {
    choice.setAttribute("aria-pressed", choice.dataset.theme === theme);
  }
}

export function setupStart(navigate, openPanel) {
  let shortcuts = readShortcuts();
  let editing;
  let current;
  const engine = $("engine");
  engine.value = localStorage.getItem("specter.engine") || "google";
  if (!engine.value) engine.value = "google";
  changeEngine();
  engine.onchange = () => {
    preference("engine", engine.value);
    changeEngine();
    $("query").focus();
  };

  $("customize").onclick = () => {
    $("prefs-title").textContent = "Customize";
    $("appearance").hidden = false;
    $("privacy-controls").hidden = true;
    openPanel($("preferences"));
  };
  applyTheme(localStorage.getItem("specter.wall") || "night");
  for (const choice of themes) {
    choice.onclick = () => {
      preference("wall", choice.dataset.theme);
      applyTheme(choice.dataset.theme);
    };
  }
  const show = $("show-shortcuts");
  show.checked = localStorage.getItem("specter.showShortcuts") !== "false";
  $("shortcuts").hidden = !show.checked;
  show.onchange = () => {
    $("shortcuts").hidden = !show.checked;
    preference("showShortcuts", show.checked);
  };

  function updateStar(tab) {
    current = tab;
    const star = $("save-page");
    star.hidden = !website(tab.url);
    const index = shortcuts.findIndex(item => item.url === tab.url);
    star.setAttribute("aria-pressed", index !== -1);
    star.title = index === -1 ? "Add to shortcuts" : "Edit shortcut";
    star.setAttribute("aria-label", star.title);
    star.onclick = () => edit(index < 0 ? shortcuts.length : index, tab);
  }

  function edit(index, tab) {
    editing = index;
    const item = shortcuts[index];
    $("edit-title").textContent = item ? "Edit shortcut" : "Add shortcut";
    $("name").value = item?.name || (tab ? title(tab).slice(0, 40) : "");
    $("website").value = item?.url || tab?.url || "";
    $("remove").hidden = !item;
    $("error").hidden = true;
    openPanel($("editor"));
  }

  function render() {
    const list = $("shortcuts");
    list.replaceChildren();
    for (const [index, item] of [...shortcuts, null].entries()) {
      const tile = $("shortcut").content.firstElementChild.cloneNode(true);
      const open = tile.querySelector(".open");
      const button = tile.querySelector(".edit");
      const mark = tile.querySelector(".tile");
      tile.querySelector(".label").textContent = item?.name || "Add";
      if (item) {
        const host = site(item.url);
        const brand = defaults.find(entry => site(entry.url) === host)?.name.toLowerCase();
        if (brand && brand !== "wikipedia") mark.append(icon(brand));
        else {
          mark.textContent = brand ? "W" : item.name[0].toUpperCase();
          if (brand) mark.classList.add(brand);
        }
        open.title = item.url;
        open.onclick = () => navigate(item.url);
        open.oncontextmenu = event => {
          event.preventDefault();
          edit(index);
        };
        button.title = "Edit " + item.name;
        button.onclick = () => edit(index);
      } else {
        button.remove();
        tile.classList.add("add");
        mark.append(icon("plus"));
        open.title = "Add shortcut";
        open.onclick = () => edit(index);
      }
      list.append(tile);
    }
  }

  function save(items) {
    try {
      localStorage.setItem(key, JSON.stringify(items));
      shortcuts = items;
      render();
      updateStar(current);
      $("editor").close();
    } catch {
      showError("Couldn’t save shortcuts on this device.");
    }
  }

  function showError(message) {
    $("error").textContent = message;
    $("error").hidden = false;
  }

  $("remove").onclick = () => save(shortcuts.filter((_, index) => index !== editing));
  $("shortcut-form").onsubmit = event => {
    event.preventDefault();
    const name = $("name").value.trim();
    const url = website($("website").value);
    if (!name) return showError("Enter a name.");
    if (!url) return showError("Enter a website, like example.com.");
    const items = [...shortcuts];
    items[editing] = { name, url };
    save(items);
  };
  render();
  return updateStar;
}
