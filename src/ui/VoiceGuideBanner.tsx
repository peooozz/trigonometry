import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Square, Volume2 } from 'lucide-react';
import { stopVoice, useVoiceStore } from '../audio/elevenLabsVoice';

export function VoiceGuideBanner() {
  const status = useVoiceStore((s) => s.status);
  const detail = useVoiceStore((s) => s.detail);
  const caption = useVoiceStore((s) => s.caption);

  const visible =
    Boolean(caption) &&
    (status === 'loading' || status === 'speaking' || status === 'fallback');

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.94 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28, mass: 0.8 }}
          className="pointer-events-none fixed bottom-18 left-4 z-40 max-w-sm"
        >
          <div className="playful-card pointer-events-auto flex items-start gap-3 rounded-2xl border-pink-400/45 p-3.5 text-xs text-[#F4F1EA]">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#EC4899] via-[#F59E0B] to-[#8B5CF6] text-white shadow-md">
              {status === 'speaking' ? (
                <Sparkles className="h-4 w-4 animate-bounce" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="mb-0.5 flex items-center justify-between gap-2">
                <span className="font-extrabold text-[#FDE047]">
                  {detail || 'Natasha · Voice Guide'}
                </span>
                <button
                  type="button"
                  onClick={stopVoice}
                  title="Stop voice"
                  className="rounded-lg bg-white/15 p-1 text-stone-200 transition hover:bg-[#F43F5E] hover:text-white"
                >
                  <Square className="h-2.5 w-2.5 fill-current" />
                </button>
              </div>
              <p className="leading-snug text-stone-100">{caption}</p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
