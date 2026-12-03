// Best-effort local cache of unsaved dashboard edits, so typed details
// survive switching sections and page reloads. The database is only written
// when the user presses Save, which clears the cache for that section.

export function loadDraft<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function saveDraft<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable or full — drafts are best-effort.
  }
}

export function clearDraft(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function draftKey(userId: string, section: string): string {
  return `bioqr.draft.${section}.${userId}`;
}
