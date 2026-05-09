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
  entry: 'border-amber-300/55 bg-amber-100/70 text-amber-900',
  module: 'border-orange-300/55 bg-orange-100/75 text-orange-900',
  util: 'border-stone-300/65 bg-stone-100/80 text-stone-700',
  config: 'border-lime-300/55 bg-lime-100/75 text-lime-900',
  test: 'border-yellow-300/55 bg-yellow-100/75 text-yellow-900',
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
      <div className="border-b border-[#ded1bf] px-5 py-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-xl font-semibold tracking-[-0.04em] text-[#34281c]">
              {title}
            </h2>
            <p className="mt-1 truncate text-sm text-[#8b7a64]">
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
            <span className="rounded-full border border-[#ddcfba] bg-[#f7efe2] px-3 py-1 text-xs font-medium text-[#856f56]">
              summary
            </span>
          )}
        </div>
      </div>

      <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto px-5 py-5">
        <div className="space-y-5">
          <section className="surface-card p-4">
            <div className="mb-3 text-xs uppercase tracking-[0.3em] text-[#907d67]">
              AI explanation
            </div>
            <TypeWriter
              text={description}
              className="text-[15px] leading-7 text-[#46372a]"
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
                  <div className="mb-2 text-xs uppercase tracking-[0.24em] text-[#907d67]">
                    Q&A
                  </div>
                  <p className="text-sm font-medium text-[#34281c]">
                    {entry.question}
                  </p>
                  <p className="mt-2 text-sm leading-7 text-[#5a4a3b]">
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
              <div className="mb-3 text-xs uppercase tracking-[0.3em] text-[#907d67]">
                Tour cue
              </div>
              <p className="text-sm leading-7 text-[#625241]">
                Pick a node from the graph or start Digest Tour to step through
                the project automatically.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-[#ded1bf] p-4">
        <ChatInput
          disabled={!node}
          isLoading={isAsking}
          onSubmit={onAsk}
        />
      </div>
    </motion.aside>
  )
}
