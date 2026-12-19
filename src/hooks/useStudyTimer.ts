import { useEffect, useRef, useState } from 'react';
import {
  TIMED_CARD_DURATION_MS,
  TIMED_WARNING_THRESHOLD_MS,
  createFullTimerSnapshot,
  createTimerDeadline,
  getTimerSnapshot,
  type TimerSnapshot,
} from '../domain/timer';

interface UseStudyTimerOptions {
  enabled: boolean;
  resetKey: string;
  durationMs?: number;
  warningThresholdMs?: number;
  onExpire: (expiredKey: string) => void;
}

const TICK_INTERVAL_MS = 100;

export function useStudyTimer({
  enabled,
  resetKey,
  durationMs = TIMED_CARD_DURATION_MS,
  warningThresholdMs = TIMED_WARNING_THRESHOLD_MS,
  onExpire,
}: UseStudyTimerOptions): TimerSnapshot {
  const [timerState, setTimerState] = useState<{
    key: string;
    snapshot: TimerSnapshot;
  }>(() => ({
    key: resetKey,
    snapshot: createFullTimerSnapshot(durationMs),
  }));

  const onExpireRef = useRef(onExpire);
  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  const expiredKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const deadline = createTimerDeadline(Date.now(), durationMs);
    expiredKeyRef.current = null;

    let intervalId: number | null = null;

    const evaluate = () => {
      const next = getTimerSnapshot(deadline, Date.now(), durationMs, warningThresholdMs);
      setTimerState({ key: resetKey, snapshot: next });

      if (next.isExpired && expiredKeyRef.current !== resetKey) {
        expiredKeyRef.current = resetKey;
        if (intervalId !== null) {
          window.clearInterval(intervalId);
          intervalId = null;
        }
        onExpireRef.current(resetKey);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        evaluate();
      }
    };

    intervalId = window.setInterval(evaluate, TICK_INTERVAL_MS);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled, resetKey, durationMs, warningThresholdMs]);

  if (!enabled || timerState.key !== resetKey) {
    return createFullTimerSnapshot(durationMs);
  }

  return timerState.snapshot;
}
