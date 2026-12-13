import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Lock,
  Pin,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  MISTAKE_ERROR_TAGS,
  type ActiveNoteContext,
  type PaidPlanTier,
  type SmartNote,
  type UserProfile,
} from '../types';
import { AdBanner } from './AdBanner';

interface NotesViewProps {
  profile: UserProfile;
  isAdmin?: boolean;
  onRequestUpgrade?: (tier: PaidPlanTier, featureLabel: string) => void;
  notes: SmartNote[];
  onCreateNote: (input: {
    title: string;
    subject: string;
    content: string;
    formulaSnippet: string;
    isMistake?: boolean;
    errorReason?: string;
    isResolved?: boolean;
  }) => Promise<string>;
  onUpdateNote: (
    noteId: string,
    updates: {
      title: string;
      subject: string;
      content: string;
      formulaSnippet: string;
      pinned: boolean;
      isMistake?: boolean;
      errorReason?: string;
      isResolved?: boolean;
    }
  ) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
  onOpenAiWithNote: (prompt: string, noteCtx: ActiveNoteContext) => void;
}

export function NotesView({
  profile,
  isAdmin = false,
  onRequestUpgrade,
  notes,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onOpenAiWithNote,
}: NotesViewProps) {
  const hasPlusAccess = isAdmin || profile.plan === 'plus' || profile.plan === 'pro';
  const subjects = profile.subjects.length > 0 ? profile.subjects : ['Physics', 'Maths', 'Chemistry'];

  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [mistakeOnly, setMistakeOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(notes[0]?.id ?? '');

  // Local draft fields for debounced Firestore writes (never write per keystroke)
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSubject, setDraftSubject] = useState(subjects[0]);
  const [draftFormula, setDraftFormula] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftPinned, setDraftPinned] = useState(false);
  const [draftIsMistake, setDraftIsMistake] = useState(false);
  const [draftErrorReason, setDraftErrorReason] = useState<string>(MISTAKE_ERROR_TAGS[0]);
  const [draftIsResolved, setDraftIsResolved] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'dirty' | 'saving' | 'saved'>('idle');
  const [copiedFormula, setCopiedFormula] = useState(false);

  const debounceRef = useRef<number | null>(null);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (mistakeOnly && !n.isMistake) return false;
      if (subjectFilter !== 'all' && n.subject.toLowerCase() !== subjectFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.formulaSnippet.toLowerCase().includes(q)
      );
    });
  }, [notes, subjectFilter, mistakeOnly, searchQuery]);

  const activeNote = notes.find((n) => n.id === selectedId) ?? null;

  useEffect(() => {
    if (notes.length > 0 && !notes.some((n) => n.id === selectedId)) {
      setSelectedId(notes[0].id);
    }
  }, [notes, selectedId]);

  useEffect(() => {
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    if (!activeNote) return;
    setDraftTitle(activeNote.title);
    setDraftSubject(activeNote.subject);
    setDraftFormula(activeNote.formulaSnippet);
    setDraftContent(activeNote.content);
    setDraftPinned(activeNote.pinned);
    setDraftIsMistake(Boolean(activeNote.isMistake));
    setDraftErrorReason(activeNote.errorReason || MISTAKE_ERROR_TAGS[0]);
    setDraftIsResolved(Boolean(activeNote.isResolved));
    setSaveState('idle');
  }, [activeNote?.id]);

  const persistDraft = async (
    noteId: string,
    payload: {
      title: string;
      subject: string;
      content: string;
      formulaSnippet: string;
      pinned: boolean;
      isMistake?: boolean;
      errorReason?: string;
      isResolved?: boolean;
    }
  ) => {
    setSaveState('saving');
    try {
      await onUpdateNote(noteId, payload);
      setSaveState('saved');
    } catch {
      setSaveState('dirty');
    }
  };

  const buildCurrentPayload = (overrides?: Partial<{
    title: string;
    subject: string;
    content: string;
    formulaSnippet: string;
    pinned: boolean;
    isMistake: boolean;
    errorReason: string;
    isResolved: boolean;
  }>) => ({
    title: overrides?.title ?? draftTitle,
    subject: overrides?.subject ?? draftSubject,
    content: overrides?.content ?? draftContent,
    formulaSnippet: overrides?.formulaSnippet ?? draftFormula,
    pinned: overrides?.pinned ?? draftPinned,
    isMistake: overrides?.isMistake ?? draftIsMistake,
    errorReason: overrides?.errorReason ?? draftErrorReason,
    isResolved: overrides?.isResolved ?? draftIsResolved,
  });

  const scheduleSave = (next: {
    title: string;
    subject: string;
    content: string;
    formulaSnippet: string;
    pinned: boolean;
    isMistake?: boolean;
    errorReason?: string;
    isResolved?: boolean;
  }) => {
    if (!activeNote) return;
    setSaveState('dirty');
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    const id = activeNote.id;
    debounceRef.current = window.setTimeout(() => {
      debounceRef.current = null;
      void persistDraft(id, next);
    }, 1200);
  };

  const handleDeleteActiveNote = async (noteId: string) => {
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    await onDeleteNote(noteId);
  };

  useEffect(() => {
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, []);

  const handleNewNote = async () => {
    const defaultSub = subjectFilter === 'all' ? subjects[0] : subjectFilter;
    const newId = await onCreateNote({
      title: mistakeOnly ? 'Mistake Log' : 'Untitled Formula Note',
      subject: defaultSub,
      formulaSnippet: '',
      content: '',
      isMistake: mistakeOnly && hasPlusAccess,
      errorReason: mistakeOnly && hasPlusAccess ? MISTAKE_ERROR_TAGS[0] : undefined,
      isResolved: false,
    });
    setSelectedId(newId);
  };

  const handleCopyFormula = async () => {
    if (!draftFormula.trim()) return;
    try {
      await navigator.clipboard.writeText(draftFormula);
      setCopiedFormula(true);
      window.setTimeout(() => setCopiedFormula(false), 1800);
    } catch {
      // clipboard unavailable in restricted iframe
    }
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT 4 COLS: NOTES VAULT LIST */}
      <div className="lg:col-span-4 bento-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-extrabold text-base tracking-tight">Smart Notes Vault</h2>
            <p className="text-xs text-[var(--text-muted)]">
              <span className="font-mono-num">{notes.length}</span> notes &amp; formulas
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleNewNote()}
            className="glow-pill text-white px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Note
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes or formulas..."
            className="life-input w-full pl-9 pr-3 py-2 rounded-xl text-xs"
          />
        </div>

        {/* Subject + Mistake Vault Filter Bar */}
        <div className="flex flex-wrap gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => {
              setSubjectFilter('all');
              setMistakeOnly(false);
            }}
            className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer whitespace-nowrap ${
              subjectFilter === 'all' && !mistakeOnly
                ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                : 'subtle-surface text-[var(--text-muted)]'
            }`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => {
              if (!hasPlusAccess && onRequestUpgrade) {
                onRequestUpgrade('plus', 'Mistake Vault & AI Retest');
                return;
              }
              setMistakeOnly((prev) => !prev);
            }}
            className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1 transition cursor-pointer whitespace-nowrap ${
              mistakeOnly
                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                : 'subtle-surface text-[var(--text-muted)]'
            }`}
          >
            {hasPlusAccess ? (
              <AlertCircle className="w-3 h-3" />
            ) : (
              <Lock className="w-3 h-3 text-[#7C5CFA]" />
            )}
            Mistake Vault
          </button>
          {subjects.map((sub) => (
            <button
              key={sub}
              type="button"
              onClick={() => setSubjectFilter(sub)}
              className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer whitespace-nowrap ${
                subjectFilter === sub
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'subtle-surface text-[var(--text-muted)]'
              }`}
            >
              {sub}
            </button>
          ))}
        </div>

        {/* Notes List */}
        <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
          {filteredNotes.length === 0 ? (
            <div className="subtle-surface rounded-2xl p-5 text-center text-xs text-[var(--text-muted)]">
              No matching notes found.
            </div>
          ) : (
            filteredNotes.map((note) => {
              const isSelected = note.id === selectedId;
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => setSelectedId(note.id)}
                  className={`w-full text-left p-3.5 rounded-2xl transition cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent-soft)] border border-[var(--accent-primary)]/40'
                      : 'subtle-surface'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-[var(--accent-text)]">
                      {note.subject}
                      {note.isMistake && (
                        <span className="ml-1.5 text-rose-600 dark:text-rose-400">
                          · {note.isResolved ? 'Resolved' : 'Mistake'}
                        </span>
                      )}
                    </span>
                    {note.pinned && <Pin className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />}
                  </div>
                  <p className="font-bold text-sm truncate mt-0.5">{note.title}</p>
                  {note.formulaSnippet && (
                    <p className="font-mono-num text-[11px] text-[var(--text-muted)] truncate mt-1">
                      {note.formulaSnippet}
                    </p>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* RIGHT 8 COLS: NOTE & FORMULA EDITOR */}
      <div className="lg:col-span-8 bento-card p-6 space-y-5">
        {!activeNote ? (
          <div className="py-16 text-center space-y-3">
            <p className="font-bold text-base">Select a note or create a new formula sheet</p>
            <button
              type="button"
              onClick={() => void handleNewNote()}
              className="glow-pill text-white px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
            >
              Create First Note
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-glass)]">
              <div className="flex items-center gap-2.5">
                <select
                  aria-label="Note subject"
                  value={draftSubject}
                  onChange={(e) => {
                    const nextSub = e.target.value;
                    setDraftSubject(nextSub);
                    scheduleSave(buildCurrentPayload({ subject: nextSub }));
                  }}
                  className="life-input px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  {subjects.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
                <span className="text-xs text-[var(--text-muted)]">
                  {saveState === 'saving'
                    ? 'Saving...'
                    : saveState === 'dirty'
                      ? 'Unsaved edits'
                      : saveState === 'saved'
                        ? 'Saved to cloud'
                        : 'Synced'}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    const nextPinned = !draftPinned;
                    setDraftPinned(nextPinned);
                    void persistDraft(activeNote.id, buildCurrentPayload({ pinned: nextPinned }));
                  }}
                  className={`p-2 rounded-xl subtle-surface transition cursor-pointer ${
                    draftPinned ? 'text-amber-600 dark:text-amber-400' : 'text-[var(--text-muted)]'
                  }`}
                  title={draftPinned ? 'Unpin note' : 'Pin note'}
                  aria-label="Toggle pin"
                >
                  <Pin className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void persistDraft(activeNote.id, buildCurrentPayload())}
                  className="px-3 py-2 rounded-xl subtle-surface text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteActiveNote(activeNote.id)}
                  className="p-2 rounded-xl subtle-surface text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer"
                  aria-label="Delete note"
                  title="Delete note"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Title */}
            <input
              type="text"
              maxLength={120}
              value={draftTitle}
              onChange={(e) => {
                const nextTitle = e.target.value;
                setDraftTitle(nextTitle);
                scheduleSave(buildCurrentPayload({ title: nextTitle }));
              }}
              placeholder="Note title..."
              className="bg-transparent text-xl font-extrabold tracking-tight w-full focus:outline-none"
            />

            {/* Mistake Vault Bar (Plus Tier) */}
            <div className="subtle-surface rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (!hasPlusAccess && onRequestUpgrade) {
                      onRequestUpgrade('plus', 'Mistake Vault & AI Retest');
                      return;
                    }
                    const nextVal = !draftIsMistake;
                    setDraftIsMistake(nextVal);
                    void persistDraft(
                      activeNote.id,
                      buildCurrentPayload({
                        isMistake: nextVal,
                        errorReason: nextVal ? draftErrorReason : '',
                        isResolved: nextVal ? draftIsResolved : false,
                      })
                    );
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    draftIsMistake
                      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                  }`}
                >
                  {!hasPlusAccess ? (
                    <Lock className="w-3.5 h-3.5 text-[#7C5CFA]" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5" />
                  )}
                  {draftIsMistake ? 'Logged in Mistake Vault' : 'Log in Mistake Vault'}
                </button>

                {hasPlusAccess && draftIsMistake && (
                  <select
                    aria-label="Mistake reason"
                    value={draftErrorReason}
                    onChange={(e) => {
                      const nextReason = e.target.value;
                      setDraftErrorReason(nextReason);
                      void persistDraft(
                        activeNote.id,
                        buildCurrentPayload({ isMistake: true, errorReason: nextReason })
                      );
                    }}
                    className="life-input px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    {MISTAKE_ERROR_TAGS.map((tag) => (
                      <option key={tag} value={tag}>
                        {tag}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {hasPlusAccess && draftIsMistake && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nextRes = !draftIsResolved;
                      setDraftIsResolved(nextRes);
                      void persistDraft(
                        activeNote.id,
                        buildCurrentPayload({ isMistake: true, isResolved: nextRes })
                      );
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                      draftIsResolved
                        ? 'bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : 'bg-[var(--bg-surface)] text-[var(--text-main)]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {draftIsResolved ? 'Resolved' : 'Mark Resolved'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenAiWithNote(
                        `Give me a fresh 1-question AI Retest to verify I fixed my "${draftErrorReason}" mistake in "${draftTitle}".`,
                        {
                          title: draftTitle,
                          subject: draftSubject,
                          content: draftContent,
                          formulaSnippet: draftFormula,
                        }
                      )
                    }
                    className="px-3 py-1.5 rounded-xl bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    AI Retest
                  </button>
                </div>
              )}
            </div>

            {draftIsMistake && draftIsResolved && (
              <div className="space-y-3">
                <div className="rounded-2xl bg-[#E8F8EE]/80 dark:bg-emerald-500/15 border border-emerald-500/25 px-4 py-3 flex items-center justify-between gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                  <span className="font-bold inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Mistake resolved and logged to your mastery summary
                  </span>
                </div>
                <AdBanner
                  profile={profile}
                  slotId="retest-results-banner"
                  format="horizontal"
                  onRemoveAds={
                    onRequestUpgrade
                      ? () => onRequestUpgrade('plus', 'Ad-Free Mistake Vault & AI Retest')
                      : undefined
                  }
                />
              </div>
            )}

            {/* Formula Callout Bar */}
            <div className="subtle-surface rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-[var(--accent-text)]">
                  Key Formula / Quick Reference
                </label>
                <button
                  type="button"
                  onClick={() => void handleCopyFormula()}
                  className="text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedFormula ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedFormula ? 'Copied' : 'Copy'}
                </button>
              </div>
              <input
                type="text"
                maxLength={500}
                value={draftFormula}
                onChange={(e) => {
                  const nextFormula = e.target.value;
                  setDraftFormula(nextFormula);
                  scheduleSave(buildCurrentPayload({ formulaSnippet: nextFormula }));
                }}
                placeholder="e.g., I = I_cm + Md²  |  τ = r × F"
                className="life-input font-mono-num w-full px-3.5 py-2.5 rounded-xl text-sm"
              />
            </div>

            {/* Main Note Content */}
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-2">
                Concept Notes &amp; Exam Traps
              </label>
              <textarea
                rows={10}
                maxLength={12000}
                value={draftContent}
                onChange={(e) => {
                  const nextContent = e.target.value;
                  setDraftContent(nextContent);
                  scheduleSave(buildCurrentPayload({ content: nextContent }));
                }}
                placeholder="Write derivations, key theorems, solved numericals, or exceptions..."
                className="life-input w-full px-4 py-3.5 rounded-2xl text-sm leading-relaxed resize-y"
              />
            </div>

            {/* AI Co-Pilot Bridge */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-glass)]">
              <p className="text-xs text-[var(--text-muted)]">
                Send this note directly to your AI Study Co-Pilot
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onOpenAiWithNote(
                      `Summarize my "${draftTitle}" note into 4 crisp revision bullets and highlight the #1 exam trap.`,
                      {
                        title: draftTitle,
                        subject: draftSubject,
                        content: draftContent,
                        formulaSnippet: draftFormula,
                      }
                    )
                  }
                  className="subtle-surface px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  Summarize Note
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenAiWithNote(
                      `Quiz me with 2 exam-level questions based on my "${draftTitle}" note.`,
                      {
                        title: draftTitle,
                        subject: draftSubject,
                        content: draftContent,
                        formulaSnippet: draftFormula,
                      }
                    )
                  }
                  className="glow-pill text-white px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Quiz Me
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
