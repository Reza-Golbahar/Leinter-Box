import { LEITNER_INTERVALS } from '../domain/leitner';
import { useAppState } from '../hooks/AppStateContext';
import type { BoxNumber, IntervalUnit } from '../types/models';

const BOX_NUMBERS: readonly BoxNumber[] = [1, 2, 3, 4, 5];

export function SettingsPage() {
  const { data, setIntervalUnit } = useAppState();
  const unit: IntervalUnit = data.settings.intervalUnit;

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Configure Leitner review intervals. Changes are saved automatically.
          </p>
        </div>
      </div>

      <section className="surface-card form-grid" aria-label="Review interval unit">
        <div>
          <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>
            Review Interval Mode
          </h2>
          <p className="page-subtitle">
            Switch to minute-based intervals to test card promotion and due scheduling quickly.
          </p>
        </div>

        <div className="radio-card-group" role="radiogroup" aria-label="Interval unit">
          <label className={`radio-card ${unit === 'days' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="intervalUnit"
              value="days"
              checked={unit === 'days'}
              onChange={() => setIntervalUnit('days')}
            />
            <div>
              <strong>Standard Mode (Days)</strong>
              <p className="page-subtitle">
                Boxes 1–5 schedule reviews after 1, 2, 4, 8, and 16 days.
              </p>
            </div>
          </label>

          <label className={`radio-card ${unit === 'minutes' ? 'selected' : ''}`}>
            <input
              type="radio"
              name="intervalUnit"
              value="minutes"
              checked={unit === 'minutes'}
              onChange={() => setIntervalUnit('minutes')}
            />
            <div>
              <strong>Test Mode (Minutes)</strong>
              <p className="page-subtitle">
                Boxes 1–5 schedule reviews after 1, 2, 4, 8, and 16 minutes.
              </p>
            </div>
          </label>
        </div>

        <table className="schedule-table">
          <thead>
            <tr>
              <th>Leitner Box</th>
              <th>Next Review Interval ({unit === 'minutes' ? 'Test Mode' : 'Standard'})</th>
            </tr>
          </thead>
          <tbody>
            {BOX_NUMBERS.map((box) => {
              const amount = LEITNER_INTERVALS[box];
              const label =
                unit === 'minutes'
                  ? `${amount} ${amount === 1 ? 'minute' : 'minutes'}`
                  : `${amount} ${amount === 1 ? 'day' : 'days'}`;
              return (
                <tr key={box}>
                  <td>Box {box}</td>
                  <td>{label}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    </div>
  );
}
