import { createModule } from "../module-manager/index.ts";
import { control } from "../utils/playback.ts";

type Timer = { enabled: boolean; minutes: number; deadline: number; message: string };

export const sleepTimer = createModule<Timer>(
  "sleep-timer",
  ({ enabled = true, minutes = 30, deadline = 0, message }) => ({
    enabled: enabled === true,
    minutes: Number.isInteger(minutes) && minutes >= 1 && minutes <= 180 ? minutes : 30,
    deadline: enabled === true && Number.isSafeInteger(deadline) && deadline > 0 &&
      deadline <= Date.now() + 180 * 60000 ? deadline : 0,
    message: enabled && typeof message === "string" ? message : "",
  }),
  ({ deadline }, update) => {
    if (!deadline) return () => {};
    if (deadline <= Date.now()) {
      // Expired while the app was closed. Do not pause a new session.
      const reset = setTimeout(() => update({ deadline: 0, message: "Время истекло, пока приложение было закрыто." }), 0);
      return () => clearTimeout(reset);
    }
    const tick = setInterval(() => {
      if (Date.now() < deadline) return;
      const paused = control("pause");
      update({ deadline: 0, message: paused ? "Музыка на паузе." : "Не удалось найти кнопку паузы." });
    }, 1000);
    return () => clearInterval(tick);
  },
);
