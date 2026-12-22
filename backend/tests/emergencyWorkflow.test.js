import test from "node:test";
import assert from "node:assert/strict";
import {
  canTransitionSOSStatus,
  clampSuggestedPriority,
  normalizeSOSStatus,
} from "../src/services/emergencyWorkflow.js";

test("legacy alert states normalize into the supported emergency workflow", () => {
  assert.equal(normalizeSOSStatus("read"), "acknowledged");
  assert.equal(normalizeSOSStatus("active"), "in_progress");
  assert.equal(normalizeSOSStatus("completed"), "resolved");
});

test("emergency status transitions allow normal progress and reopening only from resolved", () => {
  assert.equal(canTransitionSOSStatus("pending", "acknowledged"), true);
  assert.equal(canTransitionSOSStatus("acknowledged", "dispatched"), true);
  assert.equal(canTransitionSOSStatus("resolved", "reopened"), true);
  assert.equal(canTransitionSOSStatus("pending", "on_scene"), false);
  assert.equal(canTransitionSOSStatus("dispatched", "pending"), false);
  assert.equal(canTransitionSOSStatus("in_progress", "reopened"), false);
});

test("AI priority suggestions cannot lower a recorded or rule-urgent priority", () => {
  assert.equal(clampSuggestedPriority("critical", "low", false), "critical");
  assert.equal(clampSuggestedPriority("high", "medium", false), "high");
  assert.equal(clampSuggestedPriority("low", "low", true), "high");
  assert.equal(clampSuggestedPriority("low", "critical", true), "critical");
});