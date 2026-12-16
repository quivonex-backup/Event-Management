import test from "node:test";
import assert from "node:assert/strict";
import { describeMenus, readMenus } from "../src/lib/listingMenus.ts";
import { describeVenue, readVenue } from "../src/lib/venueDetails.ts";
import { describeChoices, readChoices } from "../src/lib/listingChoices.ts";

test("venue menus survive editing with manual cities and optional rates", () => {
  const menus = [{ name: "Classic", price: "850", items: "Rice" }, { name: "Premium", price: "1200.50", items: "" }];
  const cities = [{ name: "My town, Maharashtra" }];
  const venue = { type: "Garden", setting: "Outdoor", capacity: "300", address: "Main Road", veg: "800" };
  const saved = describeVenue(describeMenus(describeChoices("Welcome", [], cities), menus), venue);
  const parsed = readVenue(saved);
  assert.deepEqual(parsed.venue, venue);
  const result = readMenus(parsed.description);
  assert.deepEqual(result.menus, menus);
  assert.deepEqual(readChoices(result.description), { description: "Welcome", cities, events: [] });
  assert.deepEqual(readMenus(saved).menus, menus);
});
test("ordinary descriptions stay unchanged", () => {
  const description = "Menu pricing\nAsk us for options";
  assert.deepEqual(readMenus(describeMenus(description, [])), { description, menus: [] });
});
