import { AnimatePresence, motion } from 'framer-motion'

interface DigestTourProps {
  isActive: boolean
  isPaused: boolean
  currentIndex: number
  totalSteps: number
  onStart: () => void
  onPause: () => void
  onResume: () => void
  onNext: () => void
  onStop: () => void
}

export function DigestTour({
  isActive,
  isPaused,
  currentIndex,
  totalSteps,
  onStart,
  onPause,
  onResume,
  onNext,
  onStop,
}: DigestTourProps) {
  const progress = totalSteps ? ((currentIndex + 1) / totalSteps) * 100 : 0

  return (
    <>
      <motion.button
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
        type="button"
        onClick={isActive ? onStop : onStart}
        className="inline-flex h-10 items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 text-sm font-medium text-white/85 transition hover:border-white/20 hover:bg-white/[0.06]"
      >
        <span className="h-2 w-2 rounded-full bg-[linear-gradient(135deg,#7c3aed,#3b82f6)]" />
        {isActive ? 'End Tour' : 'Digest Tour ▶'}
      </motion.button>

      <AnimatePresence>
        {isActive ? (
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            className="border-t border-white/8 bg-black/20 px-6 py-4 backdrop-blur-xl"
          >
            <div className="flex items-center gap-5">
              <div className="w-32 shrink-0 text-sm text-white/65">
                Step {Math.min(currentIndex + 1, totalSteps)}/{totalSteps}
              </div>
              <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-white/8">
                <motion.div
                  className="absolute inset-y-0 left-0 rounded-full bg-[linear-gradient(90deg,#7c3aed,#3b82f6)]"
                  animate={{ width: `${progress}%` }}
                  transition={{ type: 'spring', stiffness: 120, damping: 24 }}
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={isPaused ? onResume : onPause}
                  className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/75 transition hover:border-white/20 hover:bg-white/[0.06]"
                >
                  {isPaused ? '▶ Continue' : '⏸ Pause'}
                </button>
                <button
                  type="button"
                  onClick={onNext}
                  className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white/75 transition hover:border-white/20 hover:bg-white/[0.06]"
                >
                  ⏭ Skip
                </button>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  )
}
