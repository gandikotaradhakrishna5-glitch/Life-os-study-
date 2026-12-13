import React, { useEffect, useMemo, useState } from 'react';
import {
  Brain,
  Calendar,
  CheckCircle2,
  Eye,
  Flame,
  Layers,
  Plus,
  RotateCw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  computeNextSpacedRepetition,
  getTodayIsoDate,
  type FlashcardDeck,
  type FlashcardItem,
  type JeeClassLevel,
  type MemoryNote,
  type MemoryNoteSubject,
  type PaidPlanTier,
  type UserProfile,
} from '../types';
import { AdBanner } from './AdBanner';

interface FlashcardsViewProps {
  profile: UserProfile;
  decks: FlashcardDeck[];
  cards: FlashcardItem[];
  memoryNotes: MemoryNote[];
  onCreateDeck: (input: { title: string; subject: string; description: string }) => Promise<string>;
  onDeleteDeck: (deckId: string, cardIds: string[]) => Promise<void>;
  onCreateCard: (input: { deckId: string; front: string; back: string; hint: string }) => Promise<void>;
  onReviewCard: (card: FlashcardItem, rating: 'easy' | 'hard') => Promise<{ intervalDays: number; nextReviewDate: string }>;
  onDeleteCard: (cardId: string) => Promise<void>;
  onCreateMemoryNote: (input: {
    classLevel: JeeClassLevel;
    subject: MemoryNoteSubject;
    chapterName: string;
    frontPrompt: string;
    backAnswer: string;
    memoryTrick: string;
    isExamRescue: boolean;
  }) => Promise<void>;
  onToggleMemoryRescue: (noteId: string, nextVal: boolean) => Promise<void>;
  onDeleteMemoryNote: (noteId: string) => Promise<void>;
  onSeedStarterRescueNotes: () => Promise<void>;
  onAskAiAboutCard: (prompt: string) => void;
  onRequestUpgrade?: (tier: PaidPlanTier, featureLabel: string) => void;
}

const DECK_RING_R = 44;
const DECK_RING_CIRC = 2 * Math.PI * DECK_RING_R;

export function FlashcardsView({
  profile,
  decks,
  cards,
  memoryNotes,
  onCreateDeck,
  onDeleteDeck,
  onCreateCard,
  onReviewCard,
  onDeleteCard,
  onCreateMemoryNote,
  onToggleMemoryRescue,
  onDeleteMemoryNote,
  onSeedStarterRescueNotes,
  onAskAiAboutCard,
  onRequestUpgrade,
}: FlashcardsViewProps) {
  const subjects = profile.subjects.length > 0 ? profile.subjects : ['Physics', 'Maths', 'Chemistry'];
  const today = getTodayIsoDate();

  const [activeMode, setActiveMode] = useState<'memory' | 'decks'>('memory');
  const [memSubjectFilter, setMemSubjectFilter] = useState<'all' | MemoryNoteSubject>('all');
  const [flippedMemoryIds, setFlippedMemoryIds] = useState<Record<string, boolean>>({});
  const [showAddMemory, setShowAddMemory] = useState(false);
  const [memClass, setMemClass] = useState<JeeClassLevel>('11');
  const [memSubject, setMemSubject] = useState<MemoryNoteSubject>('Physics');
  const [memChapter, setMemChapter] = useState('');
  const [memFront, setMemFront] = useState('');
  const [memBack, setMemBack] = useState('');
  const [memTrick, setMemTrick] = useState('');
  const [memIsRescue, setMemIsRescue] = useState(true);

  const [selectedDeckId, setSelectedDeckId] = useState<string>(decks[0]?.id ?? '');
  const [showDeckModal, setShowDeckModal] = useState(false);
  const [showAddCard, setShowAddCard] = useState(false);

  // Create deck form
  const [deckTitle, setDeckTitle] = useState('');
  const [deckSubject, setDeckSubject] = useState(subjects[0]);
  const [deckDesc, setDeckDesc] = useState('');

  // Create card form
  const [cardFront, setCardFront] = useState('');
  const [cardBack, setCardBack] = useState('');
  const [cardHint, setCardHint] = useState('');

  // Study session state
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [practiceAllMode, setPracticeAllMode] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [lastScheduleNote, setLastScheduleNote] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (decks.length > 0 && !decks.some((d) => d.id === selectedDeckId)) {
      setSelectedDeckId(decks[0].id);
    }
  }, [decks, selectedDeckId]);

  const activeDeck = decks.find((d) => d.id === selectedDeckId) ?? null;

  const deckCards = useMemo(
    () => cards.filter((c) => c.deckId === selectedDeckId),
    [cards, selectedDeckId]
  );

  const dueCards = useMemo(
    () => deckCards.filter((c) => c.nextReviewDate <= today),
    [deckCards, today]
  );

  const masteredCount = useMemo(
    () => deckCards.filter((c) => c.nextReviewDate > today && c.repetitions >= 1).length,
    [deckCards, today]
  );

  const masteryPct =
    deckCards.length > 0 ? Math.round((masteredCount / deckCards.length) * 100) : 0;

  const studyQueue = practiceAllMode ? deckCards : dueCards;
  const currentCard = studyQueue.length > 0 ? studyQueue[cardIndex % studyQueue.length] : null;

  const handleSelectDeck = (id: string) => {
    setSelectedDeckId(id);
    setIsFlipped(false);
    setShowHint(false);
    setCardIndex(0);
    setPracticeAllMode(false);
    setLastScheduleNote(null);
  };

  const handleCreateDeckSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deckTitle.trim() || submitting) return;
    setSubmitting(true);
    try {
      const id = await onCreateDeck({
        title: deckTitle.trim(),
        subject: deckSubject,
        description: deckDesc.trim(),
      });
      setDeckTitle('');
      setDeckDesc('');
      setShowDeckModal(false);
      handleSelectDeck(id);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDeckId || !cardFront.trim() || !cardBack.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onCreateCard({
        deckId: selectedDeckId,
        front: cardFront.trim(),
        back: cardBack.trim(),
        hint: cardHint.trim(),
      });
      setCardFront('');
      setCardBack('');
      setCardHint('');
      setShowAddCard(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRate = async (rating: 'easy' | 'hard') => {
    if (!currentCard || submitting) return;
    setSubmitting(true);
    try {
      const res = await onReviewCard(currentCard, rating);
      setLastScheduleNote(
        `Scheduled "${currentCard.front.slice(0, 36)}..." for ${res.nextReviewDate} (${res.intervalDays}d interval)`
      );
      setIsFlipped(false);
      setShowHint(false);
      if (practiceAllMode) {
        setCardIndex((prev) => prev + 1);
      } else {
        setCardIndex(0);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const ringOffset = DECK_RING_CIRC - (masteryPct / 100) * DECK_RING_CIRC;

  const easyPreview = currentCard ? computeNextSpacedRepetition(currentCard, 'easy') : null;
  const hardPreview = currentCard ? computeNextSpacedRepetition(currentCard, 'hard') : null;

  const filteredMemoryNotes = useMemo(
    () =>
      memoryNotes.filter((n) =>
        memSubjectFilter === 'all' ? true : n.subject === memSubjectFilter
      ),
    [memoryNotes, memSubjectFilter]
  );

  const handleCreateMemorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memFront.trim() || !memBack.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onCreateMemoryNote({
        classLevel: memClass,
        subject: memSubject,
        chapterName: memChapter.trim() || 'Core Concept',
        frontPrompt: memFront.trim(),
        backAnswer: memBack.trim(),
        memoryTrick: memTrick.trim(),
        isExamRescue: memIsRescue,
      });
      setMemChapter('');
      setMemFront('');
      setMemBack('');
      setMemTrick('');
      setShowAddMemory(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-6">
      {/* Header Row + Mode Switcher */}
      <div className="bento-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-2xl aura-violet-banner flex items-center justify-center text-white shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold tracking-tight">Memorisation Cards</h2>
            <p className="text-xs text-[var(--text-muted)]">
              Active-recall flip cards, mnemonics, and spaced repetition decks
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-full subtle-surface gap-1">
            <button
              type="button"
              onClick={() => setActiveMode('memory')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                activeMode === 'memory'
                  ? 'bg-[#7C5CFA] text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              Memory Cards ({memoryNotes.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveMode('decks')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                activeMode === 'decks'
                  ? 'bg-[#7C5CFA] text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              Spaced Decks ({decks.length})
            </button>
          </div>

          {activeMode === 'memory' ? (
            <button
              type="button"
              onClick={() => setShowAddMemory((prev) => !prev)}
              className="glow-pill text-white px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {showAddMemory ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {showAddMemory ? 'Close Form' : 'New Memory Card'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowDeckModal((prev) => !prev)}
              className="glow-pill text-white px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {showDeckModal ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {showDeckModal ? 'Cancel' : 'New Subject Deck'}
            </button>
          )}
        </div>
      </div>

      {/* MEMORY CARDS & MNEMONICS MODE */}
      {activeMode === 'memory' && (
        <div className="space-y-5">
          <div className="bento-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'Physics', 'Chemistry', 'Mathematics', 'English', 'Sanskrit'] as const).map(
                  (sub) => (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => setMemSubjectFilter(sub)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition ${
                        memSubjectFilter === sub
                          ? 'bg-[#7C5CFA] text-white'
                          : 'subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      {sub === 'all' ? 'All Subjects' : sub}
                    </button>
                  )
                )}
              </div>

              {memoryNotes.length === 0 && (
                <button
                  type="button"
                  onClick={() => void onSeedStarterRescueNotes()}
                  className="subtle-surface px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer text-[var(--accent-text)]"
                >
                  Load Starter Mnemonics
                </button>
              )}
            </div>

            {showAddMemory && (
              <form
                onSubmit={handleCreateMemorySubmit}
                className="p-4 rounded-2xl subtle-surface space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={memClass}
                    onChange={(e) => setMemClass(e.target.value as JeeClassLevel)}
                    className="life-input px-3 py-2 rounded-xl text-xs font-semibold"
                  >
                    <option value="11">Class 11</option>
                    <option value="12">Class 12</option>
                  </select>
                  <select
                    value={memSubject}
                    onChange={(e) => setMemSubject(e.target.value as MemoryNoteSubject)}
                    className="life-input px-3 py-2 rounded-xl text-xs font-semibold"
                  >
                    <option value="Physics">Physics</option>
                    <option value="Chemistry">Chemistry</option>
                    <option value="Mathematics">Mathematics</option>
                    <option value="English">English</option>
                    <option value="Sanskrit">Sanskrit</option>
                  </select>
                  <input
                    type="text"
                    maxLength={120}
                    value={memChapter}
                    onChange={(e) => setMemChapter(e.target.value)}
                    placeholder="Chapter name..."
                    className="life-input px-3 py-2 rounded-xl text-xs"
                  />
                </div>
                <input
                  type="text"
                  required
                  maxLength={400}
                  value={memFront}
                  onChange={(e) => setMemFront(e.target.value)}
                  placeholder="Front prompt (question or concept to recall)..."
                  className="life-input w-full px-3.5 py-2.5 rounded-xl text-xs"
                />
                <textarea
                  required
                  rows={2}
                  maxLength={800}
                  value={memBack}
                  onChange={(e) => setMemBack(e.target.value)}
                  placeholder="Back answer (formula, steps, or definition)..."
                  className="life-input w-full px-3.5 py-2.5 rounded-xl text-xs"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <input
                    type="text"
                    maxLength={300}
                    value={memTrick}
                    onChange={(e) => setMemTrick(e.target.value)}
                    placeholder="Mnemonic / memory trick..."
                    className="life-input flex-1 min-w-[200px] px-3.5 py-2 rounded-xl text-xs"
                  />
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={memIsRescue}
                      onChange={(e) => setMemIsRescue(e.target.checked)}
                    />
                    Include in 1-Day Exam Rescue
                  </label>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="glow-pill text-white px-5 py-2 rounded-full text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'Saving...' : 'Save Memory Card'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {filteredMemoryNotes.length === 0 ? (
            <div className="bento-card p-10 text-center space-y-3">
              <p className="font-bold text-sm">No memorisation flip cards in this subject yet.</p>
              <p className="text-xs text-[var(--text-muted)]">
                Create a card above or load starter JEE &amp; Board mnemonics to begin active recall.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredMemoryNotes.map((note) => {
                const flipped = Boolean(flippedMemoryIds[note.id]);
                return (
                  <div
                    key={note.id}
                    onClick={() =>
                      setFlippedMemoryIds((prev) => ({ ...prev, [note.id]: !prev[note.id] }))
                    }
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setFlippedMemoryIds((prev) => ({ ...prev, [note.id]: !prev[note.id] }));
                      }
                    }}
                    className="bento-card bento-card-interactive p-5 flex flex-col justify-between gap-4 cursor-pointer min-h-[210px]"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[var(--accent-text)] truncate">
                          Class {note.classLevel} {note.subject} · {note.chapterName}
                        </span>
                        <div
                          className="flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => void onToggleMemoryRescue(note.id, !note.isExamRescue)}
                            title={
                              note.isExamRescue
                                ? 'Included in 1-Day Exam Rescue'
                                : 'Pin to 1-Day Exam Rescue'
                            }
                            className={`p-1.5 rounded-lg cursor-pointer transition ${
                              note.isExamRescue
                                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                : 'text-[var(--text-muted)] hover:text-amber-600'
                            }`}
                          >
                            <Flame className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onAskAiAboutCard(
                                `Give me a memorable mnemonic and quick exam example for "${note.chapterName}": ${note.frontPrompt}`
                              )
                            }
                            className="p-1.5 rounded-lg text-sky-600 dark:text-sky-400 hover:bg-sky-500/10 cursor-pointer"
                            title="Ask AI Co-Pilot"
                            aria-label="Ask AI Co-Pilot"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteMemoryNote(note.id)}
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-600 cursor-pointer"
                            aria-label="Delete memory card"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {!flipped ? (
                        <div className="py-2 space-y-1.5">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                            Active Recall Prompt
                          </p>
                          <p className="font-bold text-sm sm:text-base leading-relaxed text-[var(--text-main)]">
                            {note.frontPrompt}
                          </p>
                        </div>
                      ) : (
                        <div className="subtle-surface rounded-2xl p-3.5 space-y-2 text-xs leading-relaxed">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                            Answer &amp; Mnemonic
                          </p>
                          <p className="text-[var(--text-main)] font-semibold">{note.backAnswer}</p>
                          {note.memoryTrick && (
                            <p className="text-amber-700 dark:text-amber-300 font-bold">
                              Mnemonic: {note.memoryTrick}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)] pt-1 border-t border-[var(--border-glass)]">
                      <span className="inline-flex items-center gap-1.5">
                        <RotateCw className="w-3.5 h-3.5 text-[#7C5CFA]" />
                        {flipped ? 'Tap card to flip back' : 'Tap card to flip answer & trick'}
                      </span>
                      <span className="text-[#7C5CFA] font-bold">
                        {flipped ? 'Flipped' : 'Reveal'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SPACED REPETITION DECKS MODE */}
      {activeMode === 'decks' && (
        <>

      {/* Inline Create Deck Form */}
      {showDeckModal && (
        <form
          onSubmit={handleCreateDeckSubmit}
          className="bento-card p-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
        >
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5">
              Deck Title
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={deckTitle}
              onChange={(e) => setDeckTitle(e.target.value)}
              placeholder="e.g., Electrostatics & Gauss Law"
              className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5">
              Subject
            </label>
            <select
              value={deckSubject}
              onChange={(e) => setDeckSubject(e.target.value)}
              className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm cursor-pointer"
            >
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5">
              Focus Area
            </label>
            <input
              type="text"
              maxLength={200}
              value={deckDesc}
              onChange={(e) => setDeckDesc(e.target.value)}
              placeholder="Formulas, key traps..."
              className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="glow-pill w-full text-white py-2.5 px-4 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              Create Deck
            </button>
          </div>
        </form>
      )}

      {/* Deck Selector Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {decks.map((deck) => {
          const allForDeck = cards.filter((c) => c.deckId === deck.id);
          const dueForDeck = allForDeck.filter((c) => c.nextReviewDate <= today).length;
          const masteredForDeck = allForDeck.filter(
            (c) => c.nextReviewDate > today && c.repetitions >= 1
          ).length;
          const pct = allForDeck.length > 0 ? Math.round((masteredForDeck / allForDeck.length) * 100) : 0;
          const miniCirc = 2 * Math.PI * 18;
          const miniOffset = miniCirc - (pct / 100) * miniCirc;
          const isSelected = deck.id === selectedDeckId;

          return (
            <div
              key={deck.id}
              onClick={() => handleSelectDeck(deck.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') handleSelectDeck(deck.id);
              }}
              className={`bento-card p-5 cursor-pointer flex items-center justify-between gap-4 transition ${
                isSelected ? 'ring-2 ring-[var(--accent-primary)]/60' : 'bento-card-interactive'
              }`}
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--accent-text)]">{deck.subject}</p>
                <h3 className="font-bold text-base truncate mt-0.5">{deck.title}</h3>
                <p className="text-xs text-[var(--text-muted)] mt-1">
                  <span className="font-mono-num font-semibold text-[var(--text-main)]">
                    {dueForDeck} due
                  </span>{' '}
                  <span aria-hidden="true">·</span>{' '}
                  <span className="font-mono-num">{allForDeck.length} cards</span>
                </p>
              </div>

              <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full" viewBox="0 0 44 44" aria-hidden="true">
                  <circle cx="22" cy="22" r="18" stroke="var(--ring-track)" strokeWidth="4" fill="none" />
                  <circle
                    className="progress-ring-circle"
                    cx="22"
                    cy="22"
                    r="18"
                    stroke="var(--accent-primary)"
                    strokeWidth="4"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={miniCirc}
                    strokeDashoffset={miniOffset}
                  />
                </svg>
                <span className="absolute font-mono-num text-[11px] font-bold">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Active Deck Workspace */}
      {!activeDeck ? (
        <div className="bento-card p-10 text-center space-y-3">
          <p className="text-base font-bold">No flashcard decks yet</p>
          <p className="text-xs text-[var(--text-muted)]">
            Create your first subject deck above to start spaced repetition reviews.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* LEFT 4 COLS: DECK CIRCULAR PROGRESS GRAPH & STATS */}
          <div className="lg:col-span-4 bento-card p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-[var(--accent-text)]">
                    {activeDeck.subject} Deck Progress
                  </p>
                  <h3 className="text-lg font-extrabold tracking-tight mt-0.5">{activeDeck.title}</h3>
                  {activeDeck.description && (
                    <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                      {activeDeck.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void onDeleteDeck(
                      activeDeck.id,
                      deckCards.map((c) => c.id)
                    )
                  }
                  className="p-2 rounded-xl text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                  title="Delete deck"
                  aria-label="Delete deck"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Circular SVG Progress Ring (matching Focus Timer aesthetic) */}
              <div className="relative w-44 h-44 mx-auto my-5 flex items-center justify-center">
                <svg className="w-full h-full" viewBox="0 0 110 110" aria-hidden="true">
                  <defs>
                    <linearGradient id="deckRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="var(--accent-primary)" />
                      <stop offset="100%" stopColor="var(--accent-secondary)" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="55"
                    cy="55"
                    r={DECK_RING_R}
                    stroke="var(--ring-track)"
                    strokeWidth="8"
                    fill="none"
                  />
                  <circle
                    className="progress-ring-circle"
                    cx="55"
                    cy="55"
                    r={DECK_RING_R}
                    stroke="url(#deckRingGrad)"
                    strokeWidth="8"
                    strokeLinecap="round"
                    fill="none"
                    strokeDasharray={DECK_RING_CIRC}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono-num text-3xl font-extrabold">{masteryPct}%</span>
                  <span className="text-xs text-[var(--text-muted)] mt-0.5">Mastered</span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="subtle-surface rounded-xl py-2.5 px-2">
                  <div className="font-mono-num text-base font-extrabold text-amber-600 dark:text-amber-400">
                    {dueCards.length}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">Due Today</div>
                </div>
                <div className="subtle-surface rounded-xl py-2.5 px-2">
                  <div className="font-mono-num text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                    {masteredCount}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">Scheduled</div>
                </div>
                <div className="subtle-surface rounded-xl py-2.5 px-2">
                  <div className="font-mono-num text-base font-extrabold">{deckCards.length}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">Total</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowAddCard((prev) => !prev)}
                className="w-full subtle-surface py-2.5 px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {showAddCard ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                {showAddCard ? 'Close Card Form' : 'Add Card to Deck'}
              </button>
            </div>
          </div>

          {/* RIGHT 8 COLS: INTERACTIVE SPACED-REPETITION STUDY STAGE */}
          <div className="lg:col-span-8 bento-card p-6 flex flex-col justify-between gap-5">
            {showAddCard ? (
              <form onSubmit={handleCreateCardSubmit} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base">Add Flashcard to {activeDeck.title}</h3>
                  <button
                    type="button"
                    onClick={() => setShowAddCard(false)}
                    className="text-xs text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer"
                  >
                    Back to Review
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5">
                    Front (Question / Concept)
                  </label>
                  <textarea
                    required
                    rows={3}
                    maxLength={400}
                    value={cardFront}
                    onChange={(e) => setCardFront(e.target.value)}
                    placeholder="e.g., State Kirchhoff's Loop Law and the conservation principle behind it."
                    className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5">
                    Back (Answer / Formula)
                  </label>
                  <textarea
                    required
                    rows={3}
                    maxLength={800}
                    value={cardBack}
                    onChange={(e) => setCardBack(e.target.value)}
                    placeholder="e.g., ΣΔV = 0 around any closed circuit loop; follows Conservation of Energy."
                    className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm resize-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5">
                    Optional Hint
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={cardHint}
                    onChange={(e) => setCardHint(e.target.value)}
                    placeholder="Quick memory cue..."
                    className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddCard(false)}
                    className="px-4 py-2.5 rounded-xl subtle-surface text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="glow-pill text-white px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    Save Flashcard
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <Brain className="w-4 h-4 text-[var(--accent-primary)]" />
                    <span>
                      {practiceAllMode
                        ? `Practice All (${studyQueue.length} cards)`
                        : `Due Queue (${dueCards.length} ready today)`}
                    </span>
                  </div>

                  {deckCards.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setPracticeAllMode((prev) => !prev);
                        setCardIndex(0);
                        setIsFlipped(false);
                        setShowHint(false);
                      }}
                      className="text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {practiceAllMode ? 'Show Due Only' : 'Practice All Cards'}
                    </button>
                  )}
                </div>

                {lastScheduleNote && (
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3.5 py-2 text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{lastScheduleNote}</span>
                  </div>
                )}

                {!currentCard ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center py-10 space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <h4 className="text-lg font-extrabold">
                      {deckCards.length === 0
                        ? 'This deck has no cards yet'
                        : 'All due reviews complete for today'}
                    </h4>
                    <p className="text-xs text-[var(--text-muted)] max-w-sm leading-relaxed">
                      {deckCards.length === 0
                        ? 'Add your first concept question and formula to begin spaced repetition.'
                        : 'Spaced repetition has scheduled every card in this deck for future recall. You can practice all cards early or add more.'}
                    </p>
                    <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                      {deckCards.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPracticeAllMode(true);
                            setCardIndex(0);
                          }}
                          className="glow-pill text-white px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                        >
                          Review All Cards Again
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowAddCard(true)}
                        className="subtle-surface px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                      >
                        + Add Flashcard
                      </button>
                    </div>
                    {deckCards.length > 0 && (
                      <div className="w-full pt-4 text-left">
                        <AdBanner
                          profile={profile}
                          slotId="practice-results-banner"
                          format="horizontal"
                          onRemoveAds={
                            onRequestUpgrade
                              ? () => onRequestUpgrade('plus', 'Ad-Free Practice Reviews & Unlimited AI')
                              : undefined
                          }
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col justify-between gap-4">
                    {/* Interactive Flip Surface */}
                    <div
                      onClick={() => setIsFlipped((prev) => !prev)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setIsFlipped((prev) => !prev);
                      }}
                      className="min-h-[220px] rounded-2xl subtle-surface p-7 flex flex-col justify-between cursor-pointer transition hover:border-[var(--accent-primary)]/45"
                    >
                      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span className="font-semibold text-[var(--accent-text)]">
                          {isFlipped ? 'Answer' : 'Question'}
                        </span>
                        <span className="font-mono-num">
                          Interval: {currentCard.intervalDays}d · Ease {currentCard.easeFactor.toFixed(2)}
                        </span>
                      </div>

                      <div className="my-5 text-center space-y-3">
                        <p className="text-base sm:text-lg font-bold leading-relaxed [text-wrap:balance]">
                          {isFlipped ? currentCard.back : currentCard.front}
                        </p>
                        {!isFlipped && showHint && currentCard.hint && (
                          <p className="text-xs text-[var(--accent-text)] font-medium">
                            Hint: {currentCard.hint}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1.5">
                          <RotateCw className="w-3.5 h-3.5" />
                          Click card to {isFlipped ? 'show question' : 'reveal answer'}
                        </span>
                        <div
                          className="flex items-center gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {!isFlipped && currentCard.hint && (
                            <button
                              type="button"
                              onClick={() => setShowHint((p) => !p)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              {showHint ? 'Hide Hint' : 'Hint'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onAskAiAboutCard(
                                `Explain this ${activeDeck.subject} flashcard clearly with an exam example: "${currentCard.front}"`
                              )
                            }
                            className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            Ask AI
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Rating Controls (Easy vs Hard Spaced Repetition) */}
                    {!isFlipped ? (
                      <button
                        type="button"
                        onClick={() => setIsFlipped(true)}
                        className="glow-pill w-full text-white py-3.5 rounded-2xl font-bold text-sm cursor-pointer"
                      >
                        Reveal Answer
                      </button>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleRate('hard')}
                          className="py-3.5 px-4 rounded-2xl border border-amber-500/35 bg-amber-500/12 text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 font-bold text-sm transition cursor-pointer disabled:opacity-60"
                        >
                          Hard · Review in {hardPreview?.intervalDays ?? 1}d (+10 XP)
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleRate('easy')}
                          className="py-3.5 px-4 rounded-2xl border border-emerald-500/35 bg-emerald-500/14 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/22 font-bold text-sm transition cursor-pointer disabled:opacity-60"
                        >
                          Easy · Review in {easyPreview?.intervalDays ?? 2}d (+15 XP)
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Card Schedule Overview Table */}
      {activeDeck && deckCards.length > 0 && (
        <div className="bento-card p-6">
          <h3 className="font-bold text-sm mb-3">
            Deck Schedule ({deckCards.length} cards)
          </h3>
          <div className="divide-y divide-[var(--border-glass)]">
            {deckCards.map((c) => {
              const isDue = c.nextReviewDate <= today;
              return (
                <div
                  key={c.id}
                  className="py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-sm truncate">{c.front}</p>
                    <p className="text-[var(--text-muted)] truncate mt-0.5">{c.back}</p>
                  </div>
                  <div className="flex items-center gap-4 shrink-0 font-mono-num">
                    <span className={isDue ? 'text-amber-600 dark:text-amber-400 font-bold' : 'text-emerald-600 dark:text-emerald-400'}>
                      {isDue ? 'Due now' : `Next: ${c.nextReviewDate}`}
                    </span>
                    <span className="text-[var(--text-muted)]">{c.intervalDays}d</span>
                    <button
                      type="button"
                      onClick={() => void onDeleteCard(c.id)}
                      aria-label="Delete flashcard"
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
        </>
      )}
    </section>
  );
}
