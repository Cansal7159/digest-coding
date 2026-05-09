import { useState } from 'react'
import { motion } from 'framer-motion'

interface LandingPageProps {
  isLoading: boolean
  error: string | null
  onDigest: (projectPath: string) => Promise<void> | void
}

export function LandingPage({
  isLoading,
  error,
  onDigest,
}: LandingPageProps) {
  const [projectPath, setProjectPath] = useState(
    '/home/justin/workspace/digest_coding',
  )

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      await onDigest(projectPath)
    } catch {
      // Errors are rendered through the parent state.
    }
  }

  return (
    <div className="relative flex h-screen items-center justify-center overflow-hidden bg-bg-dark px-6 text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(124,58,237,0.22),_transparent_42%),radial-gradient(circle_at_bottom_right,_rgba(59,130,246,0.16),_transparent_34%)]" />
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="relative w-full max-w-3xl rounded-[32px] border border-white/10 bg-white/[0.03] p-10 shadow-[0_40px_120px_rgba(0,0,0,0.45)] backdrop-blur-2xl"
      >
        <div className="mb-10 flex flex-col items-center text-center">
          <span className="mb-4 rounded-full border border-white/10 bg-white/[0.04] px-4 py-1 text-[11px] uppercase tracking-[0.32em] text-white/45">
            AI code understanding studio
          </span>
          <h1 className="text-gradient pb-2 text-6xl font-semibold tracking-[-0.06em]">
            CodeDigest
          </h1>
          <p className="mt-4 text-base text-white/45">
            You vibed it. Now digest it.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="mb-2 block text-sm text-white/50">Project path</span>
            <input
              value={projectPath}
              onChange={(event) => setProjectPath(event.target.value)}
              disabled={isLoading}
              placeholder="Enter project path, e.g. /home/user/my-project"
              className="h-14 w-full rounded-2xl border border-white/8 bg-bg-card px-5 text-white outline-none transition placeholder:text-white/30 focus:border-white/20 disabled:cursor-not-allowed disabled:opacity-60"
            />
          </label>

          <motion.button
            whileHover={{ scale: isLoading ? 1 : 1.02 }}
            whileTap={{ scale: isLoading ? 1 : 0.98 }}
            type="submit"
            disabled={isLoading}
            className="inline-flex h-14 w-full items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#7c3aed,#3b82f6)] text-base font-semibold text-white shadow-[0_24px_48px_rgba(59,130,246,0.24)] transition disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isLoading ? (
              <span className="flex items-center gap-3">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                Analyzing project...
              </span>
            ) : (
              'Digest'
            )}
          </motion.button>
        </form>

        {error ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-100"
          >
            {error}
          </motion.div>
        ) : null}
      </motion.div>
    </div>
  )
}
