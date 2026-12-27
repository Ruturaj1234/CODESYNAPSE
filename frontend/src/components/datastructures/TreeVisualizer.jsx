import React, { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

// Simple BST logic
class BSTNode { constructor(val) { this.val = val; this.left = null; this.right = null } }

function insertBST(root, val) {
  if (!root) return new BSTNode(val)
  if (val < root.val) root.left  = insertBST(root.left, val)
  else if (val > root.val) root.right = insertBST(root.right, val)
  return root
}

function treeToPosMap(node, x, y, hGap, positions = {}, id = '0') {
  if (!node) return positions
  positions[id] = { val: node.val, x, y }
  if (node.left)  treeToPosMap(node.left,  x - hGap, y + 70, hGap / 1.8, positions, id + 'L')
  if (node.right) treeToPosMap(node.right, x + hGap, y + 70, hGap / 1.8, positions, id + 'R')
  return positions
}

function buildInitialTree() {
  const vals = [50, 30, 70, 20, 40, 60, 80]
  let root = null
  for (const v of vals) root = insertBST(root, v)
  return root
}

export default function TreeVisualizer() {
  const [root,       setRoot]       = useState(buildInitialTree)
  const [input,      setInput]      = useState('')
  const [highlighted, setHighlighted] = useState(null)
  const [traversal,  setTraversal]  = useState([])
  const [message,    setMessage]    = useState('')

  const insert = () => {
    const v = Number(input)
    if (!input || isNaN(v)) return
    setRoot(r => insertBST(deepClone(r), v))
    setHighlighted(v)
    setMessage(`Inserted ${v} into BST`)
    setInput('')
    setTimeout(() => setHighlighted(null), 1200)
  }

  function deepClone(node) {
    if (!node) return null
    const n = new BSTNode(node.val)
    n.left = deepClone(node.left)
    n.right = deepClone(node.right)
    return n
  }

  const inorder = async () => {
    const result = []
    const walk = async (node) => {
      if (!node) return
      await walk(node.left)
      result.push(node.val)
      setHighlighted(node.val)
      setTraversal([...result])
      await new Promise(r => setTimeout(r, 400))
      await walk(node.right)
    }
    setMessage('Inorder Traversal (Left → Root → Right):')
    await walk(root)
    setHighlighted(null)
    setMessage(`Inorder: [${result.join(', ')}]`)
  }

  const preorder = async () => {
    const result = []
    const walk = async (node) => {
      if (!node) return
      result.push(node.val)
      setHighlighted(node.val)
      setTraversal([...result])
      await new Promise(r => setTimeout(r, 400))
      await walk(node.left)
      await walk(node.right)
    }
    setMessage('Preorder Traversal (Root → Left → Right):')
    await walk(root)
    setHighlighted(null)
    setMessage(`Preorder: [${result.join(', ')}]`)
  }

  // Compute positions for SVG rendering
  const W = 600, H = 300
  const positions = root ? treeToPosMap(root, W / 2, 40, 120) : {}

  const edges = []
  for (const [id, pos] of Object.entries(positions)) {
    if (id !== '0') {
      const parentId = id.slice(0, -1)
      const parent = positions[parentId]
      if (parent) edges.push({ x1: parent.x, y1: parent.y, x2: pos.x, y2: pos.y })
    }
  }

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Controls */}
      <div className="flex flex-wrap gap-2 items-center">
        <input
          type="number" placeholder="Value"
          value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && insert()}
          className="input-field py-1.5 px-3 w-24 text-sm"
        />
        <button onClick={insert} className="btn-primary py-1.5 px-3 text-sm">Insert</button>
        <button onClick={inorder}  className="btn-secondary py-1.5 px-3 text-sm">Inorder</button>
        <button onClick={preorder} className="btn-secondary py-1.5 px-3 text-sm">Preorder</button>
        <button onClick={() => { setRoot(buildInitialTree()); setMessage('Tree reset'); setTraversal([]) }}
                className="btn-ghost py-1.5 px-3 text-sm">Reset</button>
      </div>

      {message && (
        <div className="text-sm text-ink bg-white/5 border border-white/10 rounded-xl px-4 py-2">
          {message}
        </div>
      )}

      {traversal.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {traversal.map((v, i) => (
            <motion.span
              key={i}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="w-8 h-8 rounded-lg bg-synapse-500/20 border border-synapse-500/40 text-synapse-300
                         flex items-center justify-center text-xs font-mono font-bold"
            >
              {v}
            </motion.span>
          ))}
        </div>
      )}

      {/* SVG Tree */}
      <div className="flex-1 overflow-auto">
        <svg width={W} height={H} className="overflow-visible">
          {/* Edges */}
          {edges.map((e, i) => (
            <line key={i} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2}
                  className="stroke-line" strokeWidth={2} />
          ))}

          {/* Nodes */}
          {Object.entries(positions).map(([id, pos]) => {
            const isHighlighted = highlighted === pos.val
            return (
              <g key={id}>
                <motion.circle
                  cx={pos.x} cy={pos.y} r={22}
                  className={isHighlighted ? 'fill-primary/30 stroke-primary' : 'fill-surface2 stroke-line'}
                  strokeWidth={isHighlighted ? 2.5 : 1.5}
                  animate={{ r: isHighlighted ? 26 : 22 }}
                  transition={{ duration: 0.2 }}
                />
                <text
                  x={pos.x} y={pos.y + 5}
                  textAnchor="middle"
                  className={isHighlighted ? 'fill-primary' : 'fill-muted'}
                  fontSize={13}
                  fontFamily="'JetBrains Mono', monospace"
                  fontWeight="bold"
                >
                  {pos.val}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}
