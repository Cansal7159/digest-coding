import { motion } from 'framer-motion'

import type { AskExchange, DigestNode, DigestNodeType } from '../types'
import { AudioPlayer } from './AudioPlayer'
import { ChatInput } from './ChatInput'
import { CodeBlock } from './CodeBlock'
import { TypeWriter } from './TypeWriter'

interface ExplainPanelProps {
  projectName: string
  node: DigestNode | null
  projectSummary: string
  summaryAudioUrl: string
  askEntries: AskExchange[]
  isAsking: boolean
  onAsk: (question: string) => Promise<void> | void
  onPrimaryAudioEnded?: () => void
}

const tagThemes: Record<DigestNodeType, string> = {
  entry: 'border-purple-400/25 bg-purple-400/10 text-purple-200',
  module: 'border-blue-400/25 bg-blue-400/10 text-blue-200',
  util: 'border-slate-400/20 bg-slate-300/10 text-slate-200',
  config: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200',
  test: 'border-amber-400/25 bg-amber-400/10 text-amber-200',
}

export function ExplainPanel({
  projectName,
  node,
  projectSummary,
  summaryAudioUrl,
  askEntries,
  isAsking,
  onAsk,
  onPrimaryAudioEnded,
}: ExplainPanelProps) {
  const title = node?.label ?? projectName
  const description = node?.explanation || projectSummary
  const audioUrl = node?.audio_url || summaryAudioUrl

  return (
    <motion.aside
      initial={{ opacity: 0, x: 18 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.4 }}
      className="surface-card flex h-full min-h-0 flex-col overflow-hidden"
    >
      <div className="border-b border-white/8 px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-xl font-semibold tracking-[-0.04em] text-white">
              {title}
            </h2>
            <p className="mt-1 truncate text-sm text-white/35">
              {node?.path ?? `${projectName} overview`}
            </p>
          </div>
          {node ? (
            <span
              className={`rounded-full border px-3 py-1 text-xs font-medium capitalize ${tagThemes[node.type]}`}
            >
              {node.type}
            </span>
          ) : (
            <span className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1 text-xs font-medium text-white/55">
              summary
            </span>
          )}
        </div>
      </div>

      <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto px-5 py-5">
        <div className="space-y-5">
          <section className="surface-card p-4">
            <div className="mb-3 text-xs uppercase tracking-[0.3em] text-white/35">
              AI explanation
            </div>
            <TypeWriter
              text={description}
              className="text-[15px] leading-7 text-white/78"
            />
          </section>

          <AudioPlayer
            src={audioUrl}
            onEnded={onPrimaryAudioEnded}
            label={node ? 'File narration' : 'Project summary'}
          />

          {askEntries.length ? (
            <section className="space-y-3">
              {askEntries.map((entry) => (
                <div key={entry.id} className="surface-card p-4">
                  <div className="mb-2 text-xs uppercase tracking-[0.24em] text-white/35">
                    Q&A
                  </div>
                  <p className="text-sm font-medium text-white/90">
                    {entry.question}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-white/68">
                    {entry.answer}
                  </p>
                  {entry.audioUrl ? (
                    <div className="mt-4">
                      <AudioPlayer
                        src={entry.audioUrl}
                        autoPlay={false}
                        label="Answer audio"
                      />
                    </div>
                  ) : null}
                </div>
              ))}
            </section>
          ) : null}

          {node ? (
            <CodeBlock code={node.code_content} language={node.language} />
          ) : (
            <div className="surface-card p-4">
              <div className="mb-3 text-xs uppercase tracking-[0.3em] text-white/35">
                Tour cue
              </div>
              <p className="text-sm leading-7 text-white/62">
                Pick a node from the graph or start Digest Tour to step through
                the project automatically.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-white/8 p-4">
        <ChatInput
          disabled={!node}
          isLoading={isAsking}
          onSubmit={onAsk}
        />
      </div>
    </motion.aside>
  )
}
