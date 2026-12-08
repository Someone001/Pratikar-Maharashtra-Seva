import React, { useEffect, useMemo, useState } from 'react';
import { useI18n } from '../../lib/i18n';
import { useVault } from '../vault/VaultContext';
import {
  formatRelativeNoteDate,
  loadNotesStore,
  saveNotesStore,
  type ChecklistItem,
  type NoteFolder,
  type RealisticNote,
} from './notesData';

const SYSTEM_FONT = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';

type FolderFilter = 'all' | NoteFolder | 'deleted';

export const NotesAppView: React.FC = () => {
  const { t, language } = useI18n();
  const { lock } = useVault();

  const [notes, setNotes] = useState<RealisticNote[]>(() => loadNotesStore(language));
  const [folder, setFolder] = useState<FolderFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [draftFolder, setDraftFolder] = useState<NoteFolder>('personal');
  const [draftChecklist, setDraftChecklist] = useState<ChecklistItem[]>([]);
  const [newCheckItem, setNewCheckItem] = useState('');

  useEffect(() => {
    document.title = 'Notes';
  }, []);

  const persistNotes = (next: RealisticNote[]) => {
    setNotes(next);
    saveNotesStore(next);
  };

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedId) ?? null,
    [notes, selectedId],
  );

  const openNote = (note: RealisticNote) => {
    setSelectedId(note.id);
    setDraftTitle(note.title);
    setDraftBody(note.body);
    setDraftFolder(note.folder);
    setDraftChecklist(note.checklist ? note.checklist.map((c) => ({ ...c })) : []);
    setNewCheckItem('');
  };

  const handleNewNote = () => {
    const created: RealisticNote = {
      id: `note-${Date.now()}`,
      title: '',
      body: '',
      folder: folder === 'shopping' || folder === 'study' ? folder : 'personal',
      pinned: false,
      deleted: false,
      updatedAt: new Date().toISOString(),
    };
    const next = [created, ...notes];
    persistNotes(next);
    openNote(created);
  };

  const handleSaveEditor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    const next = notes.map((n) =>
      n.id === selectedId
        ? {
            ...n,
            title: draftTitle.trim() || t('notesApp.untitled'),
            body: draftBody,
            folder: draftFolder,
            checklist: draftChecklist.length > 0 ? draftChecklist : undefined,
            updatedAt: new Date().toISOString(),
          }
        : n,
    );
    persistNotes(next);
    setSelectedId(null);
  };

  const handleTogglePin = (id: string) => {
    const next = notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n));
    persistNotes(next);
  };

  const handleSoftDelete = (id: string) => {
    const next = notes.map((n) =>
      n.id === id
        ? { ...n, deleted: true, pinned: false, deletedAt: new Date().toISOString() }
        : n,
    );
    persistNotes(next);
    if (selectedId === id) setSelectedId(null);
  };

  const handleRestore = (id: string) => {
    const next = notes.map((n) =>
      n.id === id ? { ...n, deleted: false, deletedAt: undefined } : n,
    );
    persistNotes(next);
    if (selectedId === id) setSelectedId(null);
  };

  const handlePermanentDelete = (id: string) => {
    const next = notes.filter((n) => n.id !== id);
    persistNotes(next);
    if (selectedId === id) setSelectedId(null);
  };

  const handleToggleChecklistItem = (itemId: string) => {
    const updatedChecklist = draftChecklist.map((c) =>
      c.id === itemId ? { ...c, checked: !c.checked } : c,
    );
    setDraftChecklist(updatedChecklist);
    if (selectedId) {
      const next = notes.map((n) =>
        n.id === selectedId
          ? { ...n, checklist: updatedChecklist, updatedAt: new Date().toISOString() }
          : n,
      );
      persistNotes(next);
    }
  };

  const handleAddChecklistItem = () => {
    const trimmed = newCheckItem.trim();
    if (!trimmed) return;
    const item: ChecklistItem = {
      id: `chk-${Date.now()}`,
      text: trimmed,
      checked: false,
    };
    setDraftChecklist([...draftChecklist, item]);
    setNewCheckItem('');
  };

  const visibleNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (folder === 'deleted') return n.deleted;
        if (n.deleted) return false;
        if (folder !== 'all' && n.folder !== folder) return false;
        if (!q) return true;
        const checklistText = (n.checklist ?? []).map((c) => c.text).join(' ');
        return (
          n.title.toLowerCase().includes(q) ||
          n.body.toLowerCase().includes(q) ||
          checklistText.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [notes, folder, searchQuery]);

  const folders: { id: FolderFilter; label: string }[] = [
    { id: 'all', label: t('notesApp.folderAll') },
    { id: 'personal', label: t('notesApp.folderPersonal') },
    { id: 'shopping', label: t('notesApp.folderShopping') },
    { id: 'study', label: t('notesApp.folderStudy') },
    { id: 'deleted', label: t('notesApp.folderDeleted') },
  ];

  const charCount = draftTitle.length + draftBody.length;

  return (
    <div
      style={{ fontFamily: SYSTEM_FONT }}
      className="min-h-screen bg-[#FAF6EE] text-[#1C1917]"
    >
      <header className="sticky top-0 z-30 border-b border-[#E7DEC8] bg-[#FFFDF7]/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="text-xl">
              📝
            </span>
            <h1 className="text-xl font-bold text-[#1C1917]">{t('notesApp.appTitle')}</h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleNewNote}
              className="min-h-[48px] rounded-xl bg-[#D97706] hover:bg-[#B45309] px-4 py-2 text-base font-bold text-white"
            >
              + {t('notesApp.newNoteBtn')}
            </button>
            <button
              type="button"
              onClick={() => lock(true)}
              className="min-h-[48px] rounded-xl border border-[#D6CCBA] bg-[#FAF6EE] px-4 py-2 text-base font-medium text-[#1C1917]"
            >
              🔒 {t('notesApp.lockBtn')}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-5 space-y-4">
        {selectedNote ? (
          <form
            onSubmit={handleSaveEditor}
            className="rounded-2xl border border-[#E7DEC8] bg-[#FFFDF7] p-5 shadow-sm space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="min-h-[48px] rounded-xl px-3 text-base font-medium text-[#57534E] hover:bg-[#FAF6EE]"
              >
                ← {t('notesApp.backBtn')}
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {!selectedNote.deleted && (
                  <button
                    type="button"
                    onClick={() => handleTogglePin(selectedNote.id)}
                    className="min-h-[48px] rounded-xl border border-[#E7DEC8] bg-[#FAF6EE] px-3 text-base font-medium text-[#1C1917]"
                  >
                    {selectedNote.pinned ? t('notesApp.unpinBtn') : t('notesApp.pinBtn')}
                  </button>
                )}

                {selectedNote.deleted ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleRestore(selectedNote.id)}
                      className="min-h-[48px] rounded-xl border border-[#D97706] bg-[#FEF3C7] px-3 text-base font-bold text-[#92400E]"
                    >
                      {t('notesApp.restoreBtn')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePermanentDelete(selectedNote.id)}
                      className="min-h-[48px] rounded-xl bg-[#B91C1C] px-3 text-base font-bold text-white"
                    >
                      {t('notesApp.deleteForeverBtn')}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSoftDelete(selectedNote.id)}
                    className="min-h-[48px] rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 text-base font-medium text-[#B91C1C]"
                  >
                    {t('notesApp.deleteBtn')}
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder={t('notesApp.titlePlaceholder')}
                aria-label={t('notesApp.titlePlaceholder')}
                className="w-full min-h-[48px] rounded-xl border border-[#D6CCBA] bg-white px-4 py-2 text-lg font-bold text-[#1C1917]"
              />

              <div className="flex items-center justify-between gap-3">
                <label className="text-base font-medium text-[#57534E]" htmlFor="note-folder-select">
                  {t('notesApp.folderLabel')}
                </label>
                <select
                  id="note-folder-select"
                  value={draftFolder}
                  onChange={(e) => setDraftFolder(e.target.value as NoteFolder)}
                  className="min-h-[48px] rounded-xl border border-[#D6CCBA] bg-white px-3 text-base text-[#1C1917]"
                >
                  <option value="personal">{t('notesApp.folderPersonal')}</option>
                  <option value="shopping">{t('notesApp.folderShopping')}</option>
                  <option value="study">{t('notesApp.folderStudy')}</option>
                </select>
              </div>

              <textarea
                rows={6}
                value={draftBody}
                onChange={(e) => setDraftBody(e.target.value)}
                placeholder={t('notesApp.bodyPlaceholder')}
                aria-label={t('notesApp.bodyPlaceholder')}
                className="w-full rounded-xl border border-[#D6CCBA] bg-white p-4 text-base text-[#1C1917] leading-relaxed"
              />

              {draftChecklist.length > 0 && (
                <div className="space-y-2 rounded-xl border border-[#E7DEC8] bg-[#FAF6EE] p-3">
                  {draftChecklist.map((item) => (
                    <label
                      key={item.id}
                      className="flex min-h-[44px] cursor-pointer items-center gap-3 text-base text-[#1C1917]"
                    >
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={() => handleToggleChecklistItem(item.id)}
                        className="h-5 w-5 accent-[#D97706]"
                      />
                      <span className={item.checked ? 'line-through text-[#78716C]' : ''}>
                        {item.text}
                      </span>
                    </label>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCheckItem}
                  onChange={(e) => setNewCheckItem(e.target.value)}
                  placeholder={t('notesApp.addChecklistPlaceholder')}
                  aria-label={t('notesApp.addChecklistPlaceholder')}
                  className="flex-1 min-h-[48px] rounded-xl border border-[#D6CCBA] bg-white px-3 text-base text-[#1C1917]"
                />
                <button
                  type="button"
                  onClick={handleAddChecklistItem}
                  className="min-h-[48px] rounded-xl border border-[#D6CCBA] bg-[#FAF6EE] px-4 text-base font-medium text-[#1C1917]"
                >
                  + {t('notesApp.addItemBtn')}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[#E7DEC8] pt-3">
              <span className="text-base text-[#57534E]">
                {t('notesApp.charCount', { count: charCount })}
              </span>
              <button
                type="submit"
                className="min-h-[48px] rounded-xl bg-[#D97706] hover:bg-[#B45309] px-5 py-2 text-base font-bold text-white"
              >
                {t('notesApp.saveNoteBtn')}
              </button>
            </div>
          </form>
        ) : (
          <>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('notesApp.searchPlaceholder')}
              aria-label={t('notesApp.searchPlaceholder')}
              className="w-full min-h-[48px] rounded-xl border border-[#D6CCBA] bg-[#FFFDF7] px-4 py-2 text-base text-[#1C1917] placeholder:text-[#78716C]"
            />

            <div className="flex flex-wrap gap-2" role="tablist" aria-label={t('notesApp.folderLabel')}>
              {folders.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={folder === f.id}
                  onClick={() => setFolder(f.id)}
                  className={`min-h-[44px] rounded-full px-4 text-base font-medium border transition-colors ${
                    folder === f.id
                      ? 'bg-[#FEF3C7] border-[#D97706] text-[#92400E] font-bold'
                      : 'bg-[#FFFDF7] border-[#E7DEC8] text-[#57534E]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {visibleNotes.length === 0 ? (
              <div className="rounded-2xl border border-[#E7DEC8] bg-[#FFFDF7] p-8 text-center text-base text-[#57534E]">
                {t('notesApp.emptyFolder')}
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleNotes.map((note) => {
                  const preview =
                    note.body.trim().split('\n')[0] ||
                    (note.checklist && note.checklist[0] ? note.checklist[0].text : '');
                  const relDate = formatRelativeNoteDate(note.updatedAt, language, {
                    today: t('notesApp.today'),
                    yesterday: t('notesApp.yesterday'),
                  });

                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => openNote(note)}
                      className="w-full min-h-[64px] rounded-2xl border border-[#E7DEC8] bg-[#FFFDF7] p-4 text-left shadow-sm hover:border-[#D97706] transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-base font-bold text-[#1C1917]">
                          {note.pinned ? '📌 ' : ''}
                          {note.title || t('notesApp.untitled')}
                        </span>
                        <span className="shrink-0 text-base text-[#78716C]">{relDate}</span>
                      </div>
                      {preview && (
                        <p className="mt-1 truncate text-base text-[#57534E]">{preview}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
