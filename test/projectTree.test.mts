import assert from "node:assert/strict";
import { test } from "node:test";
import { matchesFilter } from "../src/sidebar/projectFilter.ts";

const plain = { git: false, appwrite: false };

test("plain projects match the all filter and no git or appwrite filter", () => {
  assert.equal(matchesFilter(plain, "all"), true);
  assert.equal(matchesFilter(plain, "git"), false);
  assert.equal(matchesFilter(plain, "appwrite"), false);
});

test("git and appwrite filters honour project kinds", () => {
  assert.equal(matchesFilter({ git: true, appwrite: false }, "git"), true);
  assert.equal(matchesFilter({ git: false, appwrite: true }, "appwrite"), true);
  assert.equal(matchesFilter({ git: true, appwrite: true }, "all"), true);
});