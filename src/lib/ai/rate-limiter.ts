import "server-only";

const COOLDOWN_MS = 10_000; // Minimum 10s between live Decider calls per user
const MINUTE_WINDOW_MS = 60_000;
const HOUR_WINDOW_MS = 3_600_000;
const MAX_PER_MINUTE = 5;
const MAX_PER_HOUR = 20;

const userTimestamps = new Map<string, number[]>();

export interface RateLimitCheck {
  allowed: boolean;
  retryAfterSeconds: number;
  reason?: string;
  cooldownSeconds: number;
}

/**
 * Per-user sliding-window & cooldown limiter to keep interactive OpenRouter
 * Decisions API usage safely within free-tier rate limits.
 * (Best-effort per server instance; complements provider-side 429 handling.)
 */
export function checkAgentRateLimit(userId: string): RateLimitCheck {
  const now = Date.now();
  const prior = (userTimestamps.get(userId) ?? []).filter(
    (ts) => now - ts < HOUR_WINDOW_MS,
  );
  userTimestamps.set(userId, prior);

  const lastTs = prior.length > 0 ? prior[prior.length - 1] : null;
  if (lastTs !== null && now - lastTs < COOLDOWN_MS) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((COOLDOWN_MS - (now - lastTs)) / 1000),
    );
    return {
      allowed: false,
      retryAfterSeconds,
      cooldownSeconds: COOLDOWN_MS / 1000,
      reason: `Please wait ${retryAfterSeconds}s before sending another AI request (rate-limit protection).`,
    };
  }

  const lastMinuteCount = prior.filter((ts) => now - ts < MINUTE_WINDOW_MS).length;
  if (lastMinuteCount >= MAX_PER_MINUTE) {
    const oldestInMin = prior.find((ts) => now - ts < MINUTE_WINDOW_MS) ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((MINUTE_WINDOW_MS - (now - oldestInMin)) / 1000),
    );
    return {
      allowed: false,
      retryAfterSeconds,
      cooldownSeconds: COOLDOWN_MS / 1000,
      reason: `Reached the interactive limit (${MAX_PER_MINUTE} requests/min). Retry in ${retryAfterSeconds}s.`,
    };
  }

  if (prior.length >= MAX_PER_HOUR) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((HOUR_WINDOW_MS - (now - prior[0])) / 1000),
    );
    return {
      allowed: false,
      retryAfterSeconds,
      cooldownSeconds: COOLDOWN_MS / 1000,
      reason: `Reached the hourly limit (${MAX_PER_HOUR} requests/hour). Retry later.`,
    };
  }

  return {
    allowed: true,
    retryAfterSeconds: 0,
    cooldownSeconds: COOLDOWN_MS / 1000,
  };
}

export function recordAgentCall(userId: string): void {
  const now = Date.now();
  const prior = (userTimestamps.get(userId) ?? []).filter(
    (ts) => now - ts < HOUR_WINDOW_MS,
  );
  prior.push(now);
  userTimestamps.set(userId, prior);
}
