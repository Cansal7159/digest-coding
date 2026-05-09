import { useEffect, useRef, useState } from 'react'

export function useTour(tourOrder: string[]) {
  const [isTourActive, setIsTourActive] = useState(false)
  const [currentTourIndex, setCurrentTourIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const advanceTimeoutRef = useRef<number | null>(null)

  function clearAdvanceTimer() {
    if (advanceTimeoutRef.current !== null) {
      window.clearTimeout(advanceTimeoutRef.current)
      advanceTimeoutRef.current = null
    }
  }

  function stopTour() {
    clearAdvanceTimer()
    setIsTourActive(false)
    setIsPaused(false)
    setCurrentTourIndex(0)
  }

  function startTour() {
    if (!tourOrder.length) {
      return
    }

    clearAdvanceTimer()
    setCurrentTourIndex(0)
    setIsPaused(false)
    setIsTourActive(true)
  }

  function pauseTour() {
    clearAdvanceTimer()
    setIsPaused(true)
  }

  function resumeTour() {
    setIsPaused(false)
  }

  function nextStep() {
    clearAdvanceTimer()

    if (!tourOrder.length) {
      stopTour()
      return
    }

    if (currentTourIndex >= tourOrder.length - 1) {
      stopTour()
      return
    }

    setCurrentTourIndex(currentTourIndex + 1)
  }

  function handleNarrationEnded() {
    if (!isTourActive || isPaused) {
      return
    }

    clearAdvanceTimer()
    advanceTimeoutRef.current = window.setTimeout(() => {
      if (currentTourIndex >= tourOrder.length - 1) {
        stopTour()
        return
      }

      setCurrentTourIndex((current) => current + 1)
    }, 1000)
  }

  useEffect(() => {
    if (!tourOrder.length && isTourActive) {
      stopTour()
    }
  }, [isTourActive, tourOrder])

  useEffect(() => {
    return () => {
      clearAdvanceTimer()
    }
  }, [])

  const currentNodeId = isTourActive
    ? tourOrder[currentTourIndex] ?? null
    : null

  return {
    isTourActive,
    currentTourIndex,
    currentNodeId,
    isPaused,
    startTour,
    pauseTour,
    resumeTour,
    nextStep,
    stopTour,
    handleNarrationEnded,
  }
}

export type UseTourResult = ReturnType<typeof useTour>
