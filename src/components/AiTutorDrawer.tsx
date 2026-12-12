import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Crown, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import {
  buildClientTutorSystemInstruction,
  buildOfflineTutorReply,
  callAiProxy,
  getAiProxyUrl,
} from '../services/aiProxy';
import {
  getTodayIsoDate,
  type ActiveNoteContext,
  type PaidPlanTier,
  type TutorMessage,
  type UserProfile,
} from '../types';

interface AiTutorDrawerProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile;
  onRequestUpgrade?: (tier: PaidPlanTier, featureLabel: string) => void;
  activeNoteContext: ActiveNoteContext | null;
  onClearNoteContext: () => void;
  queuedPrompt: string | null;
  onConsumeQueuedPrompt: () => void;
}

const FREE_DAILY_AI_LIMIT = 5;

const WELCOME_MSG: TutorMessage = {
  id: 'welcome',
  role: 'assistant',
  text: 'Ask me to summarize a chapter, derive a formula, clear a tricky numerical doubt, or quiz you on your upcoming exam topics.',
};

export function AiTutorDrawer({
  open,
  onClose,
  profile,
  onRequestUpgrade,
  activeNoteContext,
  onClearNoteContext,
  queuedPrompt,
  onConsumeQueuedPrompt,
}: AiTutorDrawerProps) {
  const [messages, setMessages] = useState<TutorMessage[]>([WELCOME_MSG]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const hasUnlimitedAi =
    profile.role === 'admin' || profile.plan === 'plus' || profile.plan === 'pro';
  const todayKey = useMemo(
    () => `lifeos_ai_quota_${profile.ownerId}_${getTodayIsoDate()}`,
    [profile.ownerId]
  );
  const [usedToday, setUsedToday] = useState<number>(() => {
    try {
      return Number(window.localStorage.getItem(todayKey) || '0') || 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    try {
      setUsedToday(Number(window.localStorage.getItem(todayKey) || '0') || 0);
    } catch {
      setUsedToday(0);
    }
  }, [todayKey]);

  const remainingFree = Math.max(0, FREE_DAILY_AI_LIMIT - usedToday);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages, streaming]);

  useEffect(() => {
    if (open && queuedPrompt && !streaming) {
      const promptToSend = queuedPrompt;
      onConsumeQueuedPrompt();
      void sendMessage(promptToSend);
    }
  }, [open, queuedPrompt]);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || streaming) return;

    if (!hasUnlimitedAi && remainingFree <= 0) {
      if (onRequestUpgrade) {
        onClose();
        onRequestUpgrade('plus', 'Unlimited AI Study Co-Pilot');
      }
      return;
    }

    if (!hasUnlimitedAi) {
      const nextCount = usedToday + 1;
      setUsedToday(nextCount);
      try {
        window.localStorage.setItem(todayKey, String(nextCount));
      } catch {
        // ignore storage quota errors
      }
    }

    const userMsg: TutorMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const assistantId = `a-${Date.now() + 1}`;
    const placeholderAssistant: TutorMessage = {
      id: assistantId,
      role: 'assistant',
      text: '',
    };

    const priorHistory = messages.filter((m) => m.id !== 'welcome' && !m.error);
    const historyForApi = [...priorHistory, userMsg].map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [...prev, userMsg, placeholderAssistant]);
    setInput('');
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const applyOfflineFallback = () => {
      const fallbackText = buildOfflineTutorReply(trimmed, activeNoteContext);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                text: fallbackText,
                activeModel: 'Offline Study Vault',
                error: false,
              }
            : m
        )
      );
    };

    try {
      const proxyUrl = getAiProxyUrl();
      if (proxyUrl) {
        const recentTurns = priorHistory
          .slice(-6)
          .map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.text}`)
          .join('\n\n');
        const prompt = recentTurns
          ? `Recent conversation:\n${recentTurns}\n\nStudent Question: ${trimmed}`
          : trimmed;

        const result = await callAiProxy({
          prompt,
          systemInstruction: buildClientTutorSystemInstruction(profile, activeNoteContext),
          signal: controller.signal,
        });

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  text: result.text,
                  activeModel: result.model || 'AI Proxy',
                  error: false,
                }
              : m
          )
        );
        return;
      }

      const response = await fetch('/api/tutor/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyForApi,
          context: {
            displayName: profile.displayName,
            examTarget: profile.examTarget,
            subjects: profile.subjects,
            activeNote: activeNoteContext,
          },
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        applyOfflineFallback();
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        applyOfflineFallback();
        return;
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let receivedAnyText = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const evt of events) {
          const line = evt.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          try {
            const payload = JSON.parse(jsonStr) as {
              meta?: { activeModel?: string };
              delta?: string;
              done?: boolean;
              error?: string;
            };
            if (payload.meta?.activeModel) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, activeModel: payload.meta!.activeModel } : m
                )
              );
            }
            if (payload.error) {
              if (!receivedAnyText) {
                applyOfflineFallback();
              }
              return;
            }
            if (payload.delta) {
              receivedAnyText = true;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, text: m.text + payload.delta } : m
                )
              );
            }
          } catch {
            // ignore malformed partial chunk
          }
        }
      }

      if (!receivedAnyText) {
        applyOfflineFallback();
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        applyOfflineFallback();
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleResetChat = () => {
    abortRef.current?.abort();
    setStreaming(false);
    setMessages([WELCOME_MSG]);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/55 backdrop-blur-sm"
        aria-hidden="true"
      />
      <aside
        aria-label="LIFE OS AI Study Co-Pilot"
        className="relative z-10 w-full max-w-md h-full bento-surface-solid sm:rounded-l-3xl p-6 flex flex-col justify-between"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[var(--border-glass)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl glow-pill flex items-center justify-center text-white">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm tracking-tight">LIFE OS AI Study Co-Pilot</h3>
              <p className="text-xs text-[var(--text-muted)]">
                {profile.examTarget} · {hasUnlimitedAi ? 'Unlimited' : `${remainingFree}/${FREE_DAILY_AI_LIMIT} free left today`}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleResetChat}
              className="p-2 rounded-xl hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
              title="Reset conversation"
              aria-label="Reset conversation"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition cursor-pointer"
              aria-label="Close AI tutor"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Optional Note Context Banner */}
        {activeNoteContext && (
          <div className="mt-3 px-3.5 py-2.5 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-primary)]/35 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <span className="font-semibold text-[var(--accent-text)]">Note attached: </span>
              <span className="truncate font-medium">{activeNoteContext.title}</span>
            </div>
            <button
              type="button"
              onClick={onClearNoteContext}
              className="text-[var(--text-muted)] hover:text-[var(--text-main)] shrink-0 cursor-pointer"
              aria-label="Detach note context"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Chat Feed */}
        <div
          ref={feedRef}
          className="flex-1 overflow-y-auto space-y-3 my-4 pr-1 text-sm"
        >
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`p-3.5 rounded-2xl text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'bg-[var(--accent-soft)] border border-[var(--accent-primary)]/35 ml-8 font-medium'
                  : msg.error
                    ? 'bg-rose-500/12 border border-rose-500/35 text-rose-600 dark:text-rose-400 mr-4'
                    : 'subtle-surface mr-4'
              }`}
            >
              <div>{msg.text || (streaming && msg.role === 'assistant' ? 'Thinking...' : '')}</div>
              {msg.role === 'assistant' && msg.activeModel && !msg.error && (
                <div className="mt-2 pt-1.5 border-t border-[var(--border-glass)] text-[11px] text-[var(--text-muted)]">
                  {msg.activeModel}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Quick Prompts + Input */}
        <div className="space-y-2.5 pt-3 border-t border-[var(--border-glass)]">
          {!hasUnlimitedAi && onRequestUpgrade && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bento-pastel-lavender text-[11px]">
              <span className="font-semibold text-[var(--text-main)]">
                Free tier: {remainingFree}/{FREE_DAILY_AI_LIMIT} prompts left today
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestUpgrade('plus', 'Unlimited AI Study Co-Pilot');
                }}
                className="font-extrabold text-[#6344F5] dark:text-violet-300 inline-flex items-center gap-1 cursor-pointer hover:underline shrink-0"
              >
                <Crown className="w-3 h-3" />
                Go Unlimited (₹49)
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={streaming}
              onClick={() => void sendMessage('Explain Parallel Axis Theorem in 3 lines with the key exam trap.')}
              className="text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)] hover:opacity-90 transition cursor-pointer disabled:opacity-50"
            >
              Parallel Axis Theorem
            </button>
            <button
              type="button"
              disabled={streaming}
              onClick={() => void sendMessage('Give me 1 high-yield JEE Integration trick with a quick example.')}
              className="text-[11px] font-semibold px-2.5 py-1.5 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400 hover:opacity-90 transition cursor-pointer disabled:opacity-50"
            >
              Integration Trick
            </button>
            <button
              type="button"
              disabled={streaming}
              onClick={() => void sendMessage(`Quiz me with 2 quick ${profile.subjects[0] || 'Physics'} questions.`)}
              className="text-[11px] font-semibold px-2.5 py-1.5 rounded-lg subtle-surface hover:opacity-90 transition inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3 h-3 text-[var(--accent-primary)]" />
              Quick Quiz
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="text"
              maxLength={4000}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                !hasUnlimitedAi && remainingFree <= 0
                  ? 'Daily free limit reached — click Send to upgrade...'
                  : 'Ask any concept, formula, or doubt...'
              }
              className="life-input flex-1 px-3.5 py-2.5 rounded-xl text-sm"
            />
            <button
              type="submit"
              disabled={streaming || (!input.trim() && (hasUnlimitedAi || remainingFree > 0))}
              className="glow-pill text-white px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              {!hasUnlimitedAi && remainingFree <= 0 ? 'Unlock' : 'Send'}
            </button>
          </form>
        </div>
      </aside>
    </div>
  );
}
