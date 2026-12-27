import React from 'react'
import { motion } from 'framer-motion'
import { Play, Pause, SkipBack, SkipForward, RotateCcw, StepBack, StepForward } from 'lucide-react'

export default function ExecutionControls({
  playing, currentIdx, totalSteps,
  onPlay, onStepBack, onStepFwd, onReset, onSeek,
}) {
  const atStart = currentIdx === 0
  const atEnd   = currentIdx === totalSteps - 1

  return (
    <div className="flex items-center justify-center gap-2">
      {/* Reset */}
      <ControlBtn onClick={onReset} disabled={atStart} title="Reset" size="sm">
        <RotateCcw size={14} />
      </ControlBtn>

      {/* Jump to start */}
      <ControlBtn onClick={() => onSeek(0)} disabled={atStart} title="Jump to start" size="sm">
        <SkipBack size={14} />
      </ControlBtn>

      {/* Step back */}
      <ControlBtn onClick={onStepBack} disabled={atStart} title="Previous step">
        <StepBack size={16} />
      </ControlBtn>

      {/* Play/Pause — primary */}
      <motion.button
        onClick={onPlay}
        whileTap={{ scale: 0.92 }}
        className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all shadow-lg
          ${playing
            ? 'bg-amber-500 hover:bg-amber-400 shadow-amber-500/30'
            : 'bg-synapse-600 hover:bg-synapse-500 shadow-synapse-500/30'}`}
        title={playing ? 'Pause' : 'Play'}
      >
        {playing ? <Pause size={18} className="text-white" /> : <Play size={18} className="text-white ml-0.5" />}
      </motion.button>

      {/* Step forward */}
      <ControlBtn onClick={onStepFwd} disabled={atEnd} title="Next step">
        <StepForward size={16} />
      </ControlBtn>

      {/* Jump to end */}
      <ControlBtn onClick={() => onSeek(totalSteps - 1)} disabled={atEnd} title="Jump to end" size="sm">
        <SkipForward size={14} />
      </ControlBtn>
    </div>
  )
}

function ControlBtn({ onClick, disabled, title, size = 'md', children }) {
  const sz = size === 'sm' ? 'w-7 h-7' : 'w-9 h-9'
  return (
    <motion.button
      onClick={onClick}
      disabled={disabled}
      whileTap={disabled ? {} : { scale: 0.9 }}
      className={`${sz} rounded-lg flex items-center justify-center
        text-muted hover:text-ink bg-white/5 hover:bg-white/10
        border border-white/5 transition-all
        disabled:opacity-30 disabled:cursor-not-allowed`}
      title={title}
    >
      {children}
    </motion.button>
  )
}
