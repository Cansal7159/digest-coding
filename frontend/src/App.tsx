import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

import { LandingPage } from './components/LandingPage'
import { MainLayout } from './components/MainLayout'
import { useDigest } from './hooks/useDigest'
import { useTour } from './hooks/useTour'

function App() {
  const {
    projectData,
    selectedNode,
    selectedNodeId,
    isLoading,
    isAsking,
    error,
    qaByNode,
    digestProject,
    selectNode,
    askQuestion,
  } = useDigest()

  const tour = useTour(projectData?.tour_order ?? [])

  useEffect(() => {
    if (!tour.isTourActive || !tour.currentNodeId) {
      return
    }

    if (selectedNodeId !== tour.currentNodeId) {
      selectNode(tour.currentNodeId)
    }
  }, [selectedNodeId, selectNode, tour.currentNodeId, tour.isTourActive])

  async function handleDigest(projectPath: string) {
    await digestProject(projectPath)
    tour.stopTour()
  }

  async function handleAsk(question: string) {
    if (!selectedNodeId) {
      return
    }

    await askQuestion(question, selectedNodeId)
  }

  function handleNodeSelect(nodeId: string) {
    if (tour.isTourActive && nodeId !== tour.currentNodeId) {
      tour.stopTour()
    }

    selectNode(nodeId)
  }

  if (!projectData) {
    return (
      <AnimatePresence mode="wait">
        <motion.div
          key="landing"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <LandingPage
            isLoading={isLoading}
            error={error}
            onDigest={handleDigest}
          />
        </motion.div>
      </AnimatePresence>
    )
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key="main"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="h-screen"
      >
        <MainLayout
          projectData={projectData}
          selectedNode={selectedNode}
          selectedNodeId={selectedNodeId}
          askEntries={selectedNodeId ? (qaByNode[selectedNodeId] ?? []) : []}
          isAsking={isAsking}
          error={error}
          onNodeSelect={handleNodeSelect}
          onAsk={handleAsk}
          isTourActive={tour.isTourActive}
          currentTourNodeId={tour.currentNodeId}
          currentTourIndex={tour.currentTourIndex}
          isTourPaused={tour.isPaused}
          onStartTour={tour.startTour}
          onPauseTour={tour.pauseTour}
          onResumeTour={tour.resumeTour}
          onNextTourStep={tour.nextStep}
          onStopTour={tour.stopTour}
          onNarrationEnded={tour.handleNarrationEnded}
        />
      </motion.div>
    </AnimatePresence>
  )
}

export default App
