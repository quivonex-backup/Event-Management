import test from "node:test";
import assert from "node:assert/strict";
import { describeLocations, readLocations } from "../src/lib/locationRates.ts";
import { describeMenus, readMenus } from "../src/lib/listingMenus.ts";

test("optional locations leave an ordinary service unchanged", () => {
  assert.deepEqual(readLocations(describeLocations("Service", [])), { description: "Service", rates: [] });
});

test("inside and outside rates round trip alongside menus", () => {
  const rates = [
    { name: "Marriage hall", inside: "100000", outside: "20000" },
    { name: "Garden", inside: "", outside: "9000" },
    { name: "Hotel", inside: "8500.50", outside: "" },
  ];
  const menus = [{ name: "Dinner", price: "800", items: "Dessert" }];
  const saved = describeMenus(describeLocations("Details", rates), menus);
  const parsed = readMenus(saved);
  assert.deepEqual(parsed.menus, menus);
  assert.deepEqual(readLocations(parsed.description), { description: "Details", rates });
});
