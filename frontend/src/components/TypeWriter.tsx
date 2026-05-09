import { useEffect, useRef, useState } from 'react'

interface TypeWriterProps {
  text: string
  speed?: number
  onComplete?: () => void
  className?: string
}

export function TypeWriter({
  text,
  speed = 30,
  onComplete,
  className,
}: TypeWriterProps) {
  const [visibleLength, setVisibleLength] = useState(0)
  const onCompleteRef = useRef(onComplete)

  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  useEffect(() => {
    setVisibleLength(0)

    if (!text) {
      onCompleteRef.current?.()
      return
    }

    const interval = window.setInterval(() => {
      setVisibleLength((current) => {
        const next = current + 1
        if (next >= text.length) {
          window.clearInterval(interval)
          window.setTimeout(() => onCompleteRef.current?.(), 0)
          return text.length
        }
        return next
      })
    }, speed)

    return () => {
      window.clearInterval(interval)
    }
  }, [speed, text])

  return (
    <p className={className}>
      {text.slice(0, visibleLength)}
      <span className="ml-0.5 inline-block h-4 w-px animate-pulse bg-[#8b6f48] align-middle" />
    </p>
  )
}
