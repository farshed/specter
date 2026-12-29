export const $ = id => document.getElementById(id);
export const invoke = window.__TAURI__.core.invoke;

export function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const use = document.createElementNS(svg.namespaceURI, "use");
  use.setAttribute("href", "icons.svg#" + name);
  svg.append(use);
  svg.classList.add(name);
  return svg;
}

export function setIcon(element, name) {
  element.querySelector("use").setAttribute("href", "icons.svg#" + name);
}

let noticeTimer;
export function notify(message, action) {
  const notice = $("notice");
  clearTimeout(noticeTimer);
  notice.hidden = false;
  notice.textContent = message;
  notice.onclick = () => {
    notice.hidden = true;
    action?.();
  };
  noticeTimer = setTimeout(() => notice.hidden = true, 3200);
}

export function run(command, args) {
  return invoke(command, args).catch(() => notify("Couldn’t complete that action. Try again."));
}
