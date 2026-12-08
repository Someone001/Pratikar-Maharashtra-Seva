export const NOTES_MODE_STORAGE_KEY = 'pratikar_notes_mode';

export function isNotesModeActive(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.location.hash.startsWith('#/notes')) {
      return true;
    }
    return localStorage.getItem(NOTES_MODE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function applyDocumentBranding(_notesMode?: boolean): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-notes-mode', _notesMode ? 'true' : 'false');
  document.title = 'Notes';

  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', '#FAF6EE');
  }

  const descMeta = document.querySelector('meta[name="description"]');
  if (descMeta) {
    descMeta.setAttribute('content', 'Simple notes');
  }

  const iconLink = document.querySelector('link[rel="icon"]');
  if (iconLink) {
    iconLink.setAttribute('href', 'icons/notes-favicon.svg');
  }

  const appleLink = document.querySelector('link[rel="apple-touch-icon"]');
  if (appleLink) {
    appleLink.setAttribute('href', 'icons/notes-apple-touch-icon.png');
  }
}

export function setNotesModeActive(active: boolean): void {
  if (typeof window !== 'undefined') {
    try {
      if (active) {
        localStorage.setItem(NOTES_MODE_STORAGE_KEY, '1');
      } else {
        localStorage.removeItem(NOTES_MODE_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }
  applyDocumentBranding(active);
}
