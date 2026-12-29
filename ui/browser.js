import { $, invoke, run, icon, setIcon, notify } from "./controls.js";
import { historyStore, title, site } from "./history.js";
import { setupStart } from "./start.js";

const { listen } = window.__TAURI__.event;
const mac = navigator.platform.startsWith("Mac");
const modifier = mac ? "⌘" : "Ctrl+";
const address = $("address");
const query = $("query");
const history = historyStore(localStorage);
const strip = $("tabs");
const finder = $("finder");
let tabs = [];
let active;
let matches = [];
let highlighted = 0;
let panel;

document.documentElement.classList.toggle("mac", mac);
$("focus-key").textContent = modifier + "L";
$("new").title = "New tab (" + modifier + "T)";
$("overview").title = "Search tabs (" + modifier + "Shift+A)";
$("back").onclick = () => run("go_back");
$("forward").onclick = () => run("go_forward");
$("home").onclick = () => active?.url ? run("go_home") : query.focus();
$("new").onclick = () => run("new_tab", { url: null });
$("reload").onclick = () => run(active?.loading ? "stop_loading" : "reload");
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(active.url);
    notify("Address copied");
  } catch {
    focusAddress();
    if (document.execCommand("copy")) notify("Address copied");
  }
};

function focusAddress() {
  panel?.close();
  address.focus();
  address.select();
}

function openPanel(dialog) {
  if (panel) return;
  panel = dialog;
  run("set_panel_open", { open: true });
  dialog.showModal();
}

for (const dialog of document.querySelectorAll("dialog")) {
  dialog.addEventListener("click", event => {
    if (event.target.closest("[data-close]")) dialog.close();
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener("close", () => {
    panel = null;
    run("set_panel_open", { open: false });
  });
}

function showHistorySettings() {
  $("remember").checked = history.saved;
  $("clear").disabled = !history.hasHistory;
  $("history-info").textContent = history.saved
    ? "Specter saves up to 600 addresses on this device for autocomplete."
    : "Suggestions use this session only. Previously saved addresses stay on this device until you clear them.";
}

$("privacy").onclick = () => {
  $("prefs-title").textContent = "Privacy";
  $("privacy-controls").hidden = false;
  $("appearance").hidden = true;
  showHistorySettings();
  openPanel($("preferences"));
};
$("remember").onchange = () => {
  history.saved = $("remember").checked;
  showHistorySettings();
};
$("clear").onclick = () => {
  history.clear();
  showHistorySettings();
  $("history-info").textContent = "Address history cleared.";
};

function navigate(input) {
  const url = input.trim();
  if (!url) return;
  document.activeElement.blur();
  address.value = url;
  invoke("navigate", { url, engine: $("engine").value }).catch(() => {
    notify("Couldn’t open that address.");
    focusAddress();
  });
}
const updateStar = setupStart(navigate, openPanel);

function setupInput(field) {
  let suggestion;
  field.form.onsubmit = event => {
    event.preventDefault();
    const text = field.value;
    const value = suggestion?.text === text ? suggestion.url : text;
    suggestion = null;
    if (value === active?.url && value.startsWith("/")) run("reload");
    else navigate(value);
  };
  field.oninput = event => {
    suggestion = null;
    if (event.isComposing || event.inputType !== "insertText" ||
        field.selectionStart !== field.value.length) return;
    const typed = field.value;
    const match = history.match(typed);
    if (!match) return;
    const text = typed + match.text.slice(typed.length);
    suggestion = { text, url: match.url, typed };
    field.value = text;
    field.setSelectionRange(typed.length, text.length);
  };
  field.onkeydown = event => {
    if (event.isComposing) return;
    if (event.key === "Tab" && suggestion && field.selectionStart !== field.selectionEnd) {
      event.preventDefault();
      field.setSelectionRange(field.value.length, field.value.length);
    }
    if (event.key === "Escape") {
      if (suggestion) field.value = suggestion.typed;
      else if (field === query) query.value = "";
      else {
        address.value = active?.url || "";
        address.blur();
        if (!active?.url) query.focus();
      }
      suggestion = null;
    }
  };
  return () => suggestion = null;
}
const resetAddress = setupInput(address);
const resetQuery = setupInput(query);
address.onfocus = () => address.select();
address.onblur = () => {
  resetAddress();
  if (!active?.loading) address.value = active?.url || "";
  address.scrollLeft = 0;
};

function tabIcon(tab) {
  if (!tab.url) return "ghost";
  if (tab.url.startsWith("/")) return "file";
  const host = site(tab.url);
  const brand = ["google", "github", "x", "reddit", "youtube"].find(name => host === name + ".com");
  return brand || "globe";
}

function enableReordering(element) {
  const button = element.querySelector(".select");
  let start;
  let dragging = false;
  let destination;

  button.onpointerdown = event => {
    if (event.button !== 0) return;
    dragging = false;
    start = event.clientX + strip.scrollLeft;
    button.setPointerCapture(event.pointerId);
  };
  button.onpointermove = event => {
    if (start === undefined || tabs.length < 2) return;
    const distance = event.clientX + strip.scrollLeft - start;
    if (!dragging && Math.abs(distance) < 6) return;
    dragging = true;
    const bounds = strip.getBoundingClientRect();
    if (event.clientX > bounds.right - 18) strip.scrollLeft += 12;
    if (event.clientX < bounds.left + 18) strip.scrollLeft -= 12;
    const origin = tabs.findIndex(tab => tab.id === element.id);
    const step = strip.children[1].offsetLeft - strip.children[0].offsetLeft;
    destination = Math.max(0, Math.min(tabs.length - 1, origin + Math.round(distance / step)));
    element.classList.add("dragging");
    for (const [index, tab] of [...strip.children].entries()) {
      let shift = 0;
      if (index === origin) shift = distance;
      else if (index > origin && index <= destination) shift = -step;
      else if (index < origin && index >= destination) shift = step;
      tab.style.transform = "translateX(" + shift + "px)";
    }
  };
  button.onlostpointercapture = () => {
    start = undefined;
    element.classList.remove("dragging");
    for (const tab of strip.children) tab.style.transform = "";
  };
  button.onpointerup = () => {
    if (dragging) run("move_tab", { id: element.id, index: destination });
  };
  button.onclick = event => {
    if (!dragging || !event.detail) run("select_tab", { id: element.id });
  };
}

function createTab(id) {
  const el = $("tab").content.firstElementChild.cloneNode(true);
  el.id = id;
  enableReordering(el);
  const close = () => run("remove_tab", { id });
  el.querySelector(".close").onclick = close;
  el.onmousedown = event => {
    if (event.button === 1) {
      event.preventDefault();
      close();
    }
  };
  return el;
}

function updateTabs(list) {
  const current = list.find(tab => tab.active);
  if (!current) return;
  const switched = current.id !== active?.id;
  const changed = switched || current.url !== active?.url;
  const home = !current.url;
  if (switched && panel) panel.close();

  const previous = new Map(tabs.map(t => [t.id, t]));
  for (const [index, tab] of list.entries()) {
    const prior = previous.get(tab.id);
    previous.delete(tab.id);
    if (!tab.loading && (!prior || prior.url !== tab.url || prior.loading || prior.title !== tab.title)) {
      try {
        history.visit(tab, !prior || prior.url !== tab.url || prior.loading);
      } catch {
        notify("Couldn’t save address history.");
      }
    }
    const element = $(tab.id) || createTab(tab.id);
    if (strip.children[index] !== element) strip.insertBefore(element, strip.children[index] || null);
    element.classList.toggle("active", tab.active);
    const select = element.querySelector(".select");
    select.classList.toggle("loading", tab.loading);
    select.setAttribute("aria-selected", tab.active);
    select.tabIndex = tab.active ? 0 : -1;
    select.title = tab.url ? title(tab) + "\n" + tab.url : "New Tab";
    select.querySelector("span").textContent = title(tab);
    const glyph = tabIcon(tab);
    if (!select.querySelector("svg").classList.contains(glyph)) {
      select.querySelector("svg").replaceWith(icon(glyph));
    }
    element.querySelector(".close").setAttribute("aria-label", "Close " + title(tab));
  }
  for (const id of previous.keys()) $(id)?.remove();

  tabs = list;
  active = current;
  if (switched) $(current.id).scrollIntoView({ block: "nearest", inline: "nearest" });
  if (finder.open) renderResults();

  $("start").hidden = !home;
  $("back").disabled = current.navigation ? !current.navigation[0] : home;
  $("forward").disabled = current.navigation ? !current.navigation[1] : false;
  $("reload").disabled = home && !current.loading;
  $("reload").title = current.loading ? "Stop loading" : "Reload (" + modifier + "R)";
  setIcon($("reload"), current.loading ? "close" : "reload");
  $("copy").hidden = home;
  updateStar(current);
  $("focus-key").hidden = !home;
  setIcon($("scheme"), home ? "search" : current.url.startsWith("https:") ? "lock" : current.url.startsWith("/") ? "file" : "globe");
  $("reload").setAttribute("aria-label", $("reload").title);
  if (switched || (document.activeElement !== address && (!current.loading || changed))) {
    resetAddress();
    address.value = current.url;
    address.scrollLeft = 0;
  }
  if (changed) {
    resetQuery();
    query.value = "";
    if (home && !panel) query.focus();
  }
}

strip.onwheel = event => {
  if (Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
    strip.scrollLeft += event.deltaY;
    event.preventDefault();
  }
};
strip.onkeydown = event => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const index = tabs.indexOf(active);
  const step = event.key === "ArrowLeft" ? -1 : 1;
  const target = event.key === "Home" ? tabs[0] : event.key === "End" ? tabs.at(-1)
    : tabs[(index + step + tabs.length) % tabs.length];
  run("select_tab", { id: target.id });
};

function openFinder() {
  if (panel) return;
  $("filter").value = "";
  highlighted = tabs.indexOf(active);
  openPanel(finder);
  renderResults();
}

function selectResult(tab) {
  finder.close();
  run("select_tab", { id: tab.id });
}

function highlight() {
  for (const [index, button] of [...$("results").children].entries()) {
    button.classList.toggle("highlight", index === highlighted);
    if (index === highlighted) button.scrollIntoView({ block: "nearest" });
  }
}

function renderResults() {
  const text = $("filter").value.toLowerCase().trim();
  matches = tabs.filter(tab => (title(tab) + " " + tab.url).toLowerCase().includes(text));
  const results = $("results");
  results.replaceChildren();
  if (!matches.length) {
    const empty = document.createElement("p");
    empty.textContent = "No matching tabs";
    results.append(empty);
    return;
  }
  highlighted = Math.max(0, Math.min(highlighted, matches.length - 1));
  for (const tab of matches) {
    const button = document.createElement("button");
    const name = document.createElement("span");
    name.textContent = title(tab);
    if (tab.url) {
      const url = document.createElement("small");
      url.textContent = site(tab.url) || tab.url;
      name.append(url);
    }
    button.append(icon(tabIcon(tab)), name);
    if (tab.active) button.append(icon("check"));
    button.onclick = () => selectResult(tab);
    results.append(button);
  }
  highlight();
}

$("overview").onclick = openFinder;
$("filter").oninput = () => {
  highlighted = 0;
  renderResults();
};
$("filter").onkeydown = event => {
  if (!matches.length) return;
  if (event.key === "Enter") selectResult(matches[highlighted]);
  if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    event.preventDefault();
    const step = event.key === "ArrowUp" ? -1 : 1;
    highlighted = (highlighted + step + matches.length) % matches.length;
    highlight();
  }
};

let pending = 0;
let filename;
let unread = 0;
function updateDownloads() {
  $("downloads").classList.toggle("loading", pending > 0);
  $("downloads").title = pending ? pending + " downloading" : "Open Downloads folder";
  $("badge").hidden = !unread;
  $("badge").textContent = unread;
}
function openDownloads() {
  unread = 0;
  updateDownloads();
  run("open_downloads");
}
$("downloads").onclick = openDownloads;

let resizeTimer;
function calibrate() {
  run("calibrate_toolbar", { measuredCssHeight: window.innerHeight });
  if (active) $(active.id).scrollIntoView({ block: "nearest", inline: "nearest" });
}
window.onresize = () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(calibrate, 120);
};

await Promise.all([
  listen("tabs-changed", event => updateTabs(event.payload)),
  listen("focus-address", focusAddress),
  listen("find-tab", openFinder),
  listen("context-notice", event => notify(event.payload)),
  listen("navigation-failed", event => {
    if (event.payload === active?.id) {
      notify("Couldn’t open this page. Check the address or your connection.");
      if (active.url) focusAddress();
      else {
        query.focus();
        query.select();
      }
    }
  }),
  listen("download-started", event => {
    filename = pending ? null : event.payload;
    pending++;
    updateDownloads();
  }),
  listen("download-finished", event => {
    pending = Math.max(0, pending - 1);
    if (event.payload) unread++;
    updateDownloads();
    const status = event.payload ? "Downloaded" : "Download failed";
    notify(status + (filename ? " · " + filename : ""), event.payload ? openDownloads : null);
    filename = null;
  }),
]);
for (const button of document.querySelectorAll("button[title]")) {
  if (!button.textContent.trim()) button.setAttribute("aria-label", button.title);
}
calibrate();
await run("request_tabs");
