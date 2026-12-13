import { test } from "node:test";
import assert from "node:assert/strict";
import { isServerMissing } from "./serverMissing.ts";

test("missing function from the screenshot counts as missing server", () => {
  assert.equal(isServerMissing(new Error("Could not find the function public.buddy_admin_hatch(_family, _pro, _shiny, _species, _tier) in the schema cache")), true);
});
test("missing table and PostgREST codes count as missing server", () => {
  assert.equal(isServerMissing(new Error("Could not find the table 'public.buddy_gifts' in the schema cache")), true);
  assert.equal(isServerMissing({ code: "PGRST202", message: "x" }), true);
  assert.equal(isServerMissing({ code: "PGRST205", message: "x" }), true);
});
test("business errors are not a missing server", () => {
  assert.equal(isServerMissing(new Error("forbidden")), false);
  assert.equal(isServerMissing(new Error("past_day")), false);
  assert.equal(isServerMissing(null), false);
  assert.equal(isServerMissing("Failed to fetch"), false);
});
