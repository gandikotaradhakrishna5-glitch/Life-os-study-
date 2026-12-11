import React, { useMemo, useState } from 'react';
import { Award, Flame, Plus, Trash2, Trophy, UserPlus, X } from 'lucide-react';
import {
  computeRankFromXp,
  getTodayIsoDate,
  type ClassmatePeer,
  type LeaderboardEntry,
  type UserProfile,
} from '../types';

interface LeaderboardWidgetProps {
  profile: UserProfile;
  classmates: ClassmatePeer[];
  publicPeers: LeaderboardEntry[];
  onAddClassmate: (input: {
    name: string;
    examTarget: string;
    xp: number;
    dailyXp: number;
    streakDays: number;
  }) => Promise<void>;
  onRemoveClassmate: (peerId: string) => Promise<void>;
}

type RankMode = 'daily' | 'alltime';

interface UnifiedRow {
  id: string;
  name: string;
  initials: string;
  examTarget: string;
  activeSubject?: string;
  isStudying?: boolean;
  xp: number;
  dailyXp: number;
  streakDays: number;
  level: number;
  isCurrentUser: boolean;
  removablePeerId?: string;
}

export function LeaderboardWidget({
  profile,
  classmates,
  publicPeers,
  onAddClassmate,
  onRemoveClassmate,
}: LeaderboardWidgetProps) {
  const [rankMode, setRankMode] = useState<RankMode>('daily');
  const [showAddForm, setShowAddForm] = useState(false);
  const [friendName, setFriendName] = useState('');
  const [friendExam, setFriendExam] = useState(profile.examTarget || 'JEE & Board Prep');
  const [friendXp, setFriendXp] = useState('1240');
  const [friendDailyXp, setFriendDailyXp] = useState('120');
  const [saving, setSaving] = useState(false);

  const today = getTodayIsoDate();

  const rankedRows = useMemo<UnifiedRow[]>(() => {
    const map = new Map<string, UnifiedRow>();

    // Current user (authoritative from live profile)
    const userDailyXp = profile.dailyXpDate === today ? profile.dailyXp : 0;
    map.set(`user-${profile.ownerId}`, {
      id: `user-${profile.ownerId}`,
      name: profile.displayName,
      initials: profile.initials,
      examTarget: profile.examTarget,
      activeSubject: profile.activeSubject,
      isStudying: profile.isStudying,
      xp: profile.xp,
      dailyXp: userDailyXp,
      streakDays: profile.streakDays,
      level: computeRankFromXp(profile.xp).level,
      isCurrentUser: true,
    });

    // Live signed-in peers from public leaderboard (excluding self)
    publicPeers.forEach((entry) => {
      if (entry.ownerId === profile.ownerId) return;
      const peerDaily = entry.dailyXpDate === today ? entry.dailyXp : 0;
      map.set(`live-${entry.ownerId}`, {
        id: `live-${entry.ownerId}`,
        name: entry.displayName,
        initials: entry.initials,
        examTarget: entry.examTarget,
        activeSubject: entry.activeSubject,
        isStudying: entry.isStudying,
        xp: entry.xp,
        dailyXp: peerDaily,
        streakDays: entry.streakDays,
        level: computeRankFromXp(entry.xp).level,
        isCurrentUser: false,
      });
    });

    // Study-circle classmates
    classmates.forEach((peer) => {
      map.set(`peer-${peer.id}`, {
        id: `peer-${peer.id}`,
        name: peer.name,
        initials: peer.initials,
        examTarget: peer.examTarget,
        xp: peer.xp,
        dailyXp: peer.dailyXp,
        streakDays: peer.streakDays,
        level: computeRankFromXp(peer.xp).level,
        isCurrentUser: false,
        removablePeerId: peer.id,
      });
    });

    const list = Array.from(map.values());
    list.sort((a, b) => {
      if (rankMode === 'daily') {
        if (b.dailyXp !== a.dailyXp) return b.dailyXp - a.dailyXp;
        return b.xp - a.xp;
      }
      if (b.xp !== a.xp) return b.xp - a.xp;
      return b.dailyXp - a.dailyXp;
    });
    return list;
  }, [profile, classmates, publicPeers, rankMode, today]);

  const currentUserPosition =
    rankedRows.findIndex((r) => r.isCurrentUser) + 1 || rankedRows.length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendName.trim() || saving) return;
    setSaving(true);
    try {
      await onAddClassmate({
        name: friendName.trim(),
        examTarget: friendExam.trim() || 'JEE & Board Prep',
        xp: Math.max(0, Number(friendXp) || 800),
        dailyXp: Math.max(0, Number(friendDailyXp) || 75),
        streakDays: 5,
      });
      setFriendName('');
      setShowAddForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bento-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Trophy className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-base tracking-tight">Study Circle Leaderboard</h3>
            <p className="text-xs text-[var(--text-muted)]">
              You are ranked <span className="font-mono-num font-bold text-[var(--text-main)]">#{currentUserPosition}</span> of{' '}
              <span className="font-mono-num">{rankedRows.length}</span> scholars{' '}
              <span aria-hidden="true">·</span>{' '}
              {rankMode === 'daily' ? 'Sorted by today’s XP gain' : 'Sorted by total Scholar XP'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Toggle Switch: Daily Activity vs All-time Rank */}
          <div
            role="tablist"
            aria-label="Leaderboard ranking mode"
            className="inline-flex items-center p-1 rounded-xl subtle-surface"
          >
            <button
              type="button"
              role="tab"
              aria-selected={rankMode === 'daily'}
              onClick={() => setRankMode('daily')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                rankMode === 'daily'
                  ? 'glow-pill text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              Daily Activity
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={rankMode === 'alltime'}
              onClick={() => setRankMode('alltime')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                rankMode === 'alltime'
                  ? 'glow-pill text-white'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              All-time Rank
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="px-3 py-2 rounded-xl subtle-surface text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showAddForm ? <X className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
            {showAddForm ? 'Close' : 'Add Friend'}
          </button>
        </div>
      </div>

      {/* Inline Add Friend / Classmate Form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="mb-5 p-4 rounded-2xl subtle-surface grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-4">
            <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
              Classmate Name
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={friendName}
              onChange={(e) => setFriendName(e.target.value)}
              placeholder="e.g., Siddharth Rao"
              className="life-input w-full px-3 py-2 rounded-xl text-xs"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
              Exam Goal
            </label>
            <input
              type="text"
              maxLength={80}
              value={friendExam}
              onChange={(e) => setFriendExam(e.target.value)}
              placeholder="JEE Advanced"
              className="life-input w-full px-3 py-2 rounded-xl text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
              Total XP
            </label>
            <input
              type="number"
              min={0}
              max={1000000}
              value={friendXp}
              onChange={(e) => setFriendXp(e.target.value)}
              className="life-input font-mono-num w-full px-3 py-2 rounded-xl text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
              Daily XP
            </label>
            <input
              type="number"
              min={0}
              max={50000}
              value={friendDailyXp}
              onChange={(e) => setFriendDailyXp(e.target.value)}
              className="life-input font-mono-num w-full px-3 py-2 rounded-xl text-xs"
            />
          </div>
          <div className="sm:col-span-1">
            <button
              type="submit"
              disabled={saving}
              className="glow-pill w-full text-white py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
              title="Add classmate"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      )}

      {/* Ranked Table / List */}
      <div className="divide-y divide-[var(--border-glass)]">
        {rankedRows.map((row, index) => {
          const rank = index + 1;
          const medalColor =
            rank === 1
              ? 'text-amber-500 dark:text-amber-400'
              : rank === 2
                ? 'text-zinc-500 dark:text-slate-300'
                : rank === 3
                  ? 'text-orange-500 dark:text-orange-400'
                  : 'text-[var(--text-muted)]';

          return (
            <div
              key={row.id}
              className={`flex items-center justify-between gap-4 py-3 px-3 rounded-2xl transition-colors ${
                row.isCurrentUser
                  ? 'bg-[var(--accent-soft)]'
                  : 'hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className={`w-7 text-center font-mono-num text-sm font-extrabold shrink-0 ${medalColor}`}>
                  {rank <= 3 ? (
                    <span className="inline-flex items-center justify-center gap-0.5">
                      <Award className="w-3.5 h-3.5" />
                      {rank}
                    </span>
                  ) : (
                    `#${rank}`
                  )}
                </div>

                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                    row.isCurrentUser
                      ? 'aura-violet-banner text-white'
                      : 'subtle-surface text-[var(--text-main)]'
                  }`}
                >
                  {row.initials}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-bold text-sm truncate">{row.name}</span>
                    {row.isCurrentUser && (
                      <span className="text-[11px] font-semibold text-[var(--accent-text)] whitespace-nowrap shrink-0">
                        (You)
                      </span>
                    )}
                    {row.isStudying && row.activeSubject && (
                      <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap shrink-0">
                        · Studying {row.activeSubject}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] truncate">
                    <span className="font-mono-num font-semibold text-[var(--text-main)]">
                      LVL {row.level}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{row.examTarget}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-0.5 font-mono-num shrink-0">
                      <Flame className="w-3 h-3 text-amber-500 dark:text-amber-400" />
                      {row.streakDays}d
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <div className="text-right">
                  <div
                    className={`font-mono-num text-sm font-extrabold ${
                      rankMode === 'daily'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-[var(--text-main)]'
                    }`}
                  >
                    {rankMode === 'daily'
                      ? `+${row.dailyXp.toLocaleString()} XP`
                      : `${row.xp.toLocaleString()} XP`}
                  </div>
                  <div className="font-mono-num text-[11px] text-[var(--text-muted)]">
                    {rankMode === 'daily'
                      ? `${row.xp.toLocaleString()} total`
                      : `+${row.dailyXp.toLocaleString()} today`}
                  </div>
                </div>

                {row.removablePeerId && (
                  <button
                    type="button"
                    onClick={() => onRemoveClassmate(row.removablePeerId!)}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                    aria-label={`Remove ${row.name}`}
                    title="Remove friend"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
