import { PlayerControls } from "./player-tools";
import { cleaner, wheelVolume, trackTitle } from "../../player-tools";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Keyboard, Moon, PanelTop, SlidersHorizontal } from "lucide-react";
import { actions, combination, defaults, hotkeys, type Shortcut } from "../../hotkeys";
import { sleepTimer } from "../../sleep-timer";
import { Button } from "./ui/button";
import { ExpandableCard } from "./ui/expandable-card";
import { Input } from "./ui/input";
import { Switch } from "./ui/switch";

const labels = { toggle: "Пуск / пауза", previous: "Предыдущий трек", next: "Следующий трек" };

function TimerControls() {
  const { settings } = useSyncExternalStore(sleepTimer.subscribe, sleepTimer.snapshot);
  const [draft, setDraft] = useState(String(settings.minutes));
  const [now, setNow] = useState(Date.now);
  const minutes = Number(draft);
  const valid = Number.isInteger(minutes) && minutes >= 1 && minutes <= 180;
  const seconds = Math.max(0, Math.ceil((settings.deadline - now) / 1000));

  useEffect(() => {
    if (!settings.deadline) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [settings.deadline]);

  if (settings.deadline)
    return (
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium tabular-nums">
          До паузы {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
        </span>
        <Button size="sm" variant="outline" onClick={() => sleepTimer.update({ deadline: 0, message: "" })}>
          Отменить
        </Button>
      </div>
    );

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {[15, 30, 60, 90].map((n) => (
          <Button key={n} size="sm" variant={minutes === n ? "default" : "outline"} onClick={() => setDraft(String(n))}>
            {n} мин
          </Button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Input
          aria-label="Время до паузы в минутах"
          type="number"
          min={1}
          max={180}
          step={1}
          className="w-20"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <span className="text-muted-foreground">мин</span>
        <Button
          className="ml-auto"
          disabled={!valid}
          onClick={() => {
            setNow(Date.now());
            sleepTimer.update({ minutes, deadline: Date.now() + minutes * 60000, message: "" });
          }}
        >
          Запустить
        </Button>
      </div>
      <p className="text-muted-foreground text-xs" role="status">
        {!valid
          ? "Введите целое число от 1 до 180."
          : settings.message || "По окончании таймера музыка встанет на паузу."}
      </p>
    </>
  );
}

function KeyControls() {
  const {
    settings: { bindings },
  } = useSyncExternalStore(hotkeys.subscribe, hotkeys.snapshot);
  const [editing, setEditing] = useState<Shortcut | null>(null);
  const [error, setError] = useState("");
  return (
    <>
      <p className="text-muted-foreground text-xs">
        Работают в окне Extra Mod. Нажмите на сочетание, затем нажмите Ctrl или Alt вместе с буквой, цифрой, стрелкой
        или пробелом. Можно добавить Shift.
      </p>
      {actions.map((key) => (
        <div key={key} className="flex flex-wrap items-center justify-between gap-2">
          <span>{labels[key]}</span>
          <Button
            data-shortcut-recorder=""
            size="sm"
            variant="outline"
            aria-label={labels[key] + " — " + bindings[key]}
            onClick={() => {
              setEditing(key);
              setError("");
            }}
            onBlur={() => {
              setEditing(null);
              setError("");
            }}
            onKeyDown={(e) => {
              if (editing !== key || e.key === "Tab") return;
              e.preventDefault();
              e.stopPropagation();
              if (e.key === "Escape") {
                setEditing(null);
                setError("");
                return;
              }
              if (["Shift", "Alt", "Control"].includes(e.key)) return;
              const combo = combination(e.nativeEvent);
              if (!combo) return setError("Добавьте Ctrl или Alt и выберите допустимую клавишу.");
              if (actions.some((other) => other !== key && bindings[other] === combo))
                return setError("Это сочетание уже занято.");
              hotkeys.update({ bindings: { ...bindings, [key]: combo } });
              setEditing(null);
              setError("");
            }}
          >
            {editing === key
              ? "Нажмите клавиши…"
              : bindings[key]
                  .replace(/Key|Digit/g, "")
                  .replace("ArrowLeft", "←")
                  .replace("ArrowRight", "→")
                  .replace("ArrowUp", "↑")
                  .replace("ArrowDown", "↓")
                  .replace("Space", "Пробел")}
          </Button>
        </div>
      ))}
      {error && (
        <p role="alert" className="text-destructive text-xs">
          {error}
        </p>
      )}
      <Button variant="ghost" size="sm" onClick={() => hotkeys.update({ bindings: defaults })}>
        Вернуть стандартные сочетания
      </Button>
    </>
  );
}

export function ExtraModules() {
  const timer = useSyncExternalStore(sleepTimer.subscribe, sleepTimer.snapshot);
  const keys = useSyncExternalStore(hotkeys.subscribe, hotkeys.snapshot);
  const volume = useSyncExternalStore(wheelVolume.subscribe, wheelVolume.snapshot);
  const ui = useSyncExternalStore(cleaner.subscribe, cleaner.snapshot);
  const title = useSyncExternalStore(trackTitle.subscribe, trackTitle.snapshot);
  const modules = [timer, keys, volume, ui, title];
  const active = modules.filter((m) => m.ready && m.settings.enabled).length;
  return (
    <ExpandableCard
      opened
      title={"Модули Extra Mod · " + active + "/" + modules.length}
      icon={<SlidersHorizontal size={16} />}
    >
      <div className="flex flex-col gap-3 px-2">
        <div className="flex items-center gap-2 font-medium">
          <Moon size={16} /> Таймер сна
          <Switch
            className="ml-auto"
            aria-label="Таймер сна"
            checked={timer.settings.enabled}
            disabled={!timer.ready}
            onCheckedChange={(enabled) => sleepTimer.update({ enabled })}
          />
        </div>
        {timer.error && <p role="alert">{timer.error}</p>}
        {timer.ready && timer.settings.enabled && <TimerControls />}
        <div className="flex items-center gap-2 border-t pt-3 font-medium">
          <Keyboard size={16} /> Горячие клавиши
          <Switch
            className="ml-auto"
            aria-label="Горячие клавиши"
            checked={keys.settings.enabled}
            disabled={!keys.ready}
            onCheckedChange={(enabled) => hotkeys.update({ enabled })}
          />
        </div>
        {keys.error && <p role="alert">{keys.error}</p>}
        {keys.ready && keys.settings.enabled && <KeyControls />}
        <PlayerControls />
        <label className="flex items-center gap-2 border-t pt-3 font-medium">
          <PanelTop size={16} /> Трек в заголовке окна
          <Switch
            className="ml-auto"
            disabled={!title.ready}
            checked={title.settings.enabled}
            onCheckedChange={(enabled) => trackTitle.update({ enabled })}
          />
        </label>
        {title.error && <p role="alert">{title.error}</p>}
      </div>
    </ExpandableCard>
  );
}
