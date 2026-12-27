import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Layers } from 'lucide-react'

export default function CallStackPanel({ stack = [], currentFunc }) {
  if (!stack || stack.length === 0) return null

  return (
    <div className="space-y-1">
      <AnimatePresence mode="popLayout">
        {[...stack].reverse().map((frame, i) => {
          const isTop = i === 0
          return (
            <motion.div
              key={`${frame.func}-${frame.line}-${i}`}
              layout
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.2, delay: i * 0.03 }}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-mono
                ${isTop
                  ? 'bg-synapse-500/20 border border-synapse-500/40 text-synapse-300'
                  : 'bg-surface2/50 border border-white/5 text-muted'}`}
            >
              <Layers size={12} className={isTop ? 'text-synapse-400' : 'text-muted'} />
              <span className={isTop ? 'font-bold' : ''}>{frame.func || '<module>'}</span>
              <span className="ml-auto opacity-50">line {frame.line}</span>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
