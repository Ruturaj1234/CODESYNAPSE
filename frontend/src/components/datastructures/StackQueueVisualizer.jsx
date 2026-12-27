import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

let itemId = 200

export default function StackQueueVisualizer({ type = 'stack' }) {
  const isStack = type === 'stack'
  const [items,   setItems]   = useState(isStack ? [3, 7, 2, 9] : [5, 1, 8, 3])
  const [input,   setInput]   = useState('')
  const [flash,   setFlash]   = useState(null) // 'top' | 'bottom'
  const [message, setMessage] = useState('')

  const push_enqueue = () => {
    const v = Number(input)
    if (!input || isNaN(v)) return
    if (isStack) {
      setItems(a => [v, ...a])
      setFlash('top')
      setMessage(`Pushed ${v} onto the stack`)
    } else {
      setItems(a => [...a, v])
      setFlash('rear')
      setMessage(`Enqueued ${v} at the rear`)
    }
    setInput('')
    setTimeout(() => setFlash(null), 800)
  }

  const pop_dequeue = () => {
    if (items.length === 0) { setMessage(`${isStack ? 'Stack' : 'Queue'} Underflow!`); return }
    if (isStack) {
      setMessage(`Popped ${items[0]} from the stack (top)`)
      setFlash('remove-top')
      setTimeout(() => { setItems(a => a.slice(1)); setFlash(null) }, 300)
    } else {
      setMessage(`Dequeued ${items[0]} from the front`)
      setFlash('remove-front')
      setTimeout(() => { setItems(a => a.slice(1)); setFlash(null) }, 300)
    }
  }

  const peek = () => {
    if (items.length === 0) { setMessage('Empty!'); return }
    setFlash('top')
    setMessage(`${isStack ? 'Top' : 'Front'} element: ${items[0]}`)
    setTimeout(() => setFlash(null), 1200)
  }

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Controls */}
      <div className="flex flex-wrap gap-2 items-center">
        <input
          type="number" placeholder="Value"
          value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && push_enqueue()}
          className="input-field py-1.5 px-3 w-24 text-sm"
        />
        <button onClick={push_enqueue} className="btn-primary py-1.5 px-3 text-sm">
          {isStack ? 'Push' : 'Enqueue'}
        </button>
        <button onClick={pop_dequeue} disabled={!items.length} className="btn-secondary py-1.5 px-3 text-sm">
          {isStack ? 'Pop' : 'Dequeue'}
        </button>
        <button onClick={peek} disabled={!items.length} className="btn-secondary py-1.5 px-3 text-sm">
          Peek / {isStack ? 'Top' : 'Front'}
        </button>
        <span className="text-xs text-muted ml-2">Size: {items.length}</span>
      </div>

      {message && (
        <div className="text-sm text-ink bg-white/5 border border-white/10 rounded-xl px-4 py-2">
          {message}
        </div>
      )}

      {/* Visualization */}
      <div className="flex-1 flex items-start justify-start gap-8 overflow-auto py-4">
        <div className="flex flex-col items-center">
          {/* Stack label (top) or Queue labels */}
          {isStack ? (
            <div className="text-xs text-synapse-400 font-mono mb-2 self-end">← TOP</div>
          ) : (
            <div className="flex justify-between w-full text-xs text-synapse-400 font-mono mb-2">
              <span>FRONT</span><span>REAR →</span>
            </div>
          )}

          {/* Items */}
          <div className={`flex ${isStack ? 'flex-col' : 'flex-row'} gap-2 relative`}>
            <AnimatePresence mode="popLayout">
              {items.length === 0 && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-muted italic text-sm px-4 py-3"
                >
                  {isStack ? 'Stack is empty' : 'Queue is empty'}
                </motion.div>
              )}

              {items.map((val, i) => {
                const isTop   = i === 0
                const isBottom = i === items.length - 1
                const highlighted = (flash === 'top' || flash === 'rear') && (isStack ? isTop : (flash === 'top' ? isTop : isBottom))

                return (
                  <motion.div
                    key={`${val}-${i}`}
                    layout
                    initial={{ opacity: 0, scale: 0.5, ...(isStack ? { y: -20 } : { x: 20 }) }}
                    animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
                    exit={{ opacity: 0, scale: 0.5, ...(isStack ? { y: -20 } : { x: -20 }) }}
                    className={`flex items-center justify-center rounded-xl border-2 font-mono font-bold
                      transition-all duration-200
                      ${isStack ? 'w-20 h-12' : 'w-12 h-14'}
                      ${highlighted || (isTop && flash === 'top')
                        ? 'border-synapse-400 bg-synapse-500/25 text-synapse-200 shadow-lg shadow-synapse-500/30 scale-110'
                        : isTop
                          ? 'border-synapse-600/60 bg-synapse-600/10 text-synapse-300'
                          : 'border-line/50 bg-surface2 text-ink'}`}
                  >
                    {val}
                  </motion.div>
                )
              })}
            </AnimatePresence>
          </div>

          {/* Bottom label */}
          {isStack && items.length > 0 && (
            <div className="text-xs text-muted font-mono mt-2 self-end">← BOTTOM</div>
          )}
        </div>

        {/* Info panel */}
        <div className="shrink-0 space-y-2 text-sm">
          <div className="card py-2 px-4 text-xs">
            <p className="text-muted mb-1 uppercase tracking-wide text-[10px] font-semibold">
              {isStack ? 'Stack (LIFO)' : 'Queue (FIFO)'}
            </p>
            {isStack ? (
              <>
                <p className="text-muted">Last In, First Out</p>
                <p className="text-muted mt-1 text-[11px]">Push/Pop from top only</p>
              </>
            ) : (
              <>
                <p className="text-muted">First In, First Out</p>
                <p className="text-muted mt-1 text-[11px]">Enqueue at rear, Dequeue from front</p>
              </>
            )}
          </div>
          {items.length > 0 && (
            <div className="card py-2 px-4 text-xs space-y-1">
              <p className="text-muted text-[10px] uppercase font-semibold mb-1">Info</p>
              <p><span className="text-muted">{isStack ? 'Top' : 'Front'}:</span> <span className="text-synapse-400 font-mono font-bold">{items[0]}</span></p>
              {!isStack && <p><span className="text-muted">Rear:</span> <span className="text-synapse-400 font-mono font-bold">{items[items.length - 1]}</span></p>}
              <p><span className="text-muted">Size:</span> <span className="text-ink font-mono">{items.length}</span></p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
