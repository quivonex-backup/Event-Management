export const periods = ["Morning", "Afternoon", "Evening", "Night", "Full day", "Not decided"] as const;
export type EventTiming = {
  period: typeof periods[number] | "";
  startTime: string;
  endTime: string;
};

export const emptyTiming: EventTiming = { period: "", startTime: "", endTime: "" };

export function periodAt(time: string): EventTiming["period"] {
  if (!time) return "";
  if (time < "05:00" || time >= "21:00") return "Night";
  if (time < "12:00") return "Morning";
  return time < "17:00" ? "Afternoon" : "Evening";
}

export function describeTiming({ period, startTime, endTime }: EventTiming) {
  if (!startTime) return period;
  if (!endTime) return period + " from " + startTime;
  return period + " from " + startTime + " to " + endTime + (endTime < startTime ? " (next day)" : "");
}

// The request API stores timing in the first line of notes.
export function requestNotes(details: EventTiming & { notes: string }) {
  const timing = describeTiming(details);
  return [timing && "Event timing: " + timing, details.notes.trim()].filter(Boolean).join("\n");
}

export function readRequestNotes(notes = "") {
  const [first, ...rest] = notes.split(/\r?\n/);
  const match = /^Event timing: (.+?)(?: from ((?:[01]\d|2[0-3]):[0-5]\d)(?: to ((?:[01]\d|2[0-3]):[0-5]\d)(?: \(next day\))?)?)?$/.exec(first);
  const period = periods.find(value => value === match?.[1]);
  if (!period || !match) return { ...emptyTiming, notes };
  return { period, startTime: match[2] ?? "", endTime: match[3] ?? "", notes: rest.join("\n") };
}
