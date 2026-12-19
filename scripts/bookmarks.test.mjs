import test from "node:test";
import assert from "node:assert/strict";
import {
  addBookmark,
  bookmarks,
  filterBookmarks,
  limit,
  normalizeBookmarks,
  removeBookmark,
} from "../src/mod/features/bookmarks.ts";
import { trackTitle } from "../src/mod/features/player-tools.ts";

const song = { full: "Артист — Песня", url: "https://music.yandex.ru/track/37" };
const other = { full: "Другой — Песня", url: "https://music.yandex.ru/album/42/track/55" };

test("bookmarks accept only track URLs and deduplicate album links", () => {
  assert.deepEqual(
    normalizeBookmarks([
      null,
      {},
      song,
      { ...song, url: "https://music.yandex.ru/album/10/track/37" },
      { ...song, url: "https://music.yandex.ru.example.org/track/2" },
      { ...song, url: "javascript:void(0)" },
      other,
    ]),
    [song, other],
  );
  assert.deepEqual(normalizeBookmarks({}), []);
});

test("bookmark search matches artist and title in any order", () => {
  assert.deepEqual(filterBookmarks([song, other], " ПЕС  Арт "), [song]);
  assert.deepEqual(filterBookmarks([song, other], "  "), [song, other]);
  assert.deepEqual(filterBookmarks([song], "другой"), []);
});

test("bookmark changes persist and reaching capacity keeps older songs", async () => {
  let saved;
  await bookmarks.init({
    getStorageValue: () => ({ items: [song] }),
    setStorageValue: (key, data) => {
      assert.equal(key, "extra/bookmarks");
      saved = structuredClone(data);
    },
  });
  addBookmark({ ...other, extra: "unused" });
  assert.deepEqual(saved.items, [other, song]);
  removeBookmark(other.url);
  assert.deepEqual(saved.items, [song]);
  const items = Array.from({ length: limit }, (_, i) => ({
    full: "Track " + i,
    url: "https://music.yandex.ru/track/" + (100 + i),
  }));
  bookmarks.update({ items });
  addBookmark(song);
  assert.deepEqual(bookmarks.snapshot().settings.items, items);
  assert.deepEqual(saved.items, items);
});

test("window title follows player and restores the latest page title", async (t) => {
  let refresh;
  t.mock.method(globalThis, "setInterval", (fn) => {
    refresh = fn;
    return 1;
  });
  t.mock.method(globalThis, "clearInterval", () => {});
  const meta = { title: "One" };
  const bar = { __reactFiber$test: { child: { memoizedProps: { entityMeta: meta } } } };
  globalThis.document = { title: "Home", querySelector: () => bar };
  t.after(() => {
    trackTitle.update({ enabled: false });
    delete globalThis.document;
  });
  await trackTitle.init({ getStorageValue: () => null, setStorageValue: () => {} });
  assert.equal(document.title, "Home");
  trackTitle.update({ enabled: true });
  assert.equal(document.title, "One · Extra Mod");
  document.title = "Albums";
  meta.title = "Two";
  refresh();
  assert.equal(document.title, "Two · Extra Mod");
  meta.title = "";
  refresh();
  assert.equal(document.title, "Albums");
  meta.title = "Three";
  refresh();
  document.title = "Radio";
  trackTitle.update({ enabled: false });
  assert.equal(document.title, "Radio");
});
