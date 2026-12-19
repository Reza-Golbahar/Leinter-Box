import { useRef, useState, type ChangeEvent } from 'react';
import { ConfirmModal } from '../components/ConfirmModal';
import { StatusBanner } from '../components/StatusBanner';
import { LEITNER_INTERVALS } from '../domain/leitner';
import { useAppState } from '../hooks/AppStateContext';
import {
  downloadJsonExport,
  parseAndValidateImportJson,
  readFileAsText,
} from '../storage/jsonIO';
import type { BoxNumber, ClozeNote, Deck, Flashcard, IntervalUnit } from '../types/models';

const BOX_NUMBERS: readonly BoxNumber[] = [1, 2, 3, 4, 5];

interface PendingImportData {
  fileName: string;
  decks: Deck[];
  cards: Flashcard[];
  clozeNotes: ClozeNote[];
}

export function SettingsPage() {
  const { data, setIntervalUnit, updateData } = useAppState();
  const unit: IntervalUnit = data.settings.intervalUnit;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [ioNotice, setIoNotice] = useState<{
    variant: 'success' | 'danger';
    message: string;
  } | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingImportData | null>(null);

  const applyImport = (incoming: PendingImportData) => {
    updateData((prev) => ({
      ...prev,
      decks: incoming.decks,
      cards: incoming.cards,
      clozeNotes: incoming.clozeNotes,
      activeSession: null,
    }));

    setIoNotice({
      variant: 'success',
      message: `Imported ${incoming.decks.length} ${
        incoming.decks.length === 1 ? 'deck' : 'decks'
      } and ${incoming.cards.length} ${
        incoming.cards.length === 1 ? 'flashcard' : 'flashcards'
      } from "${incoming.fileName}".`,
    });
  };

  const handleExport = () => {
    try {
      downloadJsonExport(data);
      setIoNotice({
        variant: 'success',
        message: `Exported ${data.decks.length} ${
          data.decks.length === 1 ? 'deck' : 'decks'
        } and ${data.cards.length} ${
          data.cards.length === 1 ? 'flashcard' : 'flashcards'
        } to JSON.`,
      });
    } catch {
      setIoNotice({
        variant: 'danger',
        message: 'Failed to generate JSON export file.',
      });
    }
  };

  const handleFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset input value so selecting the same file again still triggers onChange
    event.target.value = '';
    if (!file) return;

    setIoNotice(null);
    setIsReadingFile(true);

    const readResult = await readFileAsText(file);
    setIsReadingFile(false);

    if (!readResult.ok) {
      setIoNotice({ variant: 'danger', message: readResult.error });
      return;
    }

    const validation = parseAndValidateImportJson(readResult.text);
    if (!validation.ok) {
      setIoNotice({
        variant: 'danger',
        message: `Import rejected: ${validation.error}`,
      });
      return;
    }

    const incoming: PendingImportData = {
      fileName: file.name,
      decks: validation.data.decks,
      cards: validation.data.cards,
      clozeNotes: validation.data.clozeNotes,
    };

    const hasExistingData =
      data.decks.length > 0 || data.cards.length > 0 || data.activeSession !== null;

    if (hasExistingData) {
      setPendingImport(incoming);
    } else {
      applyImport(incoming);
    }
  };

  const handleConfirmImport = () => {
    if (!pendingImport) return;
    applyImport(pendingImport);
    setPendingImport(null);
  };

  return (
    <div className="page-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">
            Configure Leitner review intervals and back up or restore your data.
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

      <section className="surface-card page-stack" aria-label="Data import and export">
        <div>
          <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>
            Backup &amp; Restore (JSON)
          </h2>
          <p className="page-subtitle">
            Export all decks and flashcards to a JSON file, or import a validated backup.
            Malformed or incomplete files are rejected without modifying your current data.
          </p>
        </div>

        {ioNotice && (
          <StatusBanner
            variant={ioNotice.variant}
            message={ioNotice.message}
            onDismiss={() => setIoNotice(null)}
          />
        )}

        <div className="meta-row">
          <span className="badge badge-neutral">
            {data.decks.length} {data.decks.length === 1 ? 'deck' : 'decks'}
          </span>
          <span className="badge badge-neutral">
            {data.cards.length} {data.cards.length === 1 ? 'flashcard' : 'flashcards'}
          </span>
          {data.clozeNotes.length > 0 && (
            <span className="badge badge-primary">
              {data.clozeNotes.length} cloze {data.clozeNotes.length === 1 ? 'note' : 'notes'}
            </span>
          )}
        </div>

        <div className="action-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleExport}
          >
            Export JSON Backup
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            disabled={isReadingFile}
            onClick={() => fileInputRef.current?.click()}
          >
            {isReadingFile ? 'Validating file...' : 'Import JSON Backup'}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            aria-label="Import JSON backup file"
            onChange={handleFileSelected}
          />
        </div>
      </section>

      <ConfirmModal
        open={pendingImport !== null}
        title="Replace current data with backup?"
        message={
          pendingImport
            ? `Validated "${pendingImport.fileName}" (${pendingImport.decks.length} ${
                pendingImport.decks.length === 1 ? 'deck' : 'decks'
              }, ${pendingImport.cards.length} ${
                pendingImport.cards.length === 1 ? 'flashcard' : 'flashcards'
              }). Importing will replace your current decks, flashcards, and clear any active study session.`
            : ''
        }
        confirmLabel="Replace & Import"
        danger
        onConfirm={handleConfirmImport}
        onCancel={() => setPendingImport(null)}
      />
    </div>
  );
}
