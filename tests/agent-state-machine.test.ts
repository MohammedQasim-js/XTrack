import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  AgentStateTracker,
  canTransitionAgentState,
  isTerminalAgentState,
} from "../src/lib/agent/state-machine";

describe("agent run state machine", () => {
  it("walks the full warranty claim happy path", () => {
    const tracker = new AgentStateTracker("RECEIVED");
    assert.equal(tracker.transition("CLASSIFIED"), "CLASSIFIED");
    assert.equal(tracker.transition("CONTEXT_RETRIEVED"), "CONTEXT_RETRIEVED");
    assert.equal(tracker.transition("EVIDENCE_CHECKED"), "EVIDENCE_CHECKED");
    assert.equal(tracker.transition("READY_FOR_DRAFT"), "READY_FOR_DRAFT");
    assert.equal(tracker.transition("PENDING_APPROVAL"), "PENDING_APPROVAL");
    assert.equal(
      tracker.transition("APPROVED_FOR_EXPORT"),
      "APPROVED_FOR_EXPORT",
    );
    assert.equal(tracker.transition("EXPORTED"), "EXPORTED");
    assert.equal(tracker.transition("COMPLETED"), "COMPLETED");
    assert.equal(tracker.lastSuccessfulStage, "COMPLETED");
    assert.equal(isTerminalAgentState(tracker.state), true);
  });

  it("preserves lastSuccessfulStage when failing mid-workflow", () => {
    const tracker = new AgentStateTracker("RECEIVED");
    tracker.transition("CLASSIFIED");
    tracker.transition("CONTEXT_RETRIEVED");
    tracker.transition("EVIDENCE_CHECKED");
    const failure = tracker.fail();
    assert.equal(failure.status, "FAILED");
    assert.equal(failure.lastSuccessfulStage, "EVIDENCE_CHECKED");
    assert.equal(tracker.state, "FAILED");
    assert.equal(tracker.lastSuccessfulStage, "EVIDENCE_CHECKED");
  });

  it("rejects illegal state jumps", () => {
    const tracker = new AgentStateTracker("RECEIVED");
    assert.equal(canTransitionAgentState("RECEIVED", "EXPORTED"), false);
    assert.throws(() => tracker.transition("EXPORTED"));
  });

  it("supports clarification pause and cancellation", () => {
    const tracker = new AgentStateTracker("RECEIVED");
    tracker.transition("CLASSIFIED");
    tracker.transition("NEEDS_INFORMATION");
    assert.equal(tracker.lastSuccessfulStage, "NEEDS_INFORMATION");
    tracker.transition("CONTEXT_RETRIEVED");
    tracker.transition("CANCELLED");
    assert.equal(tracker.state, "CANCELLED");
    assert.equal(tracker.lastSuccessfulStage, "CONTEXT_RETRIEVED");
  });
});
