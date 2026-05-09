import { useState } from 'react'
import { motion } from 'framer-motion'

interface ChatInputProps {
  disabled?: boolean
  isLoading?: boolean
  onSubmit: (question: string) => Promise<void> | void
}

export function ChatInput({
  disabled = false,
  isLoading = false,
  onSubmit,
}: ChatInputProps) {
  const [question, setQuestion] = useState('')

  async function submitQuestion() {
    const nextQuestion = question.trim()
    if (!nextQuestion || disabled || isLoading) {
      return
    }

    try {
      await onSubmit(nextQuestion)
      setQuestion('')
    } catch {
      // Errors are surfaced by the parent panel.
    }
  }

  async function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') {
      return
    }

    event.preventDefault()
    await submitQuestion()
  }

  return (
    <div className="surface-card p-3">
      <div className="flex items-center gap-3">
        <input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled || isLoading}
          placeholder={
            disabled ? 'Select a file to ask about it...' : 'Ask about this code'
          }
          className="h-12 flex-1 rounded-2xl border border-white/8 bg-[#11111a] px-4 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-white/20 disabled:cursor-not-allowed disabled:opacity-60"
        />
        <motion.button
          whileHover={{ scale: disabled || isLoading ? 1 : 1.03 }}
          whileTap={{ scale: disabled || isLoading ? 1 : 0.97 }}
          type="button"
          disabled={disabled || isLoading}
          onClick={submitQuestion}
          className="inline-flex h-12 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#7c3aed,#3b82f6)] px-4 text-sm font-semibold text-white shadow-[0_16px_32px_rgba(59,130,246,0.25)] transition disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-white" />
              Asking...
            </span>
          ) : (
            'Send'
          )}
        </motion.button>
      </div>
    </div>
  )
}
