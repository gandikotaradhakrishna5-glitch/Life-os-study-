import React, { useMemo, useState } from 'react';
import { CalendarClock, Check, ListChecks, Plus, Trash2 } from 'lucide-react';
import {
  DAYS_OF_WEEK,
  getDayLabelFromDate,
  getTodayIsoDate,
  type DayOfWeek,
  type PriorityLevel,
  type ScheduleBlock,
  type StudyTask,
  type UserProfile,
} from '../types';

interface PlannerViewProps {
  profile: UserProfile;
  scheduleBlocks: ScheduleBlock[];
  tasks: StudyTask[];
  onCreateBlock: (input: {
    dayOfWeek: DayOfWeek;
    startTime: string;
    endTime: string;
    subject: string;
    title: string;
    notes: string;
  }) => Promise<void>;
  onToggleBlock: (block: ScheduleBlock) => Promise<void>;
  onDeleteBlock: (blockId: string) => Promise<void>;
  onCreateTask: (input: {
    title: string;
    subject: string;
    priority: PriorityLevel;
    dueDate: string;
  }) => Promise<void>;
  onToggleTask: (task: StudyTask) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
}

export function PlannerView({
  profile,
  scheduleBlocks,
  tasks,
  onCreateBlock,
  onToggleBlock,
  onDeleteBlock,
  onCreateTask,
  onToggleTask,
  onDeleteTask,
}: PlannerViewProps) {
  const subjects = profile.subjects.length > 0 ? profile.subjects : ['Physics', 'Maths', 'Chemistry'];
  const todayLabel = getDayLabelFromDate();
  const todayIso = getTodayIsoDate();

  const [selectedDay, setSelectedDay] = useState<DayOfWeek>(todayLabel);
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('19:30');
  const [blockSubject, setBlockSubject] = useState(subjects[0]);
  const [blockTitle, setBlockTitle] = useState('');
  const [blockNotes, setBlockNotes] = useState('');

  // Task manager filters & form
  const [taskStatusFilter, setTaskStatusFilter] = useState<'all' | 'active' | 'done'>('all');
  const [taskSubjectFilter, setTaskSubjectFilter] = useState<string>('all');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState(subjects[0]);
  const [taskPriority, setTaskPriority] = useState<PriorityLevel>('high');
  const [taskDueDate, setTaskDueDate] = useState(todayIso);

  const dayBlocks = useMemo(
    () =>
      scheduleBlocks
        .filter((b) => b.dayOfWeek === selectedDay)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [scheduleBlocks, selectedDay]
  );

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (taskStatusFilter === 'active' && t.done) return false;
      if (taskStatusFilter === 'done' && !t.done) return false;
      if (taskSubjectFilter !== 'all' && t.subject !== taskSubjectFilter) return false;
      return true;
    });
  }, [tasks, taskStatusFilter, taskSubjectFilter]);

  const handleAddBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockTitle.trim()) return;
    await onCreateBlock({
      dayOfWeek: selectedDay,
      startTime,
      endTime,
      subject: blockSubject,
      title: blockTitle.trim(),
      notes: blockNotes.trim(),
    });
    setBlockTitle('');
    setBlockNotes('');
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    await onCreateTask({
      title: taskTitle.trim(),
      subject: taskSubject,
      priority: taskPriority,
      dueDate: taskDueDate,
    });
    setTaskTitle('');
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* LEFT 6 COLS: WEEKLY TIME-BLOCK TIMETABLE */}
      <div className="lg:col-span-6 bento-card p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <CalendarClock className="w-5 h-5 text-[var(--accent-primary)]" />
            <div>
              <h2 className="font-extrabold text-base tracking-tight">Weekly Timetable</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Blocks for {todayLabel} automatically sync to your Dashboard
              </p>
            </div>
          </div>
        </div>

        {/* Day Selector Tabs */}
        <div className="grid grid-cols-7 gap-1.5">
          {DAYS_OF_WEEK.map((day) => {
            const count = scheduleBlocks.filter((b) => b.dayOfWeek === day).length;
            const active = day === selectedDay;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`py-2 px-1 rounded-xl text-xs font-bold transition flex flex-col items-center gap-0.5 cursor-pointer ${
                  active
                    ? 'glow-pill text-white'
                    : 'subtle-surface text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <span>{day}</span>
                <span className="font-mono-num text-[10px] opacity-80">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Add Schedule Block Form */}
        <form onSubmit={handleAddBlock} className="subtle-surface rounded-2xl p-4 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                Start
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="life-input font-mono-num w-full px-2.5 py-2 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                End
              </label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="life-input font-mono-num w-full px-2.5 py-2 rounded-xl text-xs"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[11px] font-semibold text-[var(--text-muted)] mb-1">
                Subject
              </label>
              <select
                value={blockSubject}
                onChange={(e) => setBlockSubject(e.target.value)}
                className="life-input w-full px-2.5 py-2 rounded-xl text-xs cursor-pointer"
              >
                {subjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <input
            type="text"
            required
            maxLength={120}
            value={blockTitle}
            onChange={(e) => setBlockTitle(e.target.value)}
            placeholder={`Add ${selectedDay} study block (e.g., Electrostatics Problem Set)...`}
            className="life-input w-full px-3.5 py-2 rounded-xl text-xs"
          />

          <div className="flex gap-2">
            <input
              type="text"
              maxLength={240}
              value={blockNotes}
              onChange={(e) => setBlockNotes(e.target.value)}
              placeholder="Optional chapter / goal notes..."
              className="life-input flex-1 px-3.5 py-2 rounded-xl text-xs"
            />
            <button
              type="submit"
              className="glow-pill text-white px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Block
            </button>
          </div>
        </form>

        {/* Block List */}
        <div className="space-y-2.5">
          {dayBlocks.length === 0 ? (
            <div className="subtle-surface rounded-2xl p-6 text-center text-xs text-[var(--text-muted)]">
              No study blocks scheduled for {selectedDay} yet.
            </div>
          ) : (
            dayBlocks.map((block) => (
              <div
                key={block.id}
                className="subtle-surface rounded-2xl p-3.5 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => void onToggleBlock(block)}
                    aria-label={`Toggle ${block.title}`}
                    className={`w-5 h-5 mt-0.5 rounded-lg flex items-center justify-center shrink-0 cursor-pointer transition ${
                      block.completed
                        ? 'bg-emerald-500 text-white'
                        : 'border border-[var(--text-muted)]/50'
                    }`}
                  >
                    {block.completed && <Check className="w-3.5 h-3.5" />}
                  </button>
                  <div className="min-w-0">
                    <div className="font-mono-num text-xs text-[var(--accent-text)] font-bold">
                      {block.startTime} – {block.endTime} · {block.subject}
                    </div>
                    <p
                      className={`font-bold text-sm mt-0.5 ${
                        block.completed ? 'line-through opacity-55' : ''
                      }`}
                    >
                      {block.title}
                    </p>
                    {block.notes && (
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">{block.notes}</p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void onDeleteBlock(block.id)}
                  aria-label={`Delete ${block.title}`}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* RIGHT 6 COLS: FULL PRIORITY TASK & ASSIGNMENT MANAGER */}
      <div className="lg:col-span-6 bento-card p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ListChecks className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            <div>
              <h2 className="font-extrabold text-base tracking-tight">Assignments &amp; Tasks</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Organize priorities and due dates (+25 XP per task)
              </p>
            </div>
          </div>
        </div>

        {/* Expanded Add Task Form */}
        <form onSubmit={handleAddTask} className="subtle-surface rounded-2xl p-4 space-y-3">
          <input
            type="text"
            required
            maxLength={160}
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            placeholder="Assignment or problem set title..."
            className="life-input w-full px-3.5 py-2.5 rounded-xl text-sm"
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <select
              aria-label="Subject"
              value={taskSubject}
              onChange={(e) => setTaskSubject(e.target.value)}
              className="life-input px-2.5 py-2 rounded-xl text-xs cursor-pointer"
            >
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>

            <select
              aria-label="Priority"
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as PriorityLevel)}
              className="life-input px-2.5 py-2 rounded-xl text-xs cursor-pointer"
            >
              <option value="high">High priority</option>
              <option value="medium">Medium priority</option>
              <option value="low">Low priority</option>
            </select>

            <input
              type="date"
              aria-label="Due date"
              value={taskDueDate}
              onChange={(e) => setTaskDueDate(e.target.value)}
              className="life-input font-mono-num px-2.5 py-2 rounded-xl text-xs"
            />

            <button
              type="submit"
              className="glow-pill text-white px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Task
            </button>
          </div>
        </form>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex p-1 rounded-xl subtle-surface text-xs">
            {(['all', 'active', 'done'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setTaskStatusFilter(status)}
                className={`px-3 py-1 rounded-lg font-semibold capitalize transition cursor-pointer ${
                  taskStatusFilter === status
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter tasks by subject"
            value={taskSubjectFilter}
            onChange={(e) => setTaskSubjectFilter(e.target.value)}
            className="life-input px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
          >
            <option value="all">All subjects</option>
            {subjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        </div>

        {/* Filtered Task List */}
        <div className="space-y-2 max-h-[430px] overflow-y-auto pr-1">
          {filteredTasks.length === 0 ? (
            <div className="subtle-surface rounded-2xl p-6 text-center text-xs text-[var(--text-muted)]">
              No tasks match the current filter.
            </div>
          ) : (
            filteredTasks.map((task) => {
              const prioColor =
                task.priority === 'high'
                  ? 'text-rose-600 dark:text-rose-400'
                  : task.priority === 'medium'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400';

              return (
                <div
                  key={task.id}
                  className="subtle-surface rounded-2xl p-3.5 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => void onToggleTask(task)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span
                      className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 transition ${
                        task.done
                          ? 'glow-pill text-white'
                          : 'border border-[var(--text-muted)]/50'
                      }`}
                    >
                      {task.done && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold truncate ${
                          task.done ? 'line-through opacity-55' : ''
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                        <span>{task.subject}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-semibold capitalize ${prioColor}`}>
                          {task.priority}
                        </span>
                        {task.dueDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">Due {task.dueDate}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => void onDeleteTask(task.id)}
                    aria-label={`Delete ${task.title}`}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
