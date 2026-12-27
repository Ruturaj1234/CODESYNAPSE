import { useState, useRef, useCallback, useEffect } from 'react'

/**
 * useScriptPlayer — generic playback for scripted visualization steps.
 * Producers push step objects; the hook drives play/pause/step/speed.
 */
export function useScriptPlayer(speedMs = 650) {
  const [steps, setSteps]   = useState([])
  const [idx, setIdx]       = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed]   = useState(speedMs)
  const timer = useRef(null)

  const load = useCallback((script) => {
    setSteps(script); setIdx(0); setPlaying(script.length > 0)
  }, [])

  useEffect(() => {
    if (!playing) return
    if (idx >= steps.length - 1) { setPlaying(false); return }
    timer.current = setTimeout(() => setIdx(i => i + 1), speed)
    return () => clearTimeout(timer.current)
  }, [playing, idx, speed, steps.length])

  const stepFwd  = useCallback(() => { setPlaying(false); setIdx(i => Math.min(i + 1, Math.max(steps.length - 1, 0))) }, [steps.length])
  const stepBack = useCallback(() => { setPlaying(false); setIdx(i => Math.max(i - 1, 0)) }, [])
  const reset    = useCallback(() => { setPlaying(false); setIdx(0) }, [])

  return {
    steps, idx, playing, speed,
    cur: steps[idx] || null,
    load, setPlaying, setSpeed, stepFwd, stepBack, reset,
    controls: { load, playing, setPlaying, speed, setSpeed, stepFwd, stepBack, reset, idx, total: steps.length },
  }
}
