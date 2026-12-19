import { test } from "node:test";
import assert from "node:assert/strict";
import { pinOptions, activeTalukas } from "../src/lib/locationOptions.ts";

const state = { id: 15, name: "Maharashtra" };
const taluka = { id: 2624, name: "Koregaon" };
const bhose = { id: 56673, name: "Bhose", pincode: "415501", state, taluka };

test("one pincode with multiple villages never selects an arbitrary village", () => {
  const data = pinOptions([bhose, { ...bhose, id: 2, name: "Other" }], "415501");
  assert.equal(data.state.id, 15);
  assert.equal(data.taluka.id, 2624);
  assert.equal(data.city, undefined);
  assert.equal(data.talukas.length, 1);
});

test("pincode auto-fill ignores inactive, duplicate and unrelated results", () => {
  const data = pinOptions([bhose, bhose, { ...bhose, id: 5, is_active: false },
    { ...bhose, id: 6, pincode: "415502" }], "415501");
  assert.equal(data.city.id, 56673);
  assert.deepEqual(pinOptions([], "415501").places, []);
});

test("talukas stay within the state, with distinct IDs for namesakes", () => {
  const rows = [{...taluka, state_id: 15}, {...taluka, id: 3, state_id: 15},
    {...taluka, id: 9, state_id: 1}, {...taluka, id: 4, state_id: 15, is_active: false}];
  assert.deepEqual(activeTalukas(rows, 15).map(t => t.id), [2624, 3]);
  assert.equal(pinOptions([bhose, {...bhose, id: 4, taluka: rows[1]}], "415501").taluka, undefined);
});

test("pincode identifies Satara and filters out talukas in other Maharashtra districts", () => {
  const district = { id: 259, name: "Satara" };
  const other = { id: 260, name: "Other" };
  const place = { ...bhose, district };
  const same = pinOptions([place, { ...place, id: 7 }], "415501");
  assert.equal(same.district.id, 259);
  assert.equal(same.districts.length, 1);
  const mixed = pinOptions([place, { ...place, id: 8, district: other, taluka: { id: 99, name: "Another" } }], "415501");
  assert.equal(mixed.district, undefined);
  assert.deepEqual(activeTalukas(mixed.talukas, 15, 259).map(t => t.id), [2624]);
});
