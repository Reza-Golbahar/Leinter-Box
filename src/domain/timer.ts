export const TIMED_CARD_DURATION_MS = 15_000;
export const TIMED_WARNING_THRESHOLD_MS = 5_000;

export interface TimerSnapshot {
  remainingMs: number;
  remainingSeconds: number;
  progressPercent: number;
  isWarning: boolean;
  isExpired: boolean;
}

export function createTimerDeadline(
  now: number,
  durationMs: number = TIMED_CARD_DURATION_MS
): number {
  return now + durationMs;
}

export function getTimerSnapshot(
  deadline: number,
  now: number,
  durationMs: number = TIMED_CARD_DURATION_MS,
  warningThresholdMs: number = TIMED_WARNING_THRESHOLD_MS
): TimerSnapshot {
  const remainingMs = Math.max(0, deadline - now);
  const remainingSeconds = Math.ceil(remainingMs / 1000);
  const progressPercent =
    durationMs <= 0 ? 0 : Math.min(100, Math.max(0, (remainingMs / durationMs) * 100));

  return {
    remainingMs,
    remainingSeconds,
    progressPercent,
    isWarning: remainingMs > 0 && remainingMs <= warningThresholdMs,
    isExpired: remainingMs <= 0,
  };
}

export function createFullTimerSnapshot(
  durationMs: number = TIMED_CARD_DURATION_MS
): TimerSnapshot {
  const safeDuration = Math.max(0, durationMs);
  return {
    remainingMs: safeDuration,
    remainingSeconds: Math.ceil(safeDuration / 1000),
    progressPercent: 100,
    isWarning: false,
    isExpired: safeDuration <= 0,
  };
}
