import assert from "node:assert/strict";
import { test } from "node:test";
import { describeChoices, choiceIds, readChoices } from "../src/lib/listingChoices.ts";
import { describeVenue, emptyVenue, readVenue } from "../src/lib/venueDetails.ts";

test("catalogue IDs stay separate from manually entered listing values", () => {
  const events = [{id:1, name:"Marriage"}, {name:"Alumni reunion"}, {name:"Book launch"}];
  const cities = [{id:2, name:"Pune, Maharashtra"}, {name:"Example City, Kerala"}];
  const description = "First paragraph\n\nSecond paragraph";
  assert.deepEqual(choiceIds(events), [1]);
  assert.deepEqual(choiceIds(cities), [2]);
  const saved = describeChoices(description, events, cities);
  assert.deepEqual(readChoices(saved), {description, events:events.slice(1), cities:cities.slice(1)});
  assert.equal(describeChoices(description, [], []), description);
});

test("manually added events also survive a venue edit", () => {
  const events = [{name:"Music festival"}];
  const saved = describeVenue(describeChoices("", events, []), emptyVenue);
  assert.deepEqual(readChoices(readVenue(saved).description), {description:"", events, cities:[]});
});
