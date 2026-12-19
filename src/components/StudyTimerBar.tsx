import type { TimerSnapshot } from '../domain/timer';

interface StudyTimerBarProps {
  timer: TimerSnapshot;
}

export function StudyTimerBar({ timer }: StudyTimerBarProps) {
  const isDangerState = timer.isWarning || timer.isExpired;

  return (
    <div
      className={`timer-box ${isDangerState ? 'is-warning' : ''}`}
      role="timer"
      aria-live={isDangerState ? 'assertive' : 'off'}
    >
      <div className="timer-header">
        <span className="timer-label">
          {isDangerState ? 'Hurry! Almost out of time' : 'Time remaining'}
        </span>
        <span className="timer-value">{timer.remainingSeconds}s</span>
      </div>
      <div className="timer-track" aria-hidden="true">
        <div
          className="timer-fill"
          style={{ width: `${timer.progressPercent}%` }}
        />
      </div>
    </div>
  );
}
