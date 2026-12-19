import { useEffect, useState, useSyncExternalStore } from "react";
import { Bookmark as BookmarkIcon, Copy, X } from "lucide-react";
import {
  addBookmark,
  bookmarks,
  filterBookmarks,
  limit,
  removeBookmark,
  trackId,
  type Bookmark,
} from "../../bookmarks";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { ExpandableCard } from "./ui/expandable-card";

function useBookmarks() {
  return useSyncExternalStore(bookmarks.subscribe, bookmarks.snapshot);
}

export function BookmarkButton({ track }: { track: Bookmark }) {
  const {
    ready,
    settings: { items },
  } = useBookmarks();
  const id = trackId(track.url);
  if (!id) return null;
  const saved = items.find((item) => trackId(item.url) === id);
  const full = !saved && items.length >= limit;
  const label = saved ? "Убрать из закладок" : "В закладки";
  return (
    <Button
      size="sm"
      variant={saved ? "default" : "outline"}
      aria-pressed={!!saved}
      disabled={!ready || full}
      onClick={() => (saved ? removeBookmark(saved.url) : addBookmark(track))}
    >
      <BookmarkIcon fill={saved ? "currentColor" : "none"} />
      {full ? "Лимит " + limit : label}
    </Button>
  );
}

export function BookmarksCard() {
  const {
    settings: { items },
    ready,
    error,
  } = useBookmarks();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (!status) return;
    const timer = setTimeout(() => setStatus(""), 2200);
    return () => clearTimeout(timer);
  }, [status]);
  const results = filterBookmarks(items, query);
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Скопировано");
    } catch {
      setStatus("Нет доступа к буферу обмена");
    }
  }
  return (
    <>
      {error && (
        <p className="mx-5 text-sm" role="alert">
          Закладки. {error}
        </p>
      )}
      <ExpandableCard title={"Закладки · " + items.length} icon={<BookmarkIcon size={16} />}>
        <div className="flex flex-col gap-3 px-2">
          <p className="text-muted-foreground text-xs">
            До {limit} треков на этом компьютере. Лайки в Яндекс Музыке остаются без изменений.
          </p>
          {!ready ? (
            <p>Загрузка…</p>
          ) : !items.length ? (
            <p>Нажмите «В закладки» в разделе «Сейчас играет».</p>
          ) : (
            <>
              <Input
                type="search"
                aria-label="Поиск по закладкам"
                placeholder="Исполнитель или трек"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {!results.length ? (
                <p>Ничего не найдено</p>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => copy(results.map((item) => item.full + "\n" + item.url).join("\n\n"))}
                    >
                      <Copy />
                      {query.trim() ? "Скопировать найденное" : "Скопировать список"} ({results.length})
                    </Button>
                    <span role="status" className="text-xs">
                      {status}
                    </span>
                  </div>
                  <ul className="max-h-64 overflow-y-auto">
                    {results.map((item) => (
                      <li key={item.url} className="flex items-center gap-1 border-t py-1">
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-w-0 flex-1 break-words hover:underline"
                        >
                          {item.full}
                        </a>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Скопировать ссылку"
                          aria-label={"Скопировать ссылку на " + item.full}
                          onClick={() => copy(item.url)}
                        >
                          <Copy />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Убрать из закладок"
                          aria-label={"Убрать из закладок " + item.full}
                          onClick={() => {
                            removeBookmark(item.url);
                            if (items.length === 1) setQuery("");
                          }}
                        >
                          <X />
                        </Button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </div>
      </ExpandableCard>
    </>
  );
}
