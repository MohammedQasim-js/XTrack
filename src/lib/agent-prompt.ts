/**
 * Carries a suggested prompt from another workspace page to the AI Agent
 * composer. The prompt only pre-fills the input; it is never sent
 * automatically. Storage lives in this browser tab and nothing is saved.
 */
const STORAGE_KEY = "xtrack.agent.pending-prompt";

/** Suggested prompts shared by the Overview ask box and the AI Agent page. */
export const SUGGESTED_PROMPTS = [
  "Check my warranty.",
  "Show upcoming renewals.",
  "Prepare a claim request.",
  "Find missing warranty information.",
] as const;

export function stageAgentPrompt(prompt: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, prompt);
  } catch {
    //session storage can be blocked; the Agent page still works without it
  }
}

export function takeAgentPrompt(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const prompt = window.sessionStorage.getItem(STORAGE_KEY);
    window.sessionStorage.removeItem(STORAGE_KEY);
    return prompt;
  } catch {
    return null;
  }
}
