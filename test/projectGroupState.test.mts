import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canDeleteUserProjectGroup,
  planSidebarSections,
} from "../src/sidebar/projectGroupState.ts";

test("favourites and groups partition the sidebar without duplicates", () => {
  const groups = [
    { id: "g1", name: "Work" },
    { id: "g2", name: "Empty" },
  ];
  const ordered = ["/a", "/b", "/c", "/d"];
  const favourites = new Set(["/a", "/c"]);
  const assignments = { "/b": "g1" };
  const plan = planSidebarSections(groups, ordered, favourites, assignments);
  assert.deepEqual(plan.pathsInFavourites, ["/a", "/c"]);
  assert.deepEqual(plan.pathsInGroup("g1"), ["/b"]);
  assert.deepEqual(plan.pathsInGroup("g2"), []);
  assert.deepEqual(plan.ungroupedPaths, ["/d"]);
  assert.equal(plan.sections[0]?.kind, "favourites");
  assert.equal(plan.sections[1]?.kind, "group");
});

test("a group can only be deleted when it has no projects", () => {
  assert.equal(canDeleteUserProjectGroup("g1", { "/p": "g1" }), false);
  assert.equal(canDeleteUserProjectGroup("g1", { "/p": "g2" }), true);
  assert.equal(canDeleteUserProjectGroup("g1", {}), true);
});
