import assert from "node:assert/strict";
import { test } from "node:test";
import { firstUnavailable, listingFields, matchDraftItems, rankedListings } from "../src/lib/requestItems.ts";

test("a retry recognizes saved ranked preferences without a legacy listing", () => {
  const row = { category: { id: 2 }, preferred_listing: null, supplier_preferences: [
    { priority: 2, listing: { id: 5 } }, { priority: 1, listing: { id: 3 } },
  ] };
  assert.deepEqual(rankedListings(row).map(l => l.id), [3, 5]);
  const { pairs, remaining } = matchDraftItems([row], [{ categoryId: 2, listingId: 3 }]);
  assert.equal(pairs[0].existing, row);
  assert.deepEqual(remaining, []);
});

test("changing supplier reuses the draft row and preserves other exact matches", () => {
  const rows = [1, 2].map(id => ({ category: { id: 2 }, preferred_listing: { id } }));
  const { pairs } = matchDraftItems(rows, [
    { categoryId: 2, listingId: 4 }, { categoryId: 2, listingId: 1 }, { categoryId: 3, listingId: 2 },
  ]);
  assert.deepEqual(pairs.map(p => p.existing), [rows[1], rows[0], undefined]);
});

test("single supplier uses the listing ID and backups retain priority order", () => {
  assert.deepEqual(listingFields([10]), { preferred_listing_id: 10 });
  assert.deepEqual(listingFields([10, 2]), { preferred_listing_ids: [10, 2] });
  assert.deepEqual(listingFields(undefined), {});
});

test("listing 10 serves Bengali Market but not Akola Bazar", async () => {
  const item = { listingId: 10 };
  const lookup = async () => ({ cities: [{ id: 2, name: "Bengali Market" }] });
  assert.equal((await firstUnavailable([item], 66095, lookup)).item, item);
  assert.equal(await firstUnavailable([item], 2, lookup), undefined);
});

test("identify an unavailable backup without dropping the primary", async () => {
  const backup = { id: 10, title: "Photographer" };
  const item = { listingId: 3, backups: [backup] };
  const result = await firstUnavailable([item], 66095, async id =>
    id === 3 ? { cities: [{ id: 66095, name: "Akola Bazar" }] } : null);
  assert.equal(result.backup, backup);
  assert.equal(item.listingId, 3);
});

test("an inconclusive public lookup defers to authenticated validation", async () => {
  assert.equal(await firstUnavailable([{ listingId: 10 }], 2, async () => undefined), undefined);
});

test("nationwide listings work as either primary or backup even without matching city IDs", async () => {
  const item = { listingId: 10, backups: [{ id: 11, title: "Backup" }] };
  const match = await firstUnavailable([item], 66095, async id => ({
    serves_all_cities: true,
    cities: id === 10 ? [] : [{ id: 2, name: "Bengali Market" }],
  }));
  assert.equal(match, undefined);
});

test("an empty service area alone never implies nationwide coverage", async () => {
  const item = { listingId: 10 };
  const result = await firstUnavailable([item], 66095, async () => ({ serves_all_cities: false, cities: [] }));
  assert.equal(result.item, item);
});
