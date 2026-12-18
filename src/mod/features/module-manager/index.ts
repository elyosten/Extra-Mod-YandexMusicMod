type Storage = Pick<typeof window.yandexMusicMod, "getStorageValue" | "setStorageValue">;
type Config = { enabled: boolean };

// One instance per renderer. Closing the settings sheet must not stop a running module.
export function createModule<T extends Config>(
  id: string,
  normalize: (value: Partial<T>) => T,
  start: (settings: T, update: (patch: Partial<T>) => void) => () => void,
) {
  const key = "extra/" + id;
  const listeners = new Set<() => void>();
  let state = { settings: normalize({}), ready: false, error: "" };
  let storage: Storage | undefined;
  let stop: (() => void) | undefined;

  function publish(error = "") {
    state = { ...state, ready: true, error };
    listeners.forEach((listener) => listener());
  }

  function apply(settings: T) {
    try {
      stop?.();
      stop = undefined;
      state = { ...state, settings };
      if (settings.enabled) stop = start(settings, update);
      publish();
    } catch (err) {
      console.error(id, err);
      state = { ...state, settings: { ...settings, enabled: false } };
      publish("Не удалось запустить модуль. Попробуйте включить его снова.");
    }
  }

  function update(patch: Partial<T>) {
    if (!state.ready) return;
    apply(normalize({ ...state.settings, ...patch }));
    try {
      storage?.setStorageValue(key, state.settings);
    } catch {
      publish("Не удалось сохранить настройки.");
    }
  }

  return {
    id,
    update,
    snapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    async init(api: Storage) {
      if (storage) return;
      storage = api;
      try {
        const saved = await api.getStorageValue(key);
        apply(normalize(saved && typeof saved === "object" ? saved : {}));
      } catch {
        publish("Не удалось загрузить настройки. Использованы стандартные значения.");
      }
    },
  };
}
