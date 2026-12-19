import { createModule } from "./module-manager/index.ts";

export type Bookmark = { full: string; url: string };
export const limit = 200;

export function trackId(url: string) {
  return /^https:\/\/music\.yandex\.ru\/(?:album\/\d+\/)?track\/(\d+)$/.exec(url)?.[1];
}

export function normalizeBookmarks(items: unknown) {
  const unique = new Map<string, Bookmark>();
  if (Array.isArray(items)) {
    for (const item of items) {
      if (typeof item?.url !== "string" || typeof item.full !== "string" || !item.full.trim()) continue;
      const id = trackId(item.url);
      if (id && !unique.has(id)) unique.set(id, { full: item.full, url: item.url });
      if (unique.size === limit) break;
    }
  }
  return [...unique.values()];
}

export const bookmarks = createModule<{ enabled: boolean; items: Bookmark[] }>(
  "bookmarks",
  ({ items }) => ({ enabled: true, items: normalizeBookmarks(items) }),
  () => () => {},
);

export function removeBookmark(url: string) {
  bookmarks.update({ items: bookmarks.snapshot().settings.items.filter((item) => item.url !== url) });
}

export function addBookmark(track: Bookmark) {
  const { items } = bookmarks.snapshot().settings;
  if (items.length < limit) bookmarks.update({ items: [track, ...items] });
}

export function filterBookmarks(items: Bookmark[], query: string) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  return items.filter(({ full }) => {
    const name = full.toLowerCase();
    return terms.every((term) => name.includes(term));
  });
}
