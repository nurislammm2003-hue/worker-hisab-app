import { ArrowLeft, Edit3, Pin, Plus, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatDateDetails, TEXT } from '../i18n';
import { NoteEntry } from '../types';
import { getTodayISO } from '../utils/salaryCalc';
import { ColorfulField } from './ColorfulField';
import { KeyboardSafeModal } from './KeyboardSafeModal';

export function NotebookView() {
  const { lang, bundle, saveNote, deleteNote, setSubPage } = useApp();
  const t = TEXT[lang];

  const [queryText, setQueryText] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [date, setDate] = useState(getTodayISO());

  const filteredNotes = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const list = bundle.notes.filter(
      (n) =>
        !q ||
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q)
    );
    return [...list].sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return b.date.localeCompare(a.date);
    });
  }, [bundle.notes, queryText]);

  const openModal = (note?: NoteEntry) => {
    if (note) {
      setEditingId(note.id);
      setTitle(note.title);
      setContent(note.content);
      setIsPinned(note.isPinned);
      setDate(note.date);
    } else {
      setEditingId(null);
      setTitle('');
      setContent('');
      setIsPinned(false);
      setDate(getTodayISO());
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveNote(
      {
        title,
        content,
        isPinned,
        date,
      },
      editingId || undefined
    );
    setModalOpen(false);
  };

  const togglePin = async (note: NoteEntry) => {
    await saveNote(
      {
        title: note.title,
        content: note.content,
        isPinned: !note.isPinned,
        date: note.date,
      },
      note.id
    );
  };

  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSubPage(null)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t.notebook}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {lang === 'bn' ? 'মনের কথা, জরুরি হিসাব বা যেকোনো লেখা লিখে রাখুন' : 'Write and save personal notes offline & online'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openModal()}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F4C5C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0c3c49]"
        >
          <Plus className="w-4 h-4" />
          <span>{lang === 'bn' ? 'নতুন নোট' : 'New Note'}</span>
        </button>
      </div>

      {/* Search */}
      <ColorfulField emoji="🔍" color="teal">
        <input
          type="text"
          value={queryText}
          onChange={(e) => setQueryText(e.target.value)}
          placeholder={t.search}
          className="w-full min-w-0 bg-transparent border-0 outline-none text-sm text-slate-900 dark:text-white"
        />
      </ColorfulField>

      {/* Notes Grid */}
      {filteredNotes.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'নোটবুক খালি আছে। নতুন নোট যোগ করুন!' : 'Your notebook is empty. Add your first note!'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredNotes.map((note) => {
            const dt = formatDateDetails(note.date, lang);
            return (
              <div
                key={note.id}
                className="rounded-2xl bg-[#FFFDF7] dark:bg-slate-900 border border-amber-200/70 dark:border-slate-800 p-5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {note.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() => togglePin(note)}
                      aria-label="Pin note"
                      className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg ${
                        note.isPinned
                          ? 'text-amber-600 bg-amber-100 dark:bg-amber-950/60'
                          : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Pin className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {dt.fullLabel}
                  </p>
                  <p className="mt-3 text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {note.content}
                  </p>
                </div>

                <div className="pt-3 border-t border-amber-200/50 dark:border-slate-800 flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => openModal(note)}
                    className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{t.edit}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNote(note.id)}
                    className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.delete}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <KeyboardSafeModal open={modalOpen} maxWidthClass="sm:max-w-lg">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {editingId ? (lang === 'bn' ? 'নোট এডিট করুন' : 'Edit Note') : lang === 'bn' ? 'নতুন নোট লিখুন' : 'Write Note'}
          </h3>
          <button
            type="button"
            onClick={() => setModalOpen(false)}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSave} className="space-y-2">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
              {lang === 'bn' ? 'শিরোনাম' : 'Title'}
            </label>
            <ColorfulField emoji="📌" color="yellow">
              <input
                type="text"
                required
                maxLength={150}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={lang === 'bn' ? 'যেমন: জরুরি হিসাব বা তালিকা' : 'Note title'}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] font-semibold text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
              {lang === 'bn' ? 'তারিখ' : 'Date'}
            </label>
            <ColorfulField emoji="📅" color="indigo">
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white"
              />
            </ColorfulField>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
              {lang === 'bn' ? 'বিস্তারিত লেখা' : 'Content'}
            </label>
            <ColorfulField emoji="📝" color="purple" multiline>
              <textarea
                rows={4}
                maxLength={5000}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={lang === 'bn' ? 'আপনার যা মনে চায় লিখুন...' : 'Write anything you want to remember...'}
                className="w-full min-w-0 bg-transparent border-0 outline-none text-[13px] text-slate-900 dark:text-white resize-none"
              />
            </ColorfulField>
          </div>
          <button
            type="submit"
            className="w-full min-h-[42px] rounded-xl bg-[#0F4C5C] text-white text-xs font-semibold"
          >
            {t.save}
          </button>
        </form>
      </KeyboardSafeModal>
    </div>
  );
}
