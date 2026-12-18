// Run with node --test scripts/extra-mod.test.mjs (Node 22.18+).
import test from "node:test";
import assert from "node:assert/strict";
import { createModule } from "../src/mod/features/module-manager/index.ts";
import { hotkeys, defaults } from "../src/mod/features/hotkeys/index.ts";
import { sleepTimer } from "../src/mod/features/sleep-timer/index.ts";

const data = new Map();
const storage = {
  getStorageValue: key => data.get(key),
  setStorageValue: (key, settings) => data.set(key, structuredClone(settings)),
};
let playing = true;
let clicks = [];
globalThis.document = {
  querySelector: () => ({
    querySelector(selector) {
      const action = selector.match(/"(\w+)_BUTTON"/)?.[1];
      if ((action === "PLAY" && playing) || (action === "PAUSE" && !playing)) return null;
      return { getAttribute: () => null, click() {
        clicks.push(action);
        if (action === "PAUSE" || action === "PLAY") playing = !playing;
      }};
    }
  })
};

test("manager restores settings, starts once and cleans up on disable", async () => {
  let active = 0;
  const mod = createModule("test", value => ({ enabled: !!value.enabled }), () => {
    active++;
    return () => active--;
  });
  data.set("extra/test", { enabled: true });
  await Promise.all([mod.init(storage), mod.init(storage)]);
  assert.equal(active, 1);
  mod.update({ enabled: true });
  assert.equal(active, 1);
  mod.update({ enabled: false });
  assert.equal(active, 0);
  assert.equal(data.get("extra/test").enabled, false);
});

test("timer pauses only once and never starts an already paused track", async t => {
  t.mock.timers.enable({ apis: ["Date", "setInterval", "setTimeout"], now: 1000000 });
  await sleepTimer.init(storage);
  clicks = [];
  playing = true;
  for (const i of [1, 2]) {
    sleepTimer.update({ deadline: Date.now() + 60000 });
    t.mock.timers.tick(59000);
    assert.equal(playing, i === 1);
    t.mock.timers.tick(1000);
    assert.equal(playing, false);
    assert.equal(data.get("extra/sleep-timer").deadline, 0);
  }
  assert.deepEqual(clicks, ["PAUSE"]);
});

test("cancellation and disabled timer clear the deadline", t => {
  t.mock.timers.enable({ apis: ["Date", "setInterval", "setTimeout"], now: 2000000 });
  clicks = [];
  playing = true;
  for (const patch of [{ deadline: 0 }, { enabled: false }]) {
    sleepTimer.update({ deadline: Date.now() + 60000 });
    sleepTimer.update(patch);
    assert.equal(sleepTimer.snapshot().settings.deadline, 0);
    t.mock.timers.tick(61000);
  }
  assert.deepEqual(clicks, []);
});

test("shortcuts ignore typing and repeats, support remapping and detach on disable", async () => {
  const listeners = new Set();
  globalThis.window = {
    addEventListener: (_, fn) => listeners.add(fn),
    removeEventListener: (_, fn) => listeners.delete(fn),
  };
  globalThis.HTMLElement = class { matches() { return true; } };
  const key = (code, overrides = {}) => {
    let handled = false;
    for (const fn of listeners) fn({
      ctrlKey: true, shiftKey: true, code, composedPath: () => [],
      preventDefault() { handled = true; }, stopPropagation() {}, ...overrides,
    });
    return handled;
  };
  clicks = [];
  playing = true;
  await hotkeys.init(storage);
  assert.equal(listeners.size, 0);
  hotkeys.update({ enabled: true });
  assert.equal(key("Space", { repeat: true }), false);
  assert.equal(key("Space", { composedPath: () => [new HTMLElement()] }), false);
  for (const code of ["Space", "Space", "ArrowLeft", "ArrowRight"]) assert.ok(key(code));
  hotkeys.update({ bindings: { ...defaults, next: "Alt+KeyN" } });
  assert.equal(listeners.size, 1);
  assert.equal(key("ArrowRight"), false);
  assert.ok(key("KeyN", { ctrlKey: false, shiftKey: false, altKey: true }));
  assert.deepEqual(clicks, ["PAUSE", "PLAY", "PREVIOUS", "NEXT", "NEXT"]);
  hotkeys.update({ enabled: false });
  assert.equal(listeners.size, 0);
  assert.equal(data.get("extra/hotkeys").bindings.next, "Alt+KeyN");
});

test("expired timer from an earlier session does not pause new playback", async t => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout", "setInterval"], now: 3000000 });
  const { sleepTimer: restored } = await import("../src/mod/features/sleep-timer/index.ts?restored");
  data.set("extra/sleep-timer", { enabled: true, minutes: 15, deadline: Date.now() - 1000 });
  clicks = [];
  playing = true;
  await restored.init(storage);
  t.mock.timers.tick(1000);
  assert.equal(restored.snapshot().settings.deadline, 0);
  assert.equal(restored.snapshot().settings.minutes, 15);
  assert.deepEqual(clicks, []);
});

test("missing player reports a timer failure without leaving it active", t => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 4000000 });
  t.mock.method(document, "querySelector", () => null);
  sleepTimer.update({ enabled: true, deadline: Date.now() + 60000 });
  t.mock.timers.tick(60000);
  assert.equal(sleepTimer.snapshot().settings.deadline, 0);
  assert.match(sleepTimer.snapshot().settings.message, /Не удалось/);
});
