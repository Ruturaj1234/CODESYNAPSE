import React, { useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

// Color palette for variable cards
const VAR_COLORS = [
  'border-blue-500/50 bg-blue-500/10 text-blue-300',
  'border-cyan-500/50 bg-cyan-500/10 text-cyan-300',
  'border-purple-500/50 bg-purple-500/10 text-purple-300',
  'border-amber-500/50 bg-amber-500/10 text-amber-300',
  'border-green-500/50 bg-green-500/10 text-green-300',
  'border-pink-500/50 bg-pink-500/10 text-pink-300',
  'border-indigo-500/50 bg-indigo-500/10 text-indigo-300',
  'border-orange-500/50 bg-orange-500/10 text-orange-300',
]

function getColor(name) {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash)
  return VAR_COLORS[Math.abs(hash) % VAR_COLORS.length]
}

function formatValue(val) {
  if (val === null || val === undefined) return 'None'
  if (typeof val === 'string') return `"${val}"`
  if (typeof val === 'boolean') return val ? 'True' : 'False'
  if (Array.isArray(val)) {
    if (val.length === 0) return '[]'
    if (val.length <= 6) return `[${val.map(v => formatValue(v)).join(', ')}]`
    return `[${val.slice(0, 5).map(v => formatValue(v)).join(', ')}, ...]`
  }
  if (typeof val === 'object') return JSON.stringify(val).slice(0, 60)
  return String(val)
}

function getTypeLabel(val) {
  if (val === null || val === undefined) return 'None'
  if (Array.isArray(val)) return `list[${val.length}]`
  if (typeof val === 'object') return 'dict'
  return typeof val
}

export default function VariablePanel({ step, prevStep }) {
  const locals = step?.locals || {}
  const prevLocals = prevStep?.locals || {}

  const vars = useMemo(() => {
    return Object.entries(locals).filter(([k]) => !k.startsWith('_'))
  }, [locals])

  if (vars.length === 0) {
    return (
      <div className="text-xs text-muted italic text-center py-4">
        No variables in scope yet
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 gap-2">
      <AnimatePresence mode="popLayout">
        {vars.map(([name, value]) => {
          const prevValue = prevLocals[name]
          const isNew     = !(name in prevLocals)
          const isChanged = !isNew && JSON.stringify(value) !== JSON.stringify(prevValue)
          const color     = getColor(name)

          return (
            <motion.div
              key={name}
              layout
              initial={isNew ? { opacity: 0, scale: 0.7, y: 10 } : false}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ type: 'spring', stiffness: 300, damping: 25 }}
              className={`relative rounded-xl border-2 p-3 font-mono text-xs overflow-hidden
                ${color}
                ${isChanged ? 'ring-2 ring-yellow-400/60 ring-offset-1 ring-offset-transparent' : ''}
                ${isNew ? 'ring-2 ring-green-400/60 ring-offset-1 ring-offset-transparent' : ''}
              `}
            >
              {/* Type badge */}
              <div className="absolute top-1.5 right-1.5 text-[9px] opacity-50 font-sans">
                {getTypeLabel(value)}
              </div>

              {/* Variable name */}
              <div className="font-bold text-[11px] mb-1 opacity-70">{name}</div>

              {/* Old value → new value animation */}
              {isChanged && prevValue !== undefined && (
                <div className="text-[10px] opacity-50 line-through mb-0.5 truncate">
                  {formatValue(prevValue)}
                </div>
              )}

              {/* Current value */}
              <div className="font-bold text-sm truncate" title={formatValue(value)}>
                {formatValue(value)}
              </div>

              {/* Array visualization */}
              {Array.isArray(value) && value.length > 0 && value.length <= 10 && (
                <div className="flex gap-0.5 mt-2 overflow-x-auto">
                  {value.map((v, i) => (
                    <div key={i} className="shrink-0 w-7 h-7 bg-black/20 rounded flex flex-col items-center justify-center">
                      <span className="text-[9px] opacity-40">{i}</span>
                      <span className="text-[10px] font-bold truncate max-w-[24px] text-center">
                        {String(v).slice(0, 3)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Change indicator */}
              {(isNew || isChanged) && (
                <motion.div
                  initial={{ opacity: 1 }}
                  animate={{ opacity: 0 }}
                  transition={{ duration: 1.5, delay: 0.3 }}
                  className={`absolute top-0 right-0 w-2 h-2 rounded-full m-1 ${isNew ? 'bg-green-400' : 'bg-yellow-400'}`}
                />
              )}
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
