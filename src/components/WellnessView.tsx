import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Droplets,
  Dumbbell,
  Minus,
  Moon,
  Plus,
} from 'lucide-react';
import {
  getRecentIsoDates,
  getTodayIsoDate,
  type SleepQuality,
  type UserProfile,
  type WellnessLog,
} from '../types';

interface WellnessViewProps {
  profile: UserProfile;
  wellnessLogs: WellnessLog[];
  todayWellness: WellnessLog | null;
  onUpdateHydration: (delta: number) => Promise<void>;
  onUpdateSleep: (hours: number, quality: SleepQuality) => Promise<void>;
  onLogWorkout: (minutes: number, type: string) => Promise<void>;
  onToggleHabit: (
    key: 'habitStretch' | 'habitEyeBreak' | 'habitWalk' | 'habitPosture',
    next: boolean
  ) => Promise<void>;
}

const HABIT_ITEMS: Array<{
  key: 'habitStretch' | 'habitEyeBreak' | 'habitWalk' | 'habitPosture';
  label: string;
  detail: string;
}> = [
  { key: 'habitStretch', label: 'Desk Mobility Stretch', detail: '5 min shoulder & spine reset' },
  { key: 'habitEyeBreak', label: '20-20-20 Eye Break', detail: 'Reduce screen strain during study blocks' },
  { key: 'habitWalk', label: 'Outdoor Walk', detail: '15 min sunlight & fresh air' },
  { key: 'habitPosture', label: 'Ergonomic Posture Check', detail: 'Neutral neck & lower back alignment' },
];

export function WellnessView({
  profile,
  wellnessLogs,
  todayWellness,
  onUpdateHydration,
  onUpdateSleep,
  onLogWorkout,
  onToggleHabit,
}: WellnessViewProps) {
  const today = getTodayIsoDate();
  const waterCups = todayWellness?.waterCups ?? 0;
  const waterGoal = profile.dailyWaterGoal || 8;
  const waterPct = Math.min(100, Math.round((waterCups / waterGoal) * 100));

  const [sleepHours, setSleepHours] = useState<string>(
    String(todayWellness?.sleepHours ?? 7.5)
  );
  const [sleepQuality, setSleepQuality] = useState<SleepQuality>(
    todayWellness?.sleepQuality ?? 'good'
  );
  const [workoutMinutes, setWorkoutMinutes] = useState<string>(
    String(todayWellness?.workoutMinutes ?? 20)
  );
  const [workoutType, setWorkoutType] = useState<string>(
    todayWellness?.workoutType || 'Mobility & Core'
  );

  const weeklyWellness = useMemo(() => {
    const recent = getRecentIsoDates(7);
    return recent.map((d) => {
      const log = wellnessLogs.find((w) => w.date === d.date);
      return {
        date: d.date,
        dayLabel: d.dayLabel,
        water: log?.waterCups ?? 0,
        sleep: log?.sleepHours ?? 0,
      };
    });
  }, [wellnessLogs]);

  const handleSleepSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const hrs = Number(sleepHours);
    if (Number.isNaN(hrs)) return;
    await onUpdateSleep(hrs, sleepQuality);
  };

  const handleWorkoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Number(workoutMinutes);
    if (Number.isNaN(mins)) return;
    await onLogWorkout(mins, workoutType);
  };

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* HYDRATION CARD */}
        <div className="lg:col-span-4 bento-card p-6 flex flex-col justify-between gap-5">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-sky-600 dark:text-sky-400">Hydration Telemetry</span>
              <Droplets className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            </div>
            <div className="font-mono-num text-4xl font-extrabold">
              {waterCups}
              <span className="text-lg text-[var(--text-muted)] font-medium">/{waterGoal} cups</span>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Synced live with your Dashboard · +10 XP per cup up to goal
            </p>
            <div className="w-full h-2.5 rounded-full bg-[var(--ring-track)] mt-4 overflow-hidden">
              <div
                className="h-full bg-sky-400 rounded-full transition-all duration-300"
                style={{ width: `${waterPct}%` }}
              />
            </div>
          </div>

          <div className="flex gap-2.5">
            <button
              type="button"
              onClick={() => void onUpdateHydration(-1)}
              className="px-4 py-3 rounded-2xl subtle-surface font-bold text-sm inline-flex items-center justify-center cursor-pointer"
              aria-label="Remove one cup"
            >
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => void onUpdateHydration(1)}
              className="flex-1 glow-pill text-white py-3 px-4 rounded-2xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Log 1 Cup
            </button>
          </div>
        </div>

        {/* SLEEP LOGGER */}
        <form
          onSubmit={handleSleepSubmit}
          className="lg:col-span-4 bento-card p-6 flex flex-col justify-between gap-4"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-purple-600 dark:text-purple-400">Sleep Recovery</span>
              <Moon className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            </div>

            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1.5">
                Hours Slept Last Night
              </label>
              <input
                type="number"
                step="0.5"
                min={0}
                max={24}
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
                className="life-input font-mono-num w-full px-3.5 py-2.5 rounded-xl text-base font-bold"
              />
            </div>

            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1.5">
                Recovery Quality
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['great', 'good', 'fair', 'poor'] as SleepQuality[]).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setSleepQuality(q)}
                    className={`py-2 rounded-xl text-xs font-semibold capitalize transition cursor-pointer ${
                      sleepQuality === q
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] border border-[var(--accent-primary)]/40'
                        : 'subtle-surface text-[var(--text-muted)]'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            className="subtle-surface w-full py-3 rounded-2xl text-xs font-bold hover:border-[var(--accent-primary)]/40 transition cursor-pointer"
          >
            Save Sleep Log
          </button>
        </form>

        {/* WORKOUT & MOBILITY LOGGER */}
        <form
          onSubmit={handleWorkoutSubmit}
          className="lg:col-span-4 bento-card p-6 flex flex-col justify-between gap-4"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Movement &amp; Mobility</span>
              <Dumbbell className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>

            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1.5">
                Activity Type
              </label>
              <input
                type="text"
                maxLength={60}
                value={workoutType}
                onChange={(e) => setWorkoutType(e.target.value)}
                placeholder="Run, Stretching, Pushups..."
                className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm"
              />
            </div>

            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1.5">
                Duration (minutes)
              </label>
              <input
                type="number"
                min={0}
                max={300}
                value={workoutMinutes}
                onChange={(e) => setWorkoutMinutes(e.target.value)}
                className="life-input font-mono-num w-full px-3.5 py-2.5 rounded-xl text-base font-bold"
              />
            </div>
          </div>

          <button
            type="submit"
            className="glow-pill text-white w-full py-3 rounded-2xl text-xs font-bold cursor-pointer"
          >
            Log Movement (+20 XP)
          </button>
        </form>
      </div>

      {/* ROW 2: DAILY MICRO-HABITS + 7-DAY CONSISTENCY */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bento-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Daily Study Wellness Habits
            </h3>
            <span className="font-mono-num text-xs text-[var(--text-muted)]">
              {
                HABIT_ITEMS.filter((h) => Boolean(todayWellness?.[h.key])).length
              }{' '}
              / {HABIT_ITEMS.length}
            </span>
          </div>

          <div className="space-y-2.5">
            {HABIT_ITEMS.map((item) => {
              const checked = Boolean(todayWellness?.[item.key]);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => void onToggleHabit(item.key, !checked)}
                  className="w-full subtle-surface rounded-2xl p-3.5 flex items-center gap-3.5 text-left transition cursor-pointer"
                >
                  <span
                    className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 transition ${
                      checked
                        ? 'bg-emerald-500 text-white'
                        : 'border border-[var(--text-muted)]/50'
                    }`}
                  >
                    {checked && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <div>
                    <p className={`text-sm font-semibold ${checked ? 'line-through opacity-60' : ''}`}>
                      {item.label}
                    </p>
                    <p className="text-xs text-[var(--text-muted)]">{item.detail}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 bento-card p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-base">7-Day Hydration Consistency</h3>
              <p className="text-xs text-[var(--text-muted)]">
                Daily cups logged vs {waterGoal}-cup goal
              </p>
            </div>
            <span className="font-mono-num text-xs text-sky-600 dark:text-sky-400 font-bold">
              Today: {waterCups} cups
            </span>
          </div>

          <div className="grid grid-cols-7 gap-3 items-end h-44 pt-4">
            {weeklyWellness.map((entry) => {
              const pct =
                entry.water > 0
                  ? Math.min(100, Math.max(12, Math.round((entry.water / waterGoal) * 100)))
                  : 5;
              const isToday = entry.date === today;
              return (
                <div
                  key={entry.date}
                  className="flex flex-col items-center gap-2 h-full justify-end"
                >
                  <span className="font-mono-num text-[11px] font-bold text-sky-600 dark:text-sky-400">
                    {entry.water}c
                  </span>
                  <div className="w-full flex-1 flex items-end justify-center">
                    <div
                      className={`w-full max-w-[34px] rounded-t-xl transition-all duration-300 ${
                        entry.water > 0
                          ? 'bg-gradient-to-t from-sky-500 to-indigo-400'
                          : 'bg-[var(--ring-track)]'
                      } ${isToday ? 'ring-2 ring-sky-400/50' : ''}`}
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span
                    className={`text-[11px] ${
                      isToday ? 'font-bold text-[var(--text-main)]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {entry.dayLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
