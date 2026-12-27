import type { AgentRunState } from "./types";

/**
 * Explicit transition map for XTrack's stateful agent run lifecycle.
 * Preserves `lastSuccessfulStage` whenever transitioning into `FAILED`.
 */
export const ALLOWED_AGENT_TRANSITIONS: Record<
  AgentRunState,
  readonly AgentRunState[]
> = {
  RECEIVED: ["CLASSIFIED", "CONTEXT_RETRIEVED", "FAILED", "CANCELLED"],
  CLASSIFIED: ["CONTEXT_RETRIEVED", "NEEDS_INFORMATION", "FAILED", "CANCELLED"],
  CONTEXT_RETRIEVED: [
    "EVIDENCE_CHECKED",
    "NEEDS_INFORMATION",
    "COMPLETED",
    "FAILED",
    "CANCELLED",
  ],
  EVIDENCE_CHECKED: [
    "NEEDS_INFORMATION",
    "READY_FOR_DRAFT",
    "COMPLETED",
    "FAILED",
    "CANCELLED",
  ],
  NEEDS_INFORMATION: [
    "CONTEXT_RETRIEVED",
    "READY_FOR_DRAFT",
    "COMPLETED",
    "FAILED",
    "CANCELLED",
  ],
  READY_FOR_DRAFT: ["PENDING_APPROVAL", "NEEDS_INFORMATION", "FAILED", "CANCELLED"],
  PENDING_APPROVAL: ["APPROVED_FOR_EXPORT", "COMPLETED", "FAILED", "CANCELLED"],
  APPROVED_FOR_EXPORT: ["EXPORTED", "FAILED", "CANCELLED"],
  EXPORTED: ["COMPLETED"],
  COMPLETED: [],
  FAILED: ["CLASSIFIED", "CONTEXT_RETRIEVED", "CANCELLED"],
  CANCELLED: [],
};

export function canTransitionAgentState(
  from: AgentRunState,
  to: AgentRunState,
): boolean {
  return ALLOWED_AGENT_TRANSITIONS[from].includes(to);
}

export class AgentStateTracker {
  private current: AgentRunState = "RECEIVED";
  private lastSuccessful: AgentRunState = "RECEIVED";

  constructor(initial: AgentRunState = "RECEIVED") {
    this.current = initial;
    if (initial !== "FAILED" && initial !== "CANCELLED") {
      this.lastSuccessful = initial;
    }
  }

  get state(): AgentRunState {
    return this.current;
  }

  get lastSuccessfulStage(): AgentRunState {
    return this.lastSuccessful;
  }

  transition(next: AgentRunState): AgentRunState {
    if (next === this.current) return this.current;
    if (!canTransitionAgentState(this.current, next)) {
      throw new Error(
        `Invalid agent state transition: ${this.current} -> ${next}`,
      );
    }
    this.current = next;
    if (next !== "FAILED" && next !== "CANCELLED") {
      this.lastSuccessful = next;
    }
    return this.current;
  }

  fail(): { status: "FAILED"; lastSuccessfulStage: AgentRunState } {
    if (this.current !== "FAILED") {
      this.current = "FAILED";
    }
    return {
      status: "FAILED",
      lastSuccessfulStage: this.lastSuccessful,
    };
  }
}

export function isTerminalAgentState(state: AgentRunState): boolean {
  return (
    state === "COMPLETED" ||
    state === "FAILED" ||
    state === "CANCELLED" ||
    state === "EXPORTED"
  );
}
