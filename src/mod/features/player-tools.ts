import { createModule } from "./module-manager/index.ts";

const bar = 'section[data-test-id="PLAYERBAR_DESKTOP"]';
const slider = "CHANGE_VOLUME_SLIDER";

export function nextVolume(value: number, delta: number, step: number) {
  return Math.max(0, Math.min(100, Math.round(value * 100) - Math.sign(delta) * step)) / 100;
}

// React keeps two trees. Read the one currently displayed by this player.
function activeFiber(node: Element) {
  const key = Object.keys(node).find((name) => name.startsWith("__reactFiber$"));
  if (!key) return;
  let root = (node as any)[key];
  const path = [];
  while (root?.return) {
    path.push(root);
    root = root.return;
  }
  // Unchanged subtrees can be shared between both trees, so parent pointers alone
  // may lead to an outdated slider value. Follow the active children instead.
  let current = root?.stateNode?.current ?? root;
  for (const expected of path.reverse()) {
    let child = current?.child;
    while (child && child !== expected && child !== expected.alternate) child = child.sibling;
    if (!child) return;
    current = child;
  }
  return current;
}

function volumeProps(node: Element) {
  for (let fiber = activeFiber(node); fiber; fiber = fiber.return) {
    const p = fiber.memoizedProps;
    if (
      p?.["data-test-id"] === slider &&
      p.maxValue === 1 &&
      Number.isFinite(p.value) &&
      typeof p.onChange === "function"
    )
      return p;
  }
}

export const wheelVolume = createModule<{ enabled: boolean; step: number }>(
  "wheel-volume",
  ({ enabled, step = 5 }) => ({ enabled: enabled === true, step: [1, 2, 5, 10].includes(step) ? step : 5 }),
  ({ step }) => {
    let indicator: HTMLElement | undefined;
    let reset: ReturnType<typeof setTimeout>;
    let pixels = 0;
    let last = 0;
    function wheel(e: WheelEvent) {
      if (
        !e.deltaY ||
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.shiftKey ||
        !(e.target instanceof Element) ||
        e.target.closest("input,textarea,select,[role=menu],[contenteditable=true]")
      )
        return;
      const player = e.target.closest(bar);
      const node = player?.querySelector('[data-test-id="' + slider + '"]');
      const props = node && volumeProps(node);
      if (!props) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.timeStamp - last > 200 || Math.sign(pixels) !== Math.sign(e.deltaY)) pixels = 0;
      last = e.timeStamp;
      pixels += e.deltaMode === 0 ? e.deltaY : Math.sign(e.deltaY) * 100;
      if (Math.abs(pixels) < 30) return;
      const value = nextVolume(props.value, pixels, step);
      pixels = 0;
      props.onChange(value);
      if (!indicator) {
        indicator = document.createElement("div");
        indicator.setAttribute("role", "status");
        indicator.style.cssText =
          "position:fixed;bottom:110px;left:50%;transform:translateX(-50%);padding:9px 16px;border-radius:22px;background:#211e1e;color:#ffdb89;font:600 14px sans-serif;pointer-events:none;z-index:99999";
      }
      indicator.textContent = "Громкость " + Math.round(value * 100) + "%";
      if (!indicator.isConnected) document.body.append(indicator);
      clearTimeout(reset);
      reset = setTimeout(() => indicator?.remove(), 900);
    }
    document.addEventListener("wheel", wheel, { capture: true, passive: false });
    return () => {
      document.removeEventListener("wheel", wheel, true);
      clearTimeout(reset);
      indicator?.remove();
    };
  },
);

export const controls = {
  SHUFFLE_BUTTON: "Перемешать",
  REPEAT_BUTTON_: "Повтор",
  PLAYERBAR_DESKTOP_SYNC_LYRICS_BUTTON: "Текст песни",
  PLAYERBAR_DESKTOP_PLAY_QUEUE_BUTTON: "Очередь",
  DISLIKE_BUTTON: "Не нравится",
};
export const cleaner = createModule<{ enabled: boolean; hidden: string[] }>(
  "player-cleaner",
  ({ enabled, hidden }) => ({
    enabled: enabled === true,
    hidden: Object.keys(controls).filter((key) => Array.isArray(hidden) && hidden.includes(key)),
  }),
  ({ hidden }) => {
    if (!hidden.length) return () => {};
    const style = document.createElement("style");
    style.textContent = hidden.map((key) => bar + ' [data-test-id^="' + key + '"]{display:none!important}').join("\n");
    document.head.append(style);
    return () => style.remove();
  },
);

type Meta = {
  title: string;
  artists?: { name: string }[];
  id?: string;
  durationMs?: number;
  albums?: { id?: number; title?: string; year?: number; genre?: string }[];
  genre?: string;
  albumId?: number;
};

export function trackDetails(meta: Meta) {
  const album = meta.albums?.[0];
  const artists =
    meta.artists
      ?.map((a) => a.name)
      .filter(Boolean)
      .join(", ") || "";
  const sec = Math.round((meta.durationMs || 0) / 1000);
  const albumId = meta.albumId || album?.id;
  const url =
    meta.id && /^\d+$/.test(meta.id)
      ? "https://music.yandex.ru/" + (albumId ? "album/" + albumId + "/" : "") + "track/" + meta.id
      : "";
  return {
    title: meta.title,
    artists,
    url,
    full: [artists, meta.title].filter(Boolean).join(" — "),
    album: album?.title,
    details: [
      album?.year,
      album?.genre || meta.genre,
      sec ? Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0") : "",
    ]
      .filter(Boolean)
      .join(" · "),
  };
}

export function currentTrack() {
  const player = document.querySelector(bar);
  if (!player) return null;
  try {
    // Keep the search inside this section. Lists elsewhere may also expose entityMeta.
    const stack = [activeFiber(player)?.child];
    while (stack.length) {
      const fiber = stack.pop();
      if (!fiber) continue;
      const meta = fiber.memoizedProps?.entityMeta;
      if (typeof meta?.title === "string" && meta.title.trim() && meta.title !== "Промокод Upgrade") {
        return trackDetails(meta);
      }
      if (fiber.sibling) stack.push(fiber.sibling);
      if (fiber.child) stack.push(fiber.child);
    }
  } catch {
    // A track can be unmounted while switching playback contexts.
  }
  return null;
}

export const trackTitle = createModule<{ enabled: boolean }>(
  "track-title",
  ({ enabled }) => ({ enabled: enabled === true }),
  () => {
    let original = document.title;
    let applied: string | undefined;
    function restore() {
      if (applied !== undefined && document.title === applied) document.title = original;
      applied = undefined;
    }
    function refresh() {
      const track = currentTrack();
      if (!track) return restore();
      if (document.title !== applied) original = document.title;
      const title = track.full + " · Extra Mod";
      if (document.title !== title) document.title = title;
      applied = document.title;
    }
    refresh();
    const timer = setInterval(refresh, 1000);
    return () => {
      clearInterval(timer);
      restore();
    };
  },
);
