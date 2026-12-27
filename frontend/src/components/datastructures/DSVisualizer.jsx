import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import ArrayVisualizer      from './ArrayVisualizer'
import LinkedListVisualizer from './LinkedListVisualizer'
import StackQueueVisualizer from './StackQueueVisualizer'
import TreeVisualizer       from './TreeVisualizer'
import GraphVisualizer      from './GraphVisualizer'

const DS_TYPES = [
  { id: 'array',      label: 'Array',       emoji: '📊' },
  { id: 'linkedlist', label: 'Linked List', emoji: '🔗' },
  { id: 'stack',      label: 'Stack',       emoji: '📚' },
  { id: 'queue',      label: 'Queue',       emoji: '🎢' },
  { id: 'tree',       label: 'Binary Tree', emoji: '🌳' },
  { id: 'graph',      label: 'Graph',       emoji: '🕸️' },
]

export default function DSVisualizer() {
  const [selected, setSelected] = useState('array')

  return (
    <div className="flex flex-col h-full max-w-screen-2xl w-full mx-auto">
      {/* tabs */}
      <div className="flex gap-2 pb-3 overflow-x-auto shrink-0 justify-center flex-wrap">
        {DS_TYPES.map(ds => (
          <button key={ds.id} onClick={() => setSelected(ds.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all
              ${selected === ds.id
                ? 'bg-gradient-to-r from-primary to-accent text-white shadow-[0_6px_24px_-10px_rgb(var(--rgb-primary)/0.8)]'
                : 'bg-surface2/60 text-muted hover:text-ink border border-line'}`}>
            <span>{ds.emoji}</span>{ds.label}
          </button>
        ))}
      </div>

      {/* centered full-width stage */}
      <div className="flex-1 min-h-0 flex justify-center">
        <div className="w-full max-w-6xl border border-line/70 rounded-2xl bg-surface/70 overflow-hidden flex flex-col">
          <AnimatePresence mode="wait">
            <motion.div key={selected} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }} className="h-full">
              {selected === 'array'      && <ArrayVisualizer />}
              {selected === 'linkedlist' && <LinkedListVisualizer />}
              {selected === 'stack'      && <StackQueueVisualizer type="stack" />}
              {selected === 'queue'      && <StackQueueVisualizer type="queue" />}
              {selected === 'tree'       && <TreeVisualizer />}
              {selected === 'graph'      && <GraphVisualizer />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
