import assert from "node:assert/strict";
import { test } from "node:test";
import { selectFeaturedRecords } from "../src/lib/content/featured.ts";

test("empty featured IDs use record defaults while explicit IDs control selection and order", () => {
  const records = [
    { id: "first", featured: true },
    { id: "second", featured: false },
    { id: "third", featured: true },
    { id: "fourth" },
  ];

  assert.deepEqual(selectFeaturedRecords(records, []), [
    records[0],
    records[2],
    records[3],
  ]);
  assert.deepEqual(selectFeaturedRecords(records, ["second", "first"]), [
    records[1],
    records[0],
  ]);
  assert.deepEqual(selectFeaturedRecords(records, ["missing"]), []);
});
