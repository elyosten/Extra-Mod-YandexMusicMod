import test from "node:test";
import assert from "node:assert/strict";
import { cleaner, currentTrack, nextVolume, trackDetails, wheelVolume } from "../src/mod/features/player-tools.ts";

test("volume rounds in percent and clamps the endpoints", () => {
  assert.equal(nextVolume(0.57, -1, 5), 0.62);
  assert.equal(nextVolume(0.99, -1, 10), 1);
  assert.equal(nextVolume(0.01, 1, 2), 0);
  assert.equal(nextVolume(0.25, 0, 5), 0.25);
});

test("track details format multiple artists, year, genre and album link", () => {
  const track = trackDetails({
    id: "456",
    title: "Night",
    artists: [{ name: "A" }, { name: "B" }],
    albums: [{ id: 123, title: "Radio", genre: "Pop", year: 2026 }],
    durationMs: 125000,
  });
  assert.equal(track.url, "https://music.yandex.ru/album/123/track/456");
  assert.equal(track.full, "A, B — Night");
  assert.equal(track.album, "Radio");
  assert.equal(track.details, "2026 · Pop · 2:05");
});

test("missing optional metadata does not create broken copy targets", () => {
  assert.equal(trackDetails({ title: "Test", id: "8" }).url, "https://music.yandex.ru/track/8");
  const track = trackDetails({ title: "Test", id: "unavailable" });
  assert.equal(track.url, "");
  assert.equal(track.full, "Test");
  assert.equal(track.details, "");
});

test("read the active player only, including React updates with reused parents", () => {
  const old = { child: { memoizedProps: { entityMeta: { title: "First" } } } };
  const updated = { child: { memoizedProps: { entityMeta: { title: "Second" } } } };
  const root = { child: old };
  old.return = root;
  old.alternate = updated;
  updated.return = root;
  root.stateNode = { current: root };
  const node = { __reactFiber$test: old };
  globalThis.document = { querySelector: () => node };
  assert.equal(currentTrack().title, "First");
  root.child = updated;
  assert.equal(currentTrack().title, "Second");
  updated.sibling = old.child;
  updated.child = null;
  assert.equal(currentTrack(), null);
});

test("wheel handles repeated changes, ignores zoom and releases listener when disabled", async () => {
  let listener, indicator;
  const slider = { __reactFiber$test: { memoizedProps: {} } };
  const values = [];
  const props = {
    "data-test-id": "CHANGE_VOLUME_SLIDER",
    maxValue: 1,
    value: 0.5,
    onChange(value) {
      values.push(value);
      props.value = value;
    },
  };
  slider.__reactFiber$test.memoizedProps = props;
  globalThis.Element = class {
    closest(selector) {
      return selector.startsWith("section") ? { querySelector: () => slider } : null;
    }
  };
  globalThis.document = {
    addEventListener: (_, fn) => {
      listener = fn;
    },
    removeEventListener: (_, fn) => {
      if (listener === fn) listener = undefined;
    },
    createElement: () => ({
      style: {},
      setAttribute() {},
      remove() {
        indicator = null;
      },
    }),
    body: {
      append(node) {
        indicator = node;
      },
    },
  };
  const api = { getStorageValue: () => ({ enabled: true, step: 10 }), setStorageValue() {} };
  await wheelVolume.init(api);
  const event = {
    target: new Element(),
    deltaY: -100,
    deltaMode: 0,
    timeStamp: 100,
    preventDefault() {},
    stopPropagation() {},
  };
  listener({ ...event, ctrlKey: true });
  listener(event);
  listener(event);
  listener({ ...event, deltaY: 100 });
  assert.deepEqual(values, [0.6, 0.7, 0.6]);
  assert.equal(indicator.textContent, "Громкость 60%");
  wheelVolume.update({ enabled: false, step: 99 });
  assert.equal(wheelVolume.snapshot().settings.step, 5);
  assert.equal(listener, undefined);
  assert.equal(indicator, null);
});

test("cleaner accepts only known buttons and resets its stylesheet", async () => {
  let style;
  globalThis.document = {
    head: {
      append(node) {
        style = node;
      },
    },
    createElement: () => ({
      remove() {
        style = null;
      },
    }),
  };
  await cleaner.init({
    getStorageValue: () => ({ enabled: true, hidden: ["REPEAT_BUTTON_", "unknown"] }),
    setStorageValue() {},
  });
  assert.match(style.textContent, /PLAYERBAR_DESKTOP/);
  assert.match(style.textContent, /REPEAT_BUTTON_/);
  assert.doesNotMatch(style.textContent, /unknown/);
  cleaner.update({ enabled: false });
  assert.equal(style, null);
  cleaner.update({ enabled: true });
  assert.match(style.textContent, /REPEAT_BUTTON_/);
  cleaner.update({ hidden: [] });
  assert.equal(style, null);
});
