export type Action = "toggle" | "previous" | "next" | "pause";

const selectors = {
  pause: 'button[data-test-id="PAUSE_BUTTON"]',
  play: 'button[data-test-id="PLAY_BUTTON"]',
  previous: 'button[data-test-id="PREVIOUS_BUTTON"], button[data-test-id="PREV_BUTTON"], button[aria-label^="Предыдущ"]',
  next: 'button[data-test-id="NEXT_BUTTON"], button[aria-label^="Следующ"]',
};

export function control(action: Action): boolean {
  const player = document.querySelector('section[data-test-id="PLAYERBAR_DESKTOP"]');
  if (!player) return false;
  const pause = player.querySelector<HTMLButtonElement>(selectors.pause);
  const button = action === "toggle"
    ? pause ?? player.querySelector<HTMLButtonElement>(selectors.play)
    : player.querySelector<HTMLButtonElement>(selectors[action]);
  // The timer must never resume an already paused track.
  if (!button) return action === "pause" && !!player.querySelector(selectors.play);
  if (button.disabled || button.getAttribute("aria-disabled") === "true") return false;
  button.click();
  return true;
}
