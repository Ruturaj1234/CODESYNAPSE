import React, { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { Plus, Link2, Dice5, Eraser, Play, Pause, StepBack, StepForward } from 'lucide-react'
import { useScriptPlayer } from '../../hooks/useScriptPlayer'

const BFS_PSEUDO = ['queue = [start]', 'while queue not empty:', '  node = queue.pop(0)', '  visit node', '  push unvisited neighbours', 'done — level order']
const DFS_PSEUDO = ['stack = [start]', 'while stack not empty:', '  node = stack.pop()', '  visit node', '  push unvisited neighbours', 'done — depth first']

const POS = (i, n) => {
  const R = 140, cx = 300, cy = 165
  const a = (2 * Math.PI * i) / Math.max(n, 1) - Math.PI / 2
  return { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) }
}

export default function GraphVisualizer() {
  const [nodes, setNodes] = useState(['A', 'B', 'C', 'D', 'E'])
  const [edges, setEdges] = useState([['A', 'B'], ['A', 'C'], ['B', 'D'], ['C', 'D'], ['D', 'E']])
  const [from, setFrom] = useState('A'); const [to, setTo] = useState('B')
  const [start, setStart] = useState('A')
  const [algo, setAlgo] = useState('BFS')
  const player = useScriptPlayer(600)

  const adj = useMemo(() => {
    const m = {}
    for (const n of nodes) m[n] = []
    for (const [a, b] of edges) { (m[a] ||= []).push(b); (m[b] ||= []).push(a) }
    for (const k in m) m[k].sort()
    return m
  }, [nodes, edges])

  const pos = useMemo(() => {
    const p = {}; nodes.forEach((n, i) => (p[n] = POS(i, nodes.length))); return p
  }, [nodes])

  const addNode = () => {
    const name = String.fromCharCode(65 + nodes.length + Math.floor(Math.random() * 3))
    if (nodes.includes(name)) return
    setNodes(n => [...n, name])
  }
  const addEdge = () => {
    if (from === to || !nodes.includes(from) || !nodes.includes(to)) return
    if (edges.some(([a, b]) => (a === from && b === to) || (a === to && b === from))) return
    setEdges(e => [...e, [from, to]])
  }
  const randomize = () => {
    const n = 5 + Math.floor(Math.random() * 2)
    const ns = Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i))
    const es = []
    for (let i = 1; i < n; i++) es.push([ns[Math.floor(Math.random() * i)], ns[i]])
    for (let i = 0; i < 2; i++) {
      const a = ns[Math.floor(Math.random() * n)]; const b = ns[Math.floor(Math.random() * n)]
      if (a !== b) es.push([a, b])
    }
    setNodes(ns); setEdges(es); setStart(ns[0])
  }
  const clearAll = () => { setNodes([]); setEdges([]); player.load([]) }

  const run = () => {
    if (!nodes.includes(start)) return
    const pseudo = algo === 'BFS' ? BFS_PSEUDO : DFS_PSEUDO
    const script = [{ visited: [], frontier: [start], current: null, msg: `${algo} from ${start}.`, pseudo, line: 0 }]
    const visited = new Set(); const frontier = [start]
    while (frontier.length) {
      const node = algo === 'BFS' ? frontier.shift() : frontier.pop()
      if (visited.has(node)) continue
      visited.add(node)
      script.push({ visited: [...visited], frontier: [...frontier], current: node,
                     msg: `Visit ${node} — mark as visited.`, pseudo, line: 3 })
      for (const nb of adj[node] || []) if (!visited.has(nb) && !frontier.includes(nb)) frontier.push(nb)
      script.push({ visited: [...visited], frontier: [...frontier], current: node,
                     msg: `Enqueue neighbours of ${node}: ${(adj[node] || []).join(', ')}.`, pseudo, line: 4 })
    }
    script.push({ visited: [...visited], frontier: [], current: null,
                   msg: `✅ ${algo} complete — order: ${[...visited].join(' → ')}.`, pseudo, line: 5 })
    player.load(script)
  }

  const v = player.cur || { visited: [], frontier: [], current: null, msg: '', pseudo: BFS_PSEUDO, line: -1 }

  return (
    <div className="flex flex-col lg:flex-row h-full">
      <div className="flex-1 min-w-0 flex flex-col p-4 gap-3">
        {/* controls */}
        <div className="flex flex-wrap gap-2 items-center">
          <button onClick={addNode} className="btn-primary py-1.5 px-3 text-sm flex items-center gap-1"><Plus size={13} /> Node</button>
          <select value={from} onChange={e => setFrom(e.target.value)} className="input-field py-1.5 px-2 w-20 text-sm">
            {nodes.map(n => <option key={n}>{n}</option>)}
          </select>
          <select value={to} onChange={e => setTo(e.target.value)} className="input-field py-1.5 px-2 w-20 text-sm">
            {nodes.map(n => <option key={n}>{n}</option>)}
          </select>
          <button onClick={addEdge} className="btn-secondary py-1.5 px-3 text-sm flex items-center gap-1"><Link2 size={13} /> Edge</button>

          <select value={start} onChange={e => setStart(e.target.value)} className="input-field py-1.5 px-2 w-20 text-sm">
            {nodes.map(n => <option key={n}>{n}</option>)}
          </select>
          <select value={algo} onChange={e => setAlgo(e.target.value)} className="input-field py-1.5 px-2 w-24 text-sm">
            <option>BFS</option><option>DFS</option>
          </select>
          <button onClick={run} className="btn-primary py-1.5 px-3 text-sm flex items-center gap-1"><Play size={13} className="fill-white" /> Run</button>

          <div className="ml-auto flex gap-2">
            <button onClick={randomize} className="btn-ghost py-1.5 px-3 text-sm flex items-center gap-1"><Dice5 size={13} /> Random</button>
            <button onClick={clearAll} className="btn-ghost py-1.5 px-3 text-sm flex items-center gap-1 text-red-400"><Eraser size={13} /> Clear</button>
          </div>
        </div>

        {/* message + frontier */}
        {v.msg && (
          <motion.div key={v.msg} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
            className="text-sm text-ink bg-surface2/60 border border-line rounded-xl px-4 py-2 flex items-center gap-3 flex-wrap">
            <span>{v.msg}</span>
            {v.frontier.length > 0 && (
              <span className="badge bg-primary/15 text-primary normal-case">{algo === 'BFS' ? 'queue' : 'stack'}: {v.frontier.join(' · ')}</span>
            )}
          </motion.div>
        )}

        {/* stage */}
        <div className="flex-1 min-h-0 bg-base/60 border border-line/60 rounded-2xl overflow-auto flex items-center justify-center">
          {nodes.length === 0 ? (
            <p className="text-muted italic text-sm">Graph is empty — add nodes and edges or hit Random.</p>
          ) : (
            <svg width={600} height={330} className="max-w-full">
              {edges.map(([a, b], i) => {
                const p = pos[a]; const q = pos[b]
                if (!p || !q) return null
                const active = v.current && ((a === v.current && v.visited.includes(b)) || (b === v.current && v.visited.includes(a)))
                return <line key={i} x1={p.x} y1={p.y} x2={q.x} y2={q.y}
                  stroke={active ? 'rgb(139 92 246)' : 'rgb(var(--rgb-line))'} strokeWidth={active ? 3 : 1.8} />
              })}
              {nodes.map(n => {
                const p = pos[n] || { x: 300, y: 165 }
                const isCur = v.current === n
                const isVis = v.visited.includes(n)
                const inFrontier = v.frontier.includes(n)
                return (
                  <g key={n}>
                    <motion.circle animate={{ r: isCur ? 24 : 19 }} cx={p.x} cy={p.y}
                      fill={isCur ? 'rgb(139 92 246 / 0.35)' : isVis ? 'rgb(52 211 153 / 0.18)' : inFrontier ? 'rgb(245 158 11 / 0.18)' : 'rgb(var(--rgb-surface2))'}
                      stroke={isCur ? '#8B5CF6' : isVis ? '#34d399' : inFrontier ? '#f59e0b' : 'rgb(var(--rgb-line))'}
                      strokeWidth={isCur ? 3 : 1.8} transition={{ duration: 0.25 }} />
                    <text x={p.x} y={p.y + 5} textAnchor="middle" fontSize={13}
                      fontFamily="'JetBrains Mono', monospace" fontWeight="bold"
                      fill={isCur ? '#c4b5fd' : isVis || inFrontier ? 'rgb(var(--rgb-ink))' : 'rgb(var(--rgb-muted))'}>{n}</text>
                  </g>
                )
              })}
            </svg>
          )}
        </div>

        {/* playback */}
        <div className="flex items-center justify-center gap-2">
          <button onClick={player.stepBack} className="btn-ghost p-2"><StepBack size={15} /></button>
          <button onClick={() => player.setPlaying(p => !p)}
            className={`w-9 h-9 rounded-xl flex items-center justify-center text-white transition-all
              ${player.playing ? 'bg-amber-500 hover:bg-amber-400' : 'bg-gradient-to-r from-primary to-accent'}`}>
            {player.playing ? <Pause size={15} /> : <Play size={15} className="ml-0.5" />}
          </button>
          <button onClick={player.stepFwd} className="btn-ghost p-2"><StepForward size={15} /></button>
          <span className="text-xs text-muted ml-2">{player.steps.length ? `step ${player.idx + 1}/${player.steps.length}` : 'idle'}</span>
          <input type="range" min={200} max={1400} step={50} value={player.speed}
            onChange={e => player.setSpeed(Number(e.target.value))} className="w-24 h-1 accent-primary ml-2" />
        </div>
      </div>

      {/* pseudocode panel */}
      <aside className="lg:w-72 shrink-0 border-t lg:border-t-0 lg:border-l border-line/70 p-4 flex flex-col gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted font-semibold mb-2">{algo} pseudocode</p>
          <div className="rounded-xl border border-line/70 bg-base/60 p-3 font-mono text-[11px] space-y-1">
            {v.pseudo.map((l, i) => (
              <div key={i} className={`px-2 py-0.5 rounded transition-colors duration-200 ${i === v.line ? 'bg-primary/25 text-ink' : 'text-muted'}`}>{l}</div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-line/70 bg-surface2/50 p-3 text-[11px] text-muted space-y-1">
          <p className="text-ink font-semibold text-xs mb-1">Complexity</p>
          <p>BFS — O(V + E)</p>
          <p>DFS — O(V + E)</p>
          <p>Space — O(V)</p>
        </div>
        <div className="rounded-xl border border-line/70 bg-base/60 p-3 text-[11px] text-muted">
          <p className="text-ink font-semibold text-xs mb-1">Visited order</p>
          <p className="font-mono text-primary">{v.visited.join(' → ') || '—'}</p>
        </div>
      </aside>
    </div>
  )
}
