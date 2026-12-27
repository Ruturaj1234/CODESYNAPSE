import React, { useRef } from 'react'
import { motion } from 'framer-motion'

const EVENT_COLORS = {
  call:      '#06b6d4',
  return:    '#a855f7',
  exception: '#ef4444',
  line:      '#3d6cff',
}

export default function ExecutionTimeline({ steps = [], currentIdx, onSeek }) {
  const containerRef = useRef(null)

  if (steps.length === 0) return null

  const handleClick = (e) => {
    const rect = containerRef.current.getBoundingClientRect()
    const x = e.clientX - rect.left
    const frac = Math.max(0, Math.min(1, x / rect.width))
    onSeek(Math.round(frac * (steps.length - 1)))
  }

  const progress = steps.length > 1 ? currentIdx / (steps.length - 1) : 1

  return (
    <div className="space-y-1">
      {/* Scrubber */}
      <div
        ref={containerRef}
        onClick={handleClick}
        className="relative h-2 bg-white/5 rounded-full cursor-pointer overflow-hidden group"
      >
        {/* Progress fill */}
        <motion.div
          className="absolute left-0 top-0 h-full bg-gradient-to-r from-synapse-600 to-synapse-400 rounded-full"
          style={{ width: `${progress * 100}%` }}
          transition={{ type: 'tween', duration: 0.1 }}
        />
        {/* Event markers */}
        {steps.map((step, i) => {
          if (step.event === 'line') return null
          const pct = steps.length > 1 ? (i / (steps.length - 1)) * 100 : 0
          return (
            <div
              key={i}
              className="absolute top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full"
              style={{ left: `${pct}%`, background: EVENT_COLORS[step.event] || '#3d6cff' }}
            />
          )
        })}
        {/* Thumb */}
        <motion.div
          className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white shadow-lg shadow-synapse-500/50 border-2 border-synapse-400"
          style={{ left: `${progress * 100}%`, marginLeft: '-6px' }}
          transition={{ type: 'tween', duration: 0.1 }}
        />
      </div>

      {/* Labels */}
      <div className="flex items-center justify-between text-[10px] text-muted">
        <span>Start</span>
        <span>Step {currentIdx + 1} / {steps.length}</span>
        <span>End</span>
      </div>
    </div>
  )
}
