import { AnimatePresence, motion } from 'framer-motion'

import type { AskExchange, DigestNode, DigestResponse } from '../types'
import { CodeGraph } from './CodeGraph'
import { DigestTour } from './DigestTour'
import { ExplainPanel } from './ExplainPanel'

interface MainLayoutProps {
  projectData: DigestResponse
  selectedNode: DigestNode | null
  selectedNodeId: string | null
  askEntries: AskExchange[]
  isAsking: boolean
  error: string | null
  onNodeSelect: (nodeId: string) => void
  onAsk: (question: string) => Promise<void> | void
  isTourActive: boolean
  currentTourNodeId: string | null
  currentTourIndex: number
  isTourPaused: boolean
  onStartTour: () => void
  onPauseTour: () => void
  onResumeTour: () => void
  onNextTourStep: () => void
  onStopTour: () => void
  onNarrationEnded: () => void
}

export function MainLayout({
  projectData,
  selectedNode,
  selectedNodeId,
  askEntries,
  isAsking,
  error,
  onNodeSelect,
  onAsk,
  isTourActive,
  currentTourNodeId,
  currentTourIndex,
  isTourPaused,
  onStartTour,
  onPauseTour,
  onResumeTour,
  onNextTourStep,
  onStopTour,
  onNarrationEnded,
}: MainLayoutProps) {
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-bg-dark text-[#2e241a]">
      <header className="flex h-16 items-center justify-between border-b border-[#d8ccb9] px-5">
        <div className="flex items-center gap-4">
          <div className="text-gradient text-xl font-semibold tracking-[-0.05em]">
            CodeDigest
          </div>
          <div className="hidden h-5 w-px bg-[#dbcdb8] md:block" />
          <div className="min-w-0">
            <div className="truncate text-sm font-medium text-[#3f3123]">
              {projectData.project_name}
            </div>
            <div className="text-xs text-[#877661]">
              {projectData.nodes.length} files digested
            </div>
          </div>
        </div>

        <DigestTour
          isActive={isTourActive}
          isPaused={isTourPaused}
          currentIndex={currentTourIndex}
          totalSteps={projectData.tour_order.length}
          onStart={onStartTour}
          onPause={onPauseTour}
          onResume={onResumeTour}
          onNext={onNextTourStep}
          onStop={onStopTour}
        />
      </header>

      <AnimatePresence>
        {error ? (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mx-5 mt-4 rounded-2xl border border-rose-300/45 bg-rose-100/70 px-4 py-3 text-sm text-rose-900"
          >
            {error}
          </motion.div>
        ) : null}
      </AnimatePresence>

      <main className="grid min-h-0 flex-1 gap-4 px-5 py-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <CodeGraph
          nodes={projectData.nodes}
          edges={projectData.edges}
          selectedNodeId={selectedNodeId}
          currentTourNodeId={currentTourNodeId}
          tourOrder={projectData.tour_order}
          onNodeSelect={onNodeSelect}
        />
        <ExplainPanel
          projectName={projectData.project_name}
          node={selectedNode}
          projectSummary={projectData.summary}
          summaryAudioUrl={projectData.summary_audio_url}
          askEntries={askEntries}
          isAsking={isAsking}
          onAsk={onAsk}
          onPrimaryAudioEnded={onNarrationEnded}
        />
      </main>
    </div>
  )
}
