import type { AppData } from '../types/models';
import { createDefaultAppData, recoverAppData } from './validation';

export const STORAGE_KEY = 'leitner_box_app_data_v1';

export interface LoadStorageResult {
  data: AppData;
  warning: string | null;
}

export function loadAppData(): LoadStorageResult {
  let rawText: string | null;
  try {
    rawText = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return {
      data: createDefaultAppData(),
      warning: 'Could not access browser storage. Running with temporary in-memory data.',
    };
  }

  if (rawText === null || rawText.trim() === '') {
    return { data: createDefaultAppData(), warning: null };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      data: createDefaultAppData(),
      warning: 'Saved data was corrupted (invalid JSON) and could not be read. Started with a clean state.',
    };
  }

  const { data, issues } = recoverAppData(parsed);
  return {
    data,
    warning: issues.length > 0 ? issues.join(' ') : null,
  };
}

export type SaveStorageResult = { ok: true } | { ok: false; error: string };

export function saveAppData(data: AppData): SaveStorageResult {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Failed to save data to LocalStorage (storage may be full or restricted).',
    };
  }
}
