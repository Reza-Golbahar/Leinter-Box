import { useMemo, useState, type FormEvent } from 'react';
import { matchClozeBlanks, parseClozeText } from '../domain/cloze';
import type { Flashcard } from '../types/models';

interface ClozeFormProps {
  initialText?: string;
  existingCards?: readonly Flashcard[];
  submitLabel: string;
  onSubmit: (sourceText: string) => { ok: true } | { ok: false; error: string };
  onCancel?: () => void;
}

export function ClozeForm({
  initialText = '',
  existingCards,
  submitLabel,
  onSubmit,
  onCancel,
}: ClozeFormProps) {
  const [sourceText, setSourceText] = useState(initialText);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const parsed = useMemo(() => {
    if (sourceText.trim().length === 0) return null;
    return parseClozeText(sourceText);
  }, [sourceText]);

  const diffSummary = useMemo(() => {
    if (!existingCards || !parsed || !parsed.ok) return null;
    return matchClozeBlanks(existingCards, parsed.blanks);
  }, [existingCards, parsed]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = onSubmit(sourceText);
    if (!result.ok) {
      setSubmitError(result.error);
      return;
    }
    setSubmitError(null);
    if (!existingCards) {
      setSourceText('');
    }
  };

  return (
    <form className="form-grid" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label htmlFor={existingCards ? 'edit-cloze-source' : 'new-cloze-source'} className="field-label">
          Cloze text (wrap each blank in <code>[[...]]</code>)
        </label>
        <textarea
          id={existingCards ? 'edit-cloze-source' : 'new-cloze-source'}
          className="textarea"
          placeholder="Example: پایتخت ایران [[تهران]] است  — or —  HTTP status [[404]] means [[Not Found]]."
          value={sourceText}
          onChange={(event) => {
            setSourceText(event.target.value);
            if (submitError) setSubmitError(null);
          }}
        />
      </div>

      {submitError && (
        <p className="form-error" role="alert">
          {submitError}
        </p>
      )}

      {!submitError && parsed && !parsed.ok && (
        <p className="form-error">{parsed.error}</p>
      )}

      {parsed && parsed.ok && (
        <div className="cloze-preview-box">
          <div className="meta-row">
            <span className="badge badge-primary">
              {parsed.blanks.length} {parsed.blanks.length === 1 ? 'card' : 'cards'} generated
            </span>
            {diffSummary && (
              <>
                <span className="badge badge-success">
                  {diffSummary.kept.length} preserved (box unchanged)
                </span>
                {diffSummary.added.length > 0 && (
                  <span className="badge badge-primary">
                    +{diffSummary.added.length} new (Box 1)
                  </span>
                )}
                {diffSummary.removed.length > 0 && (
                  <span className="badge badge-warning">
                    -{diffSummary.removed.length} removed
                  </span>
                )}
              </>
            )}
          </div>

          <ul className="cloze-preview-list">
            {parsed.blanks.map((blank) => (
              <li key={`${blank.index}-${blank.answer}`} className="cloze-preview-item">
                <span>{blank.question}</span>
                <span className="badge badge-neutral">Answer: {blank.answer}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="action-row">
        <button type="submit" className="btn btn-primary">
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
