import assert from "node:assert/strict";
import { test } from "node:test";
import { describeVenue, emptyVenue, readVenue, venueReady, validVenueRate } from "../src/lib/venueDetails.ts";

const details = { type: "Banquet hall", capacity: "350", address: "Park Road, Pune", setting: "Indoor" };

test("venue data survives saving and editing without duplicate fields", () => {
  const description = "A hall with parking.\nCatering available.";
  const saved = describeVenue(description, details);
  const parsed = readVenue(saved.replaceAll("\n", "\r\n"));
  assert.deepEqual(parsed, { description, venue: details });
  assert.equal(describeVenue(parsed.description, parsed.venue), saved);
  assert.deepEqual(readVenue(description), { description, venue: emptyVenue });
});

test("partial drafts retain values and require valid fields for approval", () => {
  const partial = { ...emptyVenue, type: "Lawn" };
  assert.deepEqual(readVenue(describeVenue("", partial).trim()).venue, partial);
  assert.equal(venueReady(partial), false);
  assert.equal(venueReady(details), true);
  for (const capacity of ["-1", "0", "1.5", "", "many"]) {
    assert.equal(venueReady({ ...details, capacity }), false);
  }
});

test("optional venue rates survive editing without changing legacy descriptions", () => {
  const venue = { ...details, veg: "850.50", nonVeg: "1150", rental: "50000" };
  assert.deepEqual(readVenue(describeVenue("Evening bookings", venue)), { description: "Evening bookings", venue });
  for (const value of ["-1","0","4.555","1e3",""]) assert.equal(validVenueRate(value), false);
  assert.equal(validVenueRate("850.50"), true);
});
