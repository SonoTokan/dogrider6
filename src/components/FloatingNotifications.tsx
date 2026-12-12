import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Crown, Flag, Trophy, Volume2 } from 'lucide-react';
import { formatBonesCompact } from '../game/data';
import { funnyVoice, type VoiceSubtitleEvent } from '../game/voice';
import type { TopNotificationItem } from '../game/types';

interface FloatingNotificationsProps {
  items: TopNotificationItem[];
  onDismiss: (uid: string) => void;
}

const ACCENT_STYLES: Record<
  TopNotificationItem['accent'],
  {
    border: string;
    iconBg: string;
    iconText: string;
    kicker: string;
    bar: string;
    topGlow: string;
  }
> = {
  amber: {
    border: 'border-amber-400/45',
    iconBg: 'bg-amber-500/18 border-amber-400/40',
    iconText: 'text-amber-300',
    kicker: 'text-amber-300',
    bar: 'bg-gradient-to-r from-amber-400 to-yellow-300',
    topGlow: 'via-amber-400/80',
  },
  red: {
    border: 'border-red-500/55',
    iconBg: 'bg-red-500/18 border-red-400/45',
    iconText: 'text-red-300',
    kicker: 'text-red-300',
    bar: 'bg-gradient-to-r from-red-500 to-amber-400',
    topGlow: 'via-red-400/90',
  },
  sky: {
    border: 'border-sky-400/45',
    iconBg: 'bg-sky-500/18 border-sky-400/40',
    iconText: 'text-sky-300',
    kicker: 'text-sky-300',
    bar: 'bg-gradient-to-r from-sky-400 to-cyan-300',
    topGlow: 'via-sky-400/80',
  },
  emerald: {
    border: 'border-emerald-400/45',
    iconBg: 'bg-emerald-500/18 border-emerald-400/40',
    iconText: 'text-emerald-300',
    kicker: 'text-emerald-300',
    bar: 'bg-gradient-to-r from-emerald-400 to-teal-300',
    topGlow: 'via-emerald-400/80',
  },
};

export function FloatingNotifications({ items, onDismiss }: FloatingNotificationsProps) {
  const [activeVoice, setActiveVoice] = useState<VoiceSubtitleEvent | null>(null);

  useEffect(() => {
    let timer: number | null = null;
    const unsub = funnyVoice.subscribeSubtitle((evt) => {
      setActiveVoice(evt);
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setActiveVoice((cur) => (cur?.id === evt.id ? null : cur));
      }, evt.durationMs);
    });
    return () => {
      unsub();
      if (timer !== null) window.clearTimeout(timer);
    };
  }, []);

  return (
    <>
      {/* TOP-CENTER FLOATING ACHIEVEMENT & MILESTONE NOTIFICATION STACK */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed top-4 left-1/2 -translate-x-1/2 z-[75] w-[calc(100%-24px)] max-w-[460px] flex flex-col items-center gap-2.5"
      >
        <AnimatePresence initial={false}>
          {items.slice(0, 3).map((item) => {
            const st = ACCENT_STYLES[item.accent];
            const Icon =
              item.kind === 'takeover' ? Crown : item.kind === 'achievement' ? Trophy : Flag;
            return (
              <motion.div
                key={item.uid}
                layout
                initial={{ opacity: 0, y: -28, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -18, scale: 0.96 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                onClick={() => onDismiss(item.uid)}
                className={`pointer-events-auto relative w-full overflow-hidden rounded-2xl bg-slate-950/94 backdrop-blur-md border ${st.border} shadow-2xl shadow-slate-950/85 cursor-pointer`}
              >
                {/* Top specular hairline */}
                <div
                  className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent ${st.topGlow} to-transparent`}
                />

                <div className="px-4 py-3.5 flex items-center gap-3.5">
                  <div
                    className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${st.iconBg}`}
                  >
                    <Icon className={`w-5 h-5 ${st.iconText}`} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[11px] font-medium">
                      <span className={`font-semibold ${st.kicker}`}>{item.categoryLabel}</span>
                      {item.rewardBones && item.rewardBones > 0 ? (
                        <>
                          <span className="text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono-num text-amber-300 font-semibold">
                            +{formatBonesCompact(item.rewardBones)} 骨头
                          </span>
                        </>
                      ) : null}
                    </div>
                    <div className="text-sm font-bold text-white leading-snug mt-0.5 truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-slate-300/90 leading-snug mt-0.5 line-clamp-2">
                      {item.subtitle}
                    </div>
                  </div>
                </div>

                {/* Compositor-only countdown progress bar */}
                <motion.div
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: item.durationMs / 1000, ease: 'linear' }}
                  style={{ transformOrigin: 'left center' }}
                  className={`h-[3px] w-full ${st.bar}`}
                />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* UNOBTRUSIVE COMIC VOICE SUBTITLE BANNER */}
      <div className="pointer-events-none fixed bottom-5 left-1/2 -translate-x-1/2 z-[72] w-[calc(100%-32px)] max-w-[540px] flex justify-center">
        <AnimatePresence>
          {activeVoice && (
            <motion.div
              key={activeVoice.id}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className={`rounded-xl px-4 py-2.5 backdrop-blur-md border shadow-xl flex items-center gap-3 ${
                activeVoice.tone === 'axis_villain' || activeVoice.tone === 'scream_mega'
                  ? 'bg-red-950/92 border-red-500/75 text-red-50'
                  : activeVoice.tone === 'scream_normal'
                  ? 'bg-orange-950/92 border-orange-400/70 text-orange-50'
                  : activeVoice.tone === 'achievement' || activeVoice.tone === 'victory'
                  ? 'bg-slate-950/92 border-amber-400/65 text-amber-50'
                  : 'bg-slate-950/90 border-slate-700/90 text-slate-100'
              }`}
            >
              <Volume2
                className={`w-4 h-4 shrink-0 ${
                  activeVoice.tone === 'axis_villain' || activeVoice.tone === 'scream_mega'
                    ? 'text-red-400'
                    : activeVoice.tone === 'scream_normal'
                    ? 'text-orange-400'
                    : 'text-amber-400'
                }`}
              />
              <div className="text-xs md:text-sm leading-snug">
                <span
                  className={`font-bold mr-1.5 ${
                    activeVoice.tone === 'axis_villain' || activeVoice.tone === 'scream_mega'
                      ? 'text-red-300'
                      : activeVoice.tone === 'scream_normal'
                      ? 'text-orange-300'
                      : 'text-amber-300'
                  }`}
                >
                  {activeVoice.speaker}：
                </span>
                <span>“{activeVoice.line}”</span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
