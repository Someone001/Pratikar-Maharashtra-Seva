import React, { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../../lib/i18n';
import { useVault } from '../vault/VaultContext';
import { deleteDecoyNote, getDecoyNotes, saveDecoyNote } from '../../lib/storage';
import type { DecoyNote } from '../../types';
import { Button, Card, CardContent, CardHeader, CardTitle, Field, TextArea } from '../../components';

export const DailyNotesView: React.FC = () => {
  const { t } = useI18n();
  const { activeKey, lock, triggerQuickExit } = useVault();

  const [notes, setNotes] = useState<DecoyNote[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const loadNotes = useCallback(async () => {
    if (!activeKey) return;
    const loaded = await getDecoyNotes(activeKey);
    setNotes(loaded);
  }, [activeKey]);

  useEffect(() => {
    document.title = 'Notes';
    void loadNotes();
  }, [loadNotes]);

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeKey || !title.trim()) return;

    const existing = notes.find((n) => n.id === editingId);
    const note: DecoyNote = {
      id: editingId ?? crypto.randomUUID(),
      title: title.trim(),
      body: body.trim(),
      done: existing?.done ?? false,
      updatedAt: new Date().toISOString(),
    };

    await saveDecoyNote(note, activeKey);
    setTitle('');
    setBody('');
    setEditingId(null);
    await loadNotes();
  };

  const handleToggleDone = async (note: DecoyNote) => {
    if (!activeKey) return;
    await saveDecoyNote(
      { ...note, done: !note.done, updatedAt: new Date().toISOString() },
      activeKey,
    );
    await loadNotes();
  };

  const handleEdit = (note: DecoyNote) => {
    setEditingId(note.id);
    setTitle(note.title);
    setBody(note.body);
  };

  const handleDelete = async (id: string) => {
    if (!activeKey) return;
    await deleteDecoyNote(id, activeKey);
    if (editingId === id) {
      setEditingId(null);
      setTitle('');
      setBody('');
    }
    await loadNotes();
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/40 bg-surface/60">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="text-lg">
              📝
            </span>
            <h1 className="text-base font-bold">{t('notes.appTitle')}</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => lock(true)}>
              {t('nav.lockVault')}
            </Button>
            <Button type="button" size="sm" variant="danger" onClick={triggerQuickExit}>
              {t('app.quickExit')}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 space-y-6">
        <Card className="border-border">
          <CardHeader>
            <CardTitle className="text-base font-bold">
              {editingId ? t('notes.editNoteTitle') : t('notes.newNoteTitle')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveNote} className="space-y-3">
              <Field
                label={t('notes.titleLabel')}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('notes.titlePlaceholder')}
                required
              />
              <TextArea
                label={t('notes.bodyLabel')}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={t('notes.bodyPlaceholder')}
                rows={3}
              />
              <div className="flex gap-2">
                <Button type="submit" size="sm">
                  {t('common.save')}
                </Button>
                {editingId && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditingId(null);
                      setTitle('');
                      setBody('');
                    }}
                  >
                    {t('common.cancel')}
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-3">
          {notes.map((note) => (
            <Card key={note.id} className="border-border">
              <CardContent className="flex flex-col gap-2 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={note.done}
                      onChange={() => handleToggleDone(note)}
                      className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                    />
                    <span
                      className={`text-sm font-semibold ${
                        note.done ? 'line-through text-muted-foreground' : 'text-foreground'
                      }`}
                    >
                      {note.title}
                    </span>
                  </label>
                  {note.body && (
                    <p className="pl-6 text-xs text-muted-foreground whitespace-pre-wrap">
                      {note.body}
                    </p>
                  )}
                </div>

                <div className="flex gap-1.5 pl-6 sm:pl-0">
                  <Button type="button" size="sm" variant="outline" onClick={() => handleEdit(note)}>
                    {t('notes.editBtn')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    onClick={() => handleDelete(note.id)}
                  >
                    {t('common.delete')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </main>
    </div>
  );
};
