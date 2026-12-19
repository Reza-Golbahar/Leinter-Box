import type { AppData, ExportPayload } from '../types/models';
import { validateImportPayload, type ImportValidationResult } from './validation';

export function buildExportPayload(
  data: AppData,
  now: number = Date.now()
): ExportPayload {
  return {
    version: 1,
    exportedAt: now,
    decks: data.decks,
    cards: data.cards,
    clozeNotes: data.clozeNotes,
  };
}

export function serializeExportPayload(payload: ExportPayload): string {
  return JSON.stringify(payload, null, 2);
}

export function createExportFilename(now: number = Date.now()): string {
  const datePart = new Date(now).toISOString().slice(0, 10);
  return `leitner-box-backup-${datePart}.json`;
}

export function downloadJsonExport(data: AppData): void {
  const payload = buildExportPayload(data);
  const jsonText = serializeExportPayload(payload);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = createExportFilename(payload.exportedAt);
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export function parseAndValidateImportJson(jsonText: string): ImportValidationResult {
  if (jsonText.trim().length === 0) {
    return { ok: false, error: 'The selected file is empty.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      error: 'Invalid JSON syntax. Your current decks and flashcards were not changed.',
    };
  }

  return validateImportPayload(parsed);
}

export async function readFileAsText(
  file: File
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  try {
    const text = await file.text();
    return { ok: true, text };
  } catch {
    return { ok: false, error: 'Failed to read the selected file.' };
  }
}
