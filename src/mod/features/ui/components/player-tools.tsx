import { BookmarkButton, BookmarksCard } from "./bookmarks";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Copy, Music2, Volume2, EyeOff } from "lucide-react";
import { cleaner, controls, currentTrack, wheelVolume } from "../../player-tools";
import { Button } from "./ui/button";
import { Switch } from "./ui/switch";
import { ExpandableCard } from "./ui/expandable-card";

function TrackCard() {
  const [track, setTrack] = useState(currentTrack);
  const [status, setStatus] = useState("");
  useEffect(() => {
    const refresh = () => {
      const next = currentTrack();
      setTrack((prev) =>
        prev?.url === next?.url &&
        prev?.full === next?.full &&
        prev?.album === next?.album &&
        prev?.details === next?.details
          ? prev
          : next,
      );
    };
    refresh();
    const id = setInterval(refresh, 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!status) return;
    const id = setTimeout(() => setStatus(""), 2200);
    return () => clearTimeout(id);
  }, [status]);
  useEffect(() => setStatus(""), [track?.full, track?.url]);
  if (!track)
    return <p className="text-muted-foreground px-2">Включите трек, чтобы увидеть сведения и скопировать ссылку.</p>;
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Скопировано");
    } catch {
      setStatus("Нет доступа к буферу обмена");
    }
  }
  return (
    <div className="flex flex-col gap-2 px-2">
      <div className="flex items-center justify-between gap-2">
        <strong className="min-w-0 text-base break-words">{track.title}</strong>
        <BookmarkButton track={track} />
      </div>
      {track.artists && <span>{track.artists}</span>}
      <div className="text-muted-foreground text-xs">{[track.album, track.details].filter(Boolean).join(" · ")}</div>
      <div className="flex flex-wrap gap-2 pt-1">
        {[
          ["Исполнитель и трек", track.full],
          ["Ссылка", track.url],
          ["Название", track.title],
          ["Артист", track.artists],
        ]
          .filter(([, text], index) => index !== 2 || text !== track.full)
          .map(
            ([label, text]) =>
              text && (
                <Button
                  key={label}
                  size="sm"
                  variant={text === track.full ? "default" : "outline"}
                  onClick={() => copy(text)}
                >
                  <Copy size={14} />
                  {label}
                </Button>
              ),
          )}
      </div>
      <span className="text-xs" role="status">
        {status}
      </span>
    </div>
  );
}

export function NowPlaying() {
  return (
    <>
      {" "}
      <ExpandableCard opened title="Сейчас играет" icon={<Music2 size={16} />}>
        <TrackCard />
      </ExpandableCard>
      <BookmarksCard />
    </>
  );
}

export function PlayerControls() {
  const volume = useSyncExternalStore(wheelVolume.subscribe, wheelVolume.snapshot);
  const ui = useSyncExternalStore(cleaner.subscribe, cleaner.snapshot);
  const hidden = ui.settings.hidden;
  return (
    <>
      <label className="flex items-center gap-2 border-t pt-3 font-medium">
        <Volume2 size={16} /> Громкость колёсиком
        <Switch
          className="ml-auto"
          disabled={!volume.ready}
          checked={volume.settings.enabled}
          onCheckedChange={(enabled) => wheelVolume.update({ enabled })}
        />
      </label>
      {volume.settings.enabled && (
        <>
          <p className="text-muted-foreground text-xs">
            Наведите курсор на нижнюю панель плеера. Выберите шаг громкости.
          </p>
          <div className="flex gap-2">
            {[1, 2, 5, 10].map((step) => (
              <Button
                key={step}
                size="sm"
                aria-pressed={volume.settings.step === step}
                variant={volume.settings.step === step ? "default" : "outline"}
                onClick={() => wheelVolume.update({ step })}
              >
                {step}%
              </Button>
            ))}
          </div>
        </>
      )}
      <label className="flex items-center gap-2 border-t pt-3 font-medium">
        <EyeOff size={16} /> Скрыть кнопки плеера
        <Switch
          className="ml-auto"
          disabled={!ui.ready}
          checked={ui.settings.enabled}
          onCheckedChange={(enabled) => cleaner.update({ enabled })}
        />
      </label>
      {ui.settings.enabled && (
        <>
          {Object.entries(controls).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between">
              {label}
              <Switch
                checked={hidden.includes(key)}
                onCheckedChange={(on) =>
                  cleaner.update({ hidden: on ? [...hidden, key] : hidden.filter((item) => item !== key) })
                }
              />
            </label>
          ))}
          <Button size="sm" variant="outline" disabled={!hidden.length} onClick={() => cleaner.update({ hidden: [] })}>
            Вернуть все кнопки
          </Button>
        </>
      )}
      {(volume.error || ui.error) && <p role="alert">{volume.error || ui.error}</p>}
    </>
  );
}
