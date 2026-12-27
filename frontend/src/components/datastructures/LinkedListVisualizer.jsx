import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, Search, ArrowRight } from 'lucide-react'

let nodeIdCounter = 100

export default function LinkedListVisualizer() {
  const [nodes,     setNodes]     = useState([
    { id: 1, val: 10 }, { id: 2, val: 20 }, { id: 3, val: 30 }, { id: 4, val: 40 },
  ])
  const [input,     setInput]     = useState('')
  const [highlight, setHighlight] = useState(null)
  const [message,   setMessage]   = useState('')

  const insertHead = () => {
    const v = Number(input)
    if (!input || isNaN(v)) return
    const id = ++nodeIdCounter
    setNodes(n => [{ id, val: v }, ...n])
    setHighlight(id)
    setMessage(`Inserted ${v} at head`)
    setInput('')
    setTimeout(() => setHighlight(null), 1000)
  }

  const insertTail = () => {
    const v = Number(input)
    if (!input || isNaN(v)) return
    const id = ++nodeIdCounter
    setNodes(n => [...n, { id, val: v }])
    setHighlight(id)
    setMessage(`Inserted ${v} at tail`)
    setInput('')
    setTimeout(() => setHighlight(null), 1000)
  }

  const deleteHead = () => {
    if (nodes.length === 0) return
    setMessage(`Deleted head node: ${nodes[0].val}`)
    setNodes(n => n.slice(1))
  }

  const deleteTail = () => {
    if (nodes.length === 0) return
    setMessage(`Deleted tail node: ${nodes[nodes.length - 1].val}`)
    setNodes(n => n.slice(0, -1))
  }

  const search = async () => {
    const target = Number(input)
    if (!input || isNaN(target)) return
    setMessage(`Searching for ${target}...`)
    for (let i = 0; i < nodes.length; i++) {
      setHighlight(nodes[i].id)
      setMessage(`Checking node ${i}: value = ${nodes[i].val}`)
      await new Promise(r => setTimeout(r, 500))
      if (nodes[i].val === target) {
        setMessage(`✅ Found ${target} at position ${i}`)
        setTimeout(() => setHighlight(null), 1500)
        return
      }
    }
    setHighlight(null)
    setMessage(`❌ ${target} not found`)
  }

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Controls */}
      <div className="flex flex-wrap gap-2 items-center">
        <input
          type="number" placeholder="Value"
          value={input} onChange={e => setInput(e.target.value)}
          className="input-field py-1.5 px-3 w-24 text-sm"
        />
        <button onClick={insertHead} className="btn-primary py-1.5 px-3 text-sm">Insert Head</button>
        <button onClick={insertTail} className="btn-primary py-1.5 px-3 text-sm">Insert Tail</button>
        <button onClick={deleteHead} disabled={!nodes.length} className="btn-secondary py-1.5 px-3 text-sm">Delete Head</button>
        <button onClick={deleteTail} disabled={!nodes.length} className="btn-secondary py-1.5 px-3 text-sm">Delete Tail</button>
        <button onClick={search} className="btn-secondary py-1.5 px-3 text-sm flex items-center gap-1">
          <Search size={13} /> Search
        </button>
      </div>

      {message && (
        <div className="text-sm text-ink bg-white/5 border border-white/10 rounded-xl px-4 py-2">
          {message}
        </div>
      )}

      {/* Visualization */}
      <div className="flex-1 flex items-center overflow-x-auto py-4">
        {nodes.length === 0 ? (
          <p className="text-muted italic">List is empty</p>
        ) : (
          <div className="flex items-center gap-0">
            {/* HEAD label */}
            <div className="text-xs text-synapse-400 font-mono mr-3 shrink-0">HEAD</div>

            <AnimatePresence mode="popLayout">
              {nodes.map((node, i) => (
                <React.Fragment key={node.id}>
                  <motion.div
                    layout
                    initial={{ opacity: 0, scale: 0.5, x: -20 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.5, x: 20 }}
                    className={`flex flex-col shrink-0 transition-all duration-200`}
                  >
                    {/* Node box */}
                    <div className={`flex rounded-xl border-2 overflow-hidden shadow-lg transition-all duration-200
                      ${highlight === node.id
                        ? 'border-synapse-400 shadow-synapse-500/30 scale-110'
                        : 'border-line/50'}`}
                    >
                      {/* Data */}
                      <div className={`w-14 h-14 flex flex-col items-center justify-center
                        ${highlight === node.id ? 'bg-synapse-500/20' : 'bg-surface2'}`}
                      >
                        <span className="text-[9px] text-muted font-mono">data</span>
                        <span className="font-mono font-bold text-lg text-ink">{node.val}</span>
                      </div>
                      {/* Next pointer */}
                      <div className={`w-10 h-14 flex flex-col items-center justify-center border-l
                        ${highlight === node.id ? 'border-synapse-500/40 bg-synapse-500/10' : 'border-line bg-surface'}`}
                      >
                        <span className="text-[9px] text-muted font-mono">next</span>
                        <span className="text-xs">{i < nodes.length - 1 ? '→' : '∅'}</span>
                      </div>
                    </div>

                    {/* Index label */}
                    <div className="text-center text-[10px] text-muted mt-1 font-mono">[{i}]</div>
                  </motion.div>

                  {/* Arrow between nodes */}
                  {i < nodes.length - 1 && (
                    <motion.div layout className="flex items-center mx-1 shrink-0 mt-[-16px]">
                      <ArrowRight size={18} className="text-muted" />
                    </motion.div>
                  )}
                </React.Fragment>
              ))}
            </AnimatePresence>

            {/* NULL terminator */}
            <div className="ml-3 flex items-center text-xs text-muted font-mono mt-[-16px]">
              <ArrowRight size={16} className="mr-1" />
              NULL
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
