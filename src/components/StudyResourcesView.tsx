import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  FlaskConical,
  Library,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { SEEDED_STUDY_RESOURCES } from '../data/studyResources';
import type {
  PaidPlanTier,
  StudyResource,
  StudyResourceBoardTag,
  StudyResourceCategory,
  UserProfile,
} from '../types';
import { AdBanner } from './AdBanner';

interface StudyResourcesViewProps {
  profile: UserProfile;
  customResources: StudyResource[];
  onCreateResource: (input: {
    title: string;
    provider: string;
    category: StudyResourceCategory;
    classRange: string;
    boardTag: StudyResourceBoardTag;
    subject: string;
    resourceUrl: string;
    description: string;
    isOfficial?: boolean;
  }) => Promise<void>;
  onDeleteResource: (resourceId: string) => Promise<void>;
  onRequestUpgrade?: (tier: PaidPlanTier, featureLabel: string) => void;
}

const CATEGORIES: Array<'All' | StudyResourceCategory> = [
  'All',
  'Textbook',
  'PYQ & Model Papers',
  'Video Lectures',
  'Interactive Labs',
  'Competitive Prep',
];

const BOARD_FILTERS: Array<{ id: 'ALL_BOARDS' | StudyResourceBoardTag; label: string }> = [
  { id: 'ALL_BOARDS', label: 'All Portals' },
  { id: 'ALL', label: 'National / NCERT' },
  { id: 'TG_STATE', label: 'Telangana (TG)' },
  { id: 'AP_STATE', label: 'Andhra Pradesh (AP)' },
  { id: 'CBSE', label: 'CBSE' },
  { id: 'JEE_NEET', label: 'JEE / NEET' },
];

function sanitizeHttpsUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function StudyResourcesView({
  profile,
  customResources,
  onCreateResource,
  onDeleteResource,
  onRequestUpgrade,
}: StudyResourcesViewProps) {
  const canManage = profile.role === 'admin' || profile.role === 'teacher';

  const [categoryFilter, setCategoryFilter] = useState<'All' | StudyResourceCategory>('All');
  const [boardFilter, setBoardFilter] = useState<'ALL_BOARDS' | StudyResourceBoardTag>('ALL_BOARDS');
  const [searchQuery, setSearchQuery] = useState('');

  // Add source form state (teacher/admin only)
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [provider, setProvider] = useState('');
  const [category, setCategory] = useState<StudyResourceCategory>('Textbook');
  const [classRange, setClassRange] = useState('1-12');
  const [boardTag, setBoardTag] = useState<StudyResourceBoardTag>('ALL');
  const [subject, setSubject] = useState('All Subjects');
  const [resourceUrl, setResourceUrl] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const customIds = useMemo(
    () => new Set(customResources.map((r) => r.id)),
    [customResources]
  );

  const allResources = useMemo(() => {
    const merged = [...customResources, ...SEEDED_STUDY_RESOURCES];
    const seenUrls = new Set<string>();
    return merged.filter((r) => {
      const key = `${r.title.toLowerCase()}|${r.resourceUrl.toLowerCase()}`;
      if (seenUrls.has(key)) return false;
      seenUrls.add(key);
      return true;
    });
  }, [customResources]);

  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allResources.filter((r) => {
      if (categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      if (boardFilter !== 'ALL_BOARDS' && r.boardTag !== boardFilter) return false;
      if (q) {
        const hay = `${r.title} ${r.provider} ${r.subject} ${r.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allResources, categoryFilter, boardFilter, searchQuery]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const safeUrl = sanitizeHttpsUrl(resourceUrl);
    if (!safeUrl) {
      setFormError('Please enter a valid https:// URL (e.g. https://ncert.nic.in/...)');
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      await onCreateResource({
        title,
        provider,
        category,
        classRange,
        boardTag,
        subject,
        resourceUrl: safeUrl,
        description,
        isOfficial: profile.role === 'admin',
      });
      setTitle('');
      setProvider('');
      setResourceUrl('');
      setDescription('');
      setShowAddForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save study resource.');
    } finally {
      setSaving(false);
    }
  };

  const categoryIconAndTint = (cat: StudyResourceCategory) => {
    if (cat === 'Textbook') {
      return {
        icon: BookOpen,
        tint: 'bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300',
      };
    }
    if (cat === 'PYQ & Model Papers') {
      return {
        icon: FileText,
        tint: 'bg-[#EBF6FF] dark:bg-sky-500/20 text-sky-600 dark:text-sky-300',
      };
    }
    if (cat === 'Video Lectures') {
      return {
        icon: Video,
        tint: 'bg-[#FCE7F3] dark:bg-pink-500/20 text-rose-600 dark:text-rose-300',
      };
    }
    if (cat === 'Interactive Labs') {
      return {
        icon: FlaskConical,
        tint: 'bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300',
      };
    }
    return {
      icon: Sparkles,
      tint: 'bg-[#FEF7E0] dark:bg-amber-500/20 text-amber-700 dark:text-amber-300',
    };
  };

  return (
    <section className="space-y-6">
      {/* Header Bento Card */}
      <div className="bento-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl aura-violet-banner flex items-center justify-center text-white shrink-0">
              <Library className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Curated Study Sources &amp; Textbook Vault
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
                Official Class 1–12 NCERT, TG &amp; AP SCERT textbooks, DIKSHA lessons, NTA papers &amp; interactive labs
              </p>
            </div>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="aura-violet-banner text-white px-4 py-2.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-95"
            >
              {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {showAddForm ? 'Close Form' : 'Add Study Source'}
            </button>
          )}
        </div>

        {/* Search & Board Filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search NCERT, SCERT, PhET, JEE, Physics..."
              className="life-input w-full pl-10 pr-4 py-2.5 rounded-xl text-xs sm:text-sm"
            />
          </div>

          <select
            aria-label="Filter study sources by board"
            value={boardFilter}
            onChange={(e) =>
              setBoardFilter(e.target.value as 'ALL_BOARDS' | StudyResourceBoardTag)
            }
            className="life-input px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
          >
            {BOARD_FILTERS.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </select>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-[#7C5CFA] text-white shadow-xs'
                    : 'subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Add Study Resource Form (Teachers & Admins) */}
      {canManage && showAddForm && (
        <form onSubmit={handleAddSubmit} className="bento-card p-6 space-y-4">
          <h3 className="font-extrabold text-base">Publish Verified Study Source</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                Resource Title
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., TS Inter 1st Year Maths Model Paper"
                className="life-input w-full px-3.5 py-2 rounded-xl text-xs sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                Provider / Publisher
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                placeholder="e.g., TSBIE / NCERT"
                className="life-input w-full px-3.5 py-2 rounded-xl text-xs sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                Official HTTPS URL
              </label>
              <input
                type="url"
                required
                maxLength={500}
                value={resourceUrl}
                onChange={(e) => setResourceUrl(e.target.value)}
                placeholder="https://..."
                className="life-input w-full px-3.5 py-2 rounded-xl text-xs sm:text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as StudyResourceCategory)}
                className="life-input w-full px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
              >
                {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                Board / Exam Tag
              </label>
              <select
                value={boardTag}
                onChange={(e) => setBoardTag(e.target.value as StudyResourceBoardTag)}
                className="life-input w-full px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <option value="ALL">National / All Boards</option>
                <option value="TG_STATE">Telangana State</option>
                <option value="AP_STATE">Andhra Pradesh State</option>
                <option value="CBSE">CBSE</option>
                <option value="JEE_NEET">JEE / NEET</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  Class Range
                </label>
                <input
                  type="text"
                  required
                  maxLength={20}
                  value={classRange}
                  onChange={(e) => setClassRange(e.target.value)}
                  placeholder="1-12"
                  className="life-input w-full px-3 py-2 rounded-xl text-xs sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
                  Subject
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="All Subjects"
                  className="life-input w-full px-3 py-2 rounded-xl text-xs sm:text-sm"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1">
              Description
            </label>
            <input
              type="text"
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary of what students can access in this portal..."
              className="life-input w-full px-3.5 py-2 rounded-xl text-xs sm:text-sm"
            />
          </div>

          {formError && (
            <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{formError}</p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="aura-violet-banner text-white px-5 py-2.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Save to Vault
            </button>
          </div>
        </form>
      )}

      {/* Study Resources Grid */}
      {filteredResources.length === 0 ? (
        <div className="bento-card p-10 text-center space-y-2">
          <Library className="w-8 h-8 text-[#7C5CFA] mx-auto" />
          <p className="font-bold text-sm">No matching study resources</p>
          <p className="text-xs text-[var(--text-muted)]">
            Try clearing your search query or switching to &ldquo;All&rdquo; categories.
          </p>
        </div>
      ) : (
        (() => {
          const renderResourceCard = (res: StudyResource) => {
            const safeUrl = sanitizeHttpsUrl(res.resourceUrl);
            const meta = categoryIconAndTint(res.category);
            const Icon = meta.icon;
            const isCustomFirestore = customIds.has(res.id);
            const canDelete =
              isCustomFirestore &&
              (profile.role === 'admin' ||
                (profile.role === 'teacher' && res.createdByUid === profile.ownerId));

            return (
              <div
                key={res.id}
                className="bento-card p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${meta.tint}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      {res.isOfficial && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#E8F8EE] dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          Official
                        </span>
                      )}
                      <span className="px-2.5 py-0.5 rounded-full subtle-surface text-[10px] font-bold text-[var(--text-muted)]">
                        Class {res.classRange}
                      </span>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => void onDeleteResource(res.id)}
                          aria-label={`Delete ${res.title}`}
                          className="p-1 text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-extrabold text-sm sm:text-base text-[var(--text-main)] leading-snug">
                      {res.title}
                    </h3>
                    <p className="text-[11px] font-semibold text-[#6344F5] dark:text-violet-300 mt-0.5">
                      {res.provider} · {res.subject}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] mt-2 leading-relaxed">
                      {res.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-glass)]">
                  <span className="text-[11px] font-bold text-[var(--text-muted)]">
                    {res.category}
                  </span>
                  {safeUrl ? (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-1.5 rounded-full bg-[#F3EEFF] dark:bg-violet-500/20 text-[#6344F5] dark:text-violet-300 text-xs font-extrabold inline-flex items-center gap-1.5 hover:opacity-90"
                    >
                      Open Portal
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <span className="text-[11px] text-rose-500 font-semibold">
                      Invalid URL
                    </span>
                  )}
                </div>
              </div>
            );
          };

          const firstChunk = filteredResources.slice(0, 6);
          const secondChunk = filteredResources.slice(6);

          return (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {firstChunk.map(renderResourceCard)}
              </div>

              <AdBanner
                profile={profile}
                slotId="study-sources-mid"
                format="horizontal"
                onRemoveAds={
                  onRequestUpgrade
                    ? () => onRequestUpgrade('plus', 'Ad-Free Textbook Vault & Unlimited AI')
                    : undefined
                }
              />

              {secondChunk.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {secondChunk.map(renderResourceCard)}
                </div>
              )}
            </div>
          );
        })()
      )}
    </section>
  );
}
