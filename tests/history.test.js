import { expect, test } from "bun:test";
import { historyStore, website, title } from "../ui/history.js";

const page = { url: "https://www.example.com/guide", title: "Getting started" };

function storage() {
  const entries = new Map();
  return {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: key => entries.delete(key),
  };
}

test("suggestions stay in memory by default", () => {
  const disk = storage();
  const session = historyStore(disk);
  session.visit(page, true);
  expect(session.match("EXA").text).toBe("example.com/guide");
  expect(session.match("Getting").url).toBe(page.url);
  expect(historyStore(disk).hasHistory).toBe(false);
  session.saved = true;
  expect(session.match("exa")).toBeUndefined();
});

test("previously saved addresses remain available only after opting in", () => {
  const disk = storage();
  disk.setItem("specter.visitHistory.v1", JSON.stringify([{...page, lastVisited: Date.now()}]));
  const session = historyStore(disk);
  expect(session.match("exa")).toBeUndefined();
  expect(session.hasHistory).toBe(true);
  session.saved = true;
  expect(session.match("exa").url).toBe(page.url);
  session.visit({url: "https://docs.example.com/", title: "Docs"}, true);
  expect(historyStore(disk).match("docs").text).toBe("docs.example.com");
  session.saved = false;
  session.clear();
  session.visit(page, false);
  expect(session.hasHistory).toBe(false);
  expect(historyStore(disk).hasHistory).toBe(false);
});

test("shortcuts only accept web addresses without credentials", () => {
  expect(website("example.com")).toBe("https://example.com/");
  expect(website("http://localhost:3000")).toBe("http://localhost:3000/");
  for (const input of ["https://user:pass@example.com", "data:text/plain,hi", "file:///tmp/a.txt", "/tmp/file.txt", "two words"]) {
    expect(website(input)).toBeUndefined();
  }
});

test("start pages and dropped files use readable titles and stay out of history", () => {
  const session = historyStore(storage());
  for (const [url, expected] of [["", "New Tab"], ["/tmp/report.pdf", "report.pdf"]]) {
    const tab = { url, title: "" };
    expect(title(tab)).toBe(expected);
    session.visit(tab, true);
  }
  expect(session.hasHistory).toBe(false);
});
