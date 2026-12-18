import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyTiming, periodAt, periods, readRequestNotes, requestNotes } from "../src/lib/eventTiming.ts";

test("time of day includes midnight and noon", () => {
  assert.deepEqual(
    ["00:00", "05:00", "11:59", "12:00", "16:59", "17:00", "20:59", "21:00"].map(periodAt),
    ["Night", "Morning", "Morning", "Afternoon", "Afternoon", "Evening", "Evening", "Night"],
  );
});

test("timing survives repeated edits without changing other notes", () => {
  const timings = periods.map(period => ({ ...emptyTiming, period }));
  for (const endTime of ["", "22:00", "01:00"]) {
    timings.push({ period: "Evening", startTime: "18:30", endTime });
  }
  for (const timing of timings) {
    const details = { ...timing, notes: "Vegetarian menu\nRamp access" };
    const saved = requestNotes(details);
    assert.equal(saved.includes("(next day)"), timing.endTime === "01:00");
    const restored = readRequestNotes(saved.replaceAll("\n", "\r\n"));
    assert.deepEqual(restored, details);
    assert.equal(requestNotes(restored), saved);
  }
});

test("older drafts retain free-form notes", () => {
  for (const notes of ["", "Lunch at noon", "Event timing: check with family"]) {
    assert.deepEqual(readRequestNotes(notes), { ...emptyTiming, notes });
    assert.equal(requestNotes({ ...emptyTiming, notes }), notes);
  }
});
