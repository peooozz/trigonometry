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
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          className="pointer-events-none fixed bottom-18 left-4 z-40 max-w-sm"
        >
          <div className="studio-panel pointer-events-auto flex items-start gap-3 rounded-2xl border-[#D99B26]/45 p-3 text-xs text-[#F4F1EA]">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#EC4899] to-[#D99B26] text-white shadow">
              {status === 'speaking' ? (
                <Sparkles className="h-4 w-4 animate-pulse" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="mb-0.5 flex items-center justify-between gap-2">
                <span className="font-bold text-[#FCD34D]">
                  {detail || 'Natasha · Voice Guide'}
                </span>
                <button
                  type="button"
                  onClick={stopVoice}
                  title="Stop voice"
                  className="rounded-md bg-white/10 p-1 text-stone-300 hover:bg-[#E05A47] hover:text-white"
                >
                  <Square className="h-2.5 w-2.5 fill-current" />
                </button>
              </div>
              <p className="leading-snug text-stone-200">{caption}</p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
