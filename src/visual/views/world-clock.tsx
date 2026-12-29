"use client";
import { Input } from "@/visual/components/ui/input";
import { ChevronDown, ChevronUp, Moon, Plus, Sun, X } from "lucide-react";
import { useId, useState } from "react";
import { Button, IconButton } from "@/visual/components/controls";
import { toast } from "@/visual/lib/ui";
import { moveItem } from "@/visual/lib/useDragOrder";
import { useStore } from "@/visual/lib/useStore";
import { useNow } from "./clock";
import { isRecord, savedStore } from "./saved";

interface City {
  name: string;
  zone: string;
}
/** Large cities that are not the name of their time zone, and newer spellings of old zone names. */
const EXTRA: Record<string, string> = {
  Mumbai: "Asia/Kolkata",
  Delhi: "Asia/Kolkata",
  Bengaluru: "Asia/Kolkata",
  Kolkata: "Asia/Kolkata",
  Beijing: "Asia/Shanghai",
  "San Francisco": "America/Los_Angeles",
  Seattle: "America/Los_Angeles",
  Boston: "America/New_York",
  "Washington DC": "America/New_York",
  Montreal: "America/Toronto",
  "Abu Dhabi": "Asia/Dubai",
  Kyiv: "Europe/Kyiv",
  Kathmandu: "Asia/Kathmandu",
  "Ho Chi Minh City": "Asia/Ho_Chi_Minh",
  Yangon: "Asia/Yangon",
  UTC: "UTC",
};
/** Browsers disagree on old and new zone names, so a zone is kept only when this one knows it. */
const known = (zone: string) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
};
const CITIES = new Map<string, string>(
  [
    ...Intl.supportedValuesOf("timeZone").map((zone) => [zone.split("/").at(-1)!.replaceAll("_", " "), zone] as const),
    ...Object.entries(EXTRA),
  ].filter(([, zone]) => known(zone)),
);

const START: City[] = [
  { name: "London", zone: "Europe/London" },
  { name: "New York", zone: "America/New_York" },
  { name: "Tokyo", zone: "Asia/Tokyo" },
];
const cities = savedStore("totumforge.cities", (value): City[] =>
  Array.isArray(value)
    ? value.filter((c): c is City => isRecord(c) && typeof c.name === "string" && typeof c.zone === "string" && known(c.zone))
    : START,
);

/** The clock on the wall there, as if it were UTC. */
function wall(now: number, timeZone?: string) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((part) => part.type === type)!.value);
  return new Date(Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute")));
}

function difference(there: Date, here: Date) {
  const minutes = Math.round((there.getTime() - here.getTime()) / 60_000);
  const day = Math.floor(there.getTime() / 86_400_000) - Math.floor(here.getTime() / 86_400_000);
  const size = Math.abs(minutes);
  const hours = `${Math.floor(size / 60)} h${size % 60 ? ` ${size % 60} min` : ""}`;
  const offset = minutes ? `${hours} ${minutes > 0 ? "ahead" : "behind"}` : "Same time as you";
  return day ? `${day > 0 ? "Tomorrow" : "Yesterday"} · ${offset}` : offset;
}

export default function WorldClock() {
  const id = useId();
  const list = useStore(cities);
  const now = useNow(1000);
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");
  const here = wall(now);
  const format = new Intl.DateTimeFormat(undefined, { timeZone: "UTC", hour: "2-digit", minute: "2-digit" });
  const date = new Intl.DateTimeFormat(undefined, { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

  const add = () => {
    const typed = name.trim().toLowerCase();
    const found = [...CITIES].find(([city, zone]) => city.toLowerCase() === typed || zone.toLowerCase() === typed);
    if (!found) return setProblem("No time zone has that name. Pick one from the list, or try the nearest large city.");
    const [city, zone] = found;
    if (list.some((c) => c.name === city && c.zone === zone)) return setProblem(`${city} is already on the list.`);
    cities.set([...list, { name: city, zone }]);
    setName("");
    setProblem("");
  };

  return (
    <div className="view">
      <form
        className="view-form"
        onSubmit={(event) => {
          event.preventDefault();
          add();
        }}
      >
        <label className="field wide">
          <span className="field-label">City</span>
          <Input
            list={`${id}-cities`}
            value={name}
            placeholder="Type a city"
            autoComplete="off"
            aria-describedby={`${id}-problem`}
            onChange={(event) => {
              setName(event.target.value);
              setProblem("");
            }}
          />
        </label>
        <datalist id={`${id}-cities`}>
          {[...CITIES].map(([city, zone]) => (
            <option key={city} value={city}>
              {zone}
            </option>
          ))}
        </datalist>
        <Button type="submit" variant="default" disabled={!name.trim()}>
          <Plus aria-hidden />
          Add city
        </Button>
      </form>
      <p className="danger caption" id={`${id}-problem`} role="alert">
        {problem}
      </p>
      {!list.length && (
        <div className="row wrap">
          <p className="muted">No cities saved.</p>
          <Button onClick={() => cities.set(START)}>Restore examples</Button>
        </div>
      )}
      <ul className="view-cards">
        {list.map((city, i) => {
          const there = wall(now, city.zone);
          const day = there.getUTCHours() >= 6 && there.getUTCHours() < 18;
          return (
            <li key={`${city.name} ${city.zone}`} className="view-card city" data-day={day}>
              <div className="row">
                <b className="clip grow">{city.name}</b>
                <IconButton icon={ChevronUp} label={`Move ${city.name} up`} disabled={!i} onClick={() => cities.set(moveItem(list, i, i - 1))} />
                <IconButton
                  icon={ChevronDown}
                  label={`Move ${city.name} down`}
                  disabled={i === list.length - 1}
                  onClick={() => cities.set(moveItem(list, i, i + 1))}
                />
                <IconButton
                  icon={X}
                  label={`Remove ${city.name}`}
                  onClick={() => {
                    cities.set(list.filter((other) => other !== city));
                    toast(`${city.name} removed`, () => cities.set(list));
                  }}
                />
              </div>
              <p className="view-big num">{format.format(there)}</p>
              <p className="row day-night">
                {day ? <Sun aria-hidden /> : <Moon aria-hidden />}
                {day ? "Day" : "Night"}
                <span className="muted">· {date.format(there)}</span>
              </p>
              <p className="caption">{difference(there, here)}</p>
            </li>
          );
        })}
      </ul>
      <p className="caption">Day means 6:00 to 18:00 there, not the true sunrise and sunset.</p>
    </div>
  );
}
