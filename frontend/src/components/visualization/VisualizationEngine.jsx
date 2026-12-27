import React, { useMemo, useState, useEffect, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Play, Pause, RotateCcw, StepBack, StepForward, SkipForward,
  ArrowRightCircle, ArrowUpCircle, Sparkles, Sigma, GitBranch, Rows3,
} from 'lucide-react'
import {
  buildDetail, buildSmart, buildChapters, buildRecursionTree, sentenceFor, compressSmart,
} from '../../utils/stepPipeline'

const REDUCED = typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const D = REDUCED ? 0 : 0.32

const VAR_PALETTE = [
  'border-violet-400/50 bg-violet-500/10 text-violet-300',
  'border-cyan-400/50 bg-cyan-500/10 text-cyan-300',
  'border-fuchsia-400/50 bg-fuchsia-500/10 text-fuchsia-300',
  'border-amber-400/50 bg-amber-500/10 text-amber-300',
  'border-emerald-400/50 bg-emerald-500/10 text-emerald-300',
  'border-rose-400/50 bg-rose-500/10 text-rose-300',
]
const varColor = (n) => { let h = 0; for (let i = 0; i < n.length; i++) h = n.charCodeAt(i) + ((h << 5) - h); return VAR_PALETTE[Math.abs(h) % VAR_PALETTE.length] }

const fmt = (v) => {
  if (v === null || v === undefined) return 'None'
  if (typeof v === 'string') return `"${v}"`
  if (Array.isArray(v)) return v.length <= 6 ? `[${v.map(fmt).join(', ')}]` : `[${v.slice(0, 5).map(fmt).join(', ')}, …]`
  if (typeof v === 'object') return JSON.stringify(v).slice(0, 48)
  return String(v)
}

export default function VisualizationEngine({ steps = [], code = '', output = '', error = null, onStepChange }) {
  const [mode, setMode]       = useState('smart')   // smart | detail
  const [idx, setIdx]         = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed]     = useState(550)
  const [chapter, setChapter] = useState(-1)
  const [stageTab, setStageTab] = useState('cards') // cards | tree
  const seenOutput = useRef('')

  const detail  = useMemo(() => buildDetail(steps, code), [steps, code])
  const smart   = useMemo(() => compressSmart(buildSmart(detail), 25), [detail])
  const timeline = mode === 'smart' ? smart : detail
  const chapters = useMemo(() => buildChapters(timeline, code), [timeline, code])
  const tree     = useMemo(() => buildRecursionTree(smart), [smart])

  useEffect(() => { setIdx(0); setPlaying(false); setChapter(-1); seenOutput.current = '' }, [timeline])

  useEffect(() => {
    if (!playing) return
    if (idx >= timeline.length - 1) { setPlaying(false); return }
    const t = setTimeout(() => setIdx(i => i + 1), speed)
    return () => clearTimeout(t)
  }, [playing, idx, speed, timeline.length])

  const cur = timeline[idx] || null
  useEffect(() => { onStepChange && cur && onStepChange(cur) }, [idx]) // eslint-disable-line

  const jump = useCallback((i) => setIdx(Math.max(0, Math.min(i, timeline.length - 1))), [timeline.length])

  const skipLoop = useCallback(() => {
    // advance to the start of the next chapter (loop iterations live inside chapters)
    const c = chapters.find(ch => ch.from > idx)
    if (c) { setIdx(c.from); setChapter(chapters.indexOf(c)) } else jump(timeline.length - 1)
  }, [chapters, idx, jump, timeline.length])

  const stepOver = useCallback(() => {
    const d = cur?.depth ?? 0
    for (let i = idx + 1; i < timeline.length; i++) {
      if ((timeline[i].depth ?? 0) <= d) { setIdx(i); return }
    }
    jump(timeline.length - 1)
  }, [cur, idx, timeline, jump])

  const stepOut = useCallback(() => {
    const d = cur?.depth ?? 0
    for (let i = idx + 1; i < timeline.length; i++) {
      if ((timeline[i].depth ?? 0) < d) { setIdx(i); return }
    }
    jump(timeline.length - 1)
  }, [cur, idx, timeline, jump])

  if (!timeline.length) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4 text-center p-8">
        <div className="w-20 h-20 rounded-2xl bg-primary/10 border border-primary/25 flex items-center justify-center aurora-glow">
          <Play size={30} className="text-primary ml-1" />
        </div>
        <div>
          <h3 className="text-lg font-semibold text-ink mb-1">Ready to Visualize</h3>
          <p className="text-muted text-sm max-w-xs">
            Run your Python program to see smart, step-by-step animation — variables, calls, loops and output.
          </p>
        </div>
        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/25 rounded-xl text-left max-w-md">
            <p className="text-red-400 text-xs font-mono whitespace-pre-wrap">{error}</p>
          </div>
        )}
      </div>
    )
  }

  const streamText = (() => {
    // stream output progressively: cumulative text known at this moment
    const upto = timeline.slice(0, idx + 1)
    let best = ''
    for (let i = upto.length - 1; i >= 0; i--) { if (upto[i].output) { best = upto[i].output; break } }
    return best
  })()

  const activeChapter = chapters.find(c => idx >= c.from && idx <= c.to)

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* header: mode + chapters + advanced stepping */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-line/70 flex-wrap shrink-0">
        <div className="flex rounded-lg overflow-hidden border border-line text-[11px]">
          {['smart · ≤25', 'detail'].map(m => (
            <button key={m} onClick={() => setMode(m)}
              className={`px-2.5 py-1 font-semibold capitalize transition-all
                ${mode === m ? 'bg-primary text-white' : 'text-muted hover:text-ink bg-surface2/60'}`}>
              {m}
            </button>
          ))}
        </div>

        <select
          value={chapter === -1 ? (activeChapter ? chapters.indexOf(activeChapter) : -1) : chapter}
          onChange={e => { const c = Number(e.target.value); setChapter(c); if (chapters[c]) jump(chapters[c].from) }}
          className="bg-surface2/70 border border-line rounded-lg text-[11px] text-ink px-2 py-1 outline-none max-w-[190px] truncate"
        >
          {chapters.length === 0 && <option value={-1}>Single chapter</option>}
          {chapters.map((c, i) => <option key={i} value={i}>{c.label}</option>)}
        </select>

        <div className="ml-auto flex items-center gap-1.5">
          <MiniBtn onClick={skipLoop} title="Skip loop / chapter"><SkipForward size={13} /></MiniBtn>
          <MiniBtn onClick={stepOver} title="Step over"><ArrowRightCircle size={13} /></MiniBtn>
          <MiniBtn onClick={stepOut}  title="Step out"><ArrowUpCircle size={13} /></MiniBtn>
          <span className="text-[11px] text-muted ml-1">
            {idx + 1}/{timeline.length}
          </span>
          <input type="range" min={100} max={2000} step={100} value={2150 - speed}
            onChange={e => setSpeed(2150 - Number(e.target.value))} className="w-16 h-1 accent-primary" />
        </div>
      </div>

      {/* sentence banner */}
      <div className="px-3 py-2 shrink-0">
        <motion.div key={idx} initial={{ opacity: 0, y: -3 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: D }}
          className="flex items-center gap-2 bg-surface2/60 border border-line rounded-xl px-3 py-2 text-[13px] text-ink">
          <Sparkles size={13} className="text-primary shrink-0" />
          <span className="leading-snug">{sentenceFor(cur)}</span>
        </motion.div>
      </div>

      {/* main stage */}
      <div className="flex-1 min-h-0 flex gap-2 px-3 pb-2">
        <div className="flex-1 min-w-0 flex flex-col border border-line/70 rounded-2xl bg-surface/60 overflow-hidden">
          <div className="panel-head justify-between">
            <div className="flex gap-1">
              {[['cards', 'Variables', Rows3], ['tree', 'Recursion', GitBranch]].map(([k, label, Icon]) => (
                <button key={k} onClick={() => setStageTab(k)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg normal-case tracking-normal text-[11px] font-semibold transition-all
                    ${stageTab === k ? 'bg-primary/20 text-primary' : 'text-muted hover:text-ink'}`}>
                  <Icon size={12} /> {label}
                </button>
              ))}
            </div>
            {cur?.kind === 'swap-candidate' && <span className="badge bg-pink-500/15 text-pink-400 normal-case">swap</span>}
            {cur?.kind === 'compare' && <span className="badge bg-amber-500/15 text-amber-400 normal-case">comparison</span>}
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            {stageTab === 'cards'
              ? <CardsAndBars step={cur} prev={timeline[idx - 1]} />
              : <RecursionTree roots={tree} />}
          </div>
        </div>

        {/* right column: stack + output stream */}
        <div className="w-[38%] min-w-[210px] flex flex-col gap-2">
          <div className="flex-1 min-h-0 border border-line/70 rounded-2xl bg-surface/60 overflow-hidden flex flex-col">
            <div className="panel-head">Call stack</div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              <StackView step={cur} />
            </div>
          </div>
          <div className="h-[34%] min-h-[90px] border border-line/70 rounded-2xl bg-surface/60 overflow-hidden flex flex-col">
            <div className="panel-head">Output so far</div>
            <div className="flex-1 overflow-y-auto p-2 font-mono text-[11px] text-emerald-400 whitespace-pre-wrap leading-relaxed">
              {streamText || <span className="text-muted italic">— nothing printed yet —</span>}
            </div>
          </div>
        </div>
      </div>

      {/* timeline (markers span full bar) */}
      <div className="px-3 py-2 shrink-0">
        <TimelineBar steps={timeline} idx={idx} onSeek={jump} />
      </div>

      {/* playback controls */}
      <div className="px-3 pb-3 pt-1 shrink-0">
        <div className="flex items-center justify-center gap-2">
          <MiniBtn onClick={() => { setIdx(0); setPlaying(false) }} disabled={idx === 0} title="Reset"><RotateCcw size={13} /></MiniBtn>
          <MiniBtn onClick={() => jump(idx - 1)} disabled={idx === 0}><StepBack size={15} /></MiniBtn>
          <motion.button whileTap={{ scale: 0.93 }} onClick={() => { if (idx >= timeline.length - 1) setIdx(0); setPlaying(p => !p) }}
            className={`w-10 h-10 rounded-xl flex items-center justify-center text-white transition-all shadow-lg
              ${playing ? 'bg-amber-500 hover:bg-amber-400' : 'bg-gradient-to-r from-primary to-accent hover:brightness-110'}`}>
            {playing ? <Pause size={17} /> : <Play size={17} className="ml-0.5" />}
          </motion.button>
          <MiniBtn onClick={() => jump(idx + 1)} disabled={idx >= timeline.length - 1}><StepForward size={15} /></MiniBtn>
          <MiniBtn onClick={() => jump(timeline.length - 1)} disabled={idx >= timeline.length - 1} title="Jump to end"><SkipForward size={13} /></MiniBtn>
        </div>
      </div>
    </div>
  )
}

/* ── small controls ────────────────────────────────────────────────────── */
function MiniBtn({ onClick, disabled, title, children }) {
  return (
    <motion.button whileTap={disabled ? {} : { scale: 0.9 }} onClick={onClick} disabled={disabled} title={title}
      className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:text-ink bg-surface2/60
                 border border-line/70 transition-all disabled:opacity-30 disabled:cursor-not-allowed">
      {children}
    </motion.button>
  )
}

/* ── variables + array bars ────────────────────────────────────────────── */
function CardsAndBars({ step, prev }) {
  const locals = step?.locals || {}
  const entries = Object.entries(locals).filter(([k]) => !k.startsWith('_'))
  const lists = entries.filter(([, v]) => Array.isArray(v) && v.length <= 14)
  const scalars = entries.filter(([, v]) => !Array.isArray(v))

  return (
    <div className="space-y-4">
      <AnimatePresence mode="popLayout">
        {scalars.map(([name, value]) => {
          const prevV = prev?.locals?.[name]
          const isNew = !(name in (prev?.locals || {}))
          const changed = !isNew && JSON.stringify(prevV) !== JSON.stringify(value)
          return (
            <motion.div key={name} layout initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.7 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              className={`relative rounded-xl border-2 p-3 font-mono text-xs overflow-hidden ${varColor(name)}
                ${isNew ? 'ring-2 ring-emerald-400/70' : changed ? 'ring-2 ring-amber-400/70' : ''}`}>
              <div className="font-bold text-[11px] mb-1 opacity-70">{name}</div>
              {changed && <div className="text-[10px] opacity-50 line-through mb-0.5 truncate">{fmt(prevV)}</div>}
              <div className="font-bold text-sm truncate" title={fmt(value)}>{fmt(value)}</div>
            </motion.div>
          )
        })}
      </AnimatePresence>

      {lists.map(([name, arr]) => (
        <div key={name}>
          <div className="flex items-center gap-2 mb-1.5">
            <Sigma size={12} className="text-primary" />
            <span className="text-[11px] font-mono text-ink">{name} <span className="text-muted">len {arr.length}</span></span>
          </div>
          <ArrayBars name={name} arr={arr} highlightSwap={step?.kind === 'swap-candidate'}
                     changedNames={(step?.changedVars || []).map(c => c.name)} />
        </div>
      ))}

      {entries.length === 0 && <p className="text-muted text-xs italic text-center py-6">No variables in scope yet</p>}
    </div>
  )
}

function ArrayBars({ name, arr, highlightSwap, changedNames }) {
  const nums = arr.map(v => typeof v === 'number' ? v : String(v).length)
  const max = Math.max(...nums, 1)
  const swapping = highlightSwap && changedNames.includes(name)
  return (
    <div className="flex items-end gap-1.5 bg-base/60 border border-line/60 rounded-xl p-2.5 h-40">
      <AnimatePresence mode="popLayout">
        {arr.map((v, i) => (
          <motion.div key={`${name}-${i}-${v}`} layout
            initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            className="flex-1 flex flex-col items-center justify-end h-full min-w-[26px]"
            title={`${name}[${i}] = ${fmt(v)}`}>
            <span className="text-[10px] font-mono text-ink truncate max-w-full">{typeof v === 'number' ? v : String(v).slice(0, 3)}</span>
            <motion.div layout
              className={`w-full rounded-t-md border-t-2 transition-colors duration-200
                ${swapping ? 'border-pink-400 bg-pink-500/40' : 'border-primary/70 bg-primary/25'}`}
              style={{ height: `${Math.max(10, (nums[i] / max) * 100)}%` }} />
            <span className="text-[9px] text-muted">{i}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

/* ── stack frames with live line + args + return value ─────────────────── */
function StackView({ step }) {
  const frames = step?.stack?.length ? step.stack : [{ func: '<module>', cur: step?.line || 0 }]
  return (
    <AnimatePresence mode="popLayout">
      {[...frames].reverse().map((f, i) => {
        const isTop = i === 0
        const args = f.args ? Object.entries(f.args) : null
        return (
          <motion.div key={`${f.func}-${i}`} layout
            initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -14 }}
            transition={{ duration: D, delay: i * 0.02 }}
            className={`rounded-xl border px-3 py-2 font-mono text-[11px]
              ${isTop ? 'border-primary/50 bg-primary/15 text-primary' : 'border-line/60 bg-surface2/50 text-muted'}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold">{f.func === '<module>' ? 'main program' : `${f.func}()`}</span>
              <span className="opacity-70">line {f.cur ?? f.line ?? 0}</span>
            </div>
            {args && args.length > 0 && (
              <div className="text-[10px] opacity-80 mt-0.5 truncate">
                {args.map(([k, v]) => `${k}=${fmt(v)}`).join(' ')}
              </div>
            )}
          </motion.div>
        )
      })}
    </AnimatePresence>
  )
}

/* ── recursion tree: shared colors for repeat calls, zoom + collapse ────── */
function RecursionTree({ roots }) {
  const [zoom, setZoom] = useState(1)
  if (!roots.length) return <p className="text-muted text-xs italic text-center py-6">No function calls in this run</p>
  const palette = ['text-violet-400', 'text-cyan-400', 'text-amber-400', 'text-emerald-400', 'text-rose-400', 'text-fuchsia-400']
  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-1.5 mb-2">
        {[['−', () => setZoom(z => Math.max(0.6, z - 0.15))], ['+', () => setZoom(z => Math.min(1.8, z + 0.15))], ['⟲', () => setZoom(1)]].map(([l, fn]) => (
          <button key={l} onClick={fn} className="w-6 h-6 rounded-md border border-line text-muted hover:text-ink text-xs">{l}</button>
        ))}
        <span className="text-[10px] text-muted ml-1">zoom {Math.round(zoom * 100)}%</span>
      </div>
      <div className="flex-1 overflow-auto">
        <div style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }} className="inline-block min-w-full">
          <TreeNodes nodes={roots} palette={palette} />
        </div>
      </div>
    </div>
  )
}

function TreeNodes({ nodes, palette, depth = 0 }) {
  return (
    <div className="space-y-1.5" style={{ marginLeft: depth ? 18 : 0 }}>
      {nodes.map((n) => (
        <TreeNode key={n.key} node={n} palette={palette} depth={depth} />
      ))}
    </div>
  )
}

function TreeNode({ node, palette, depth }) {
  const [open, setOpen] = useState(true)
  let h = 0; for (const c of node.key) h = c.charCodeAt(0) + ((h << 5) - h)
  const color = palette[Math.abs(h) % palette.length]
  const hasKids = node.children.length > 0
  return (
    <div className="border-l border-line/60 pl-3">
      <div className="flex items-center gap-2">
        {hasKids ? (
          <button onClick={() => setOpen(o => !o)} className="text-muted hover:text-ink text-[10px] w-4">{open ? '▾' : '▸'}</button>
        ) : <span className="w-4" />}
        <span className={`font-mono text-[11px] ${color}`}>
          {node.func}
          {node.args && Object.keys(node.args).length ? `(${Object.values(node.args).map(v => JSON.stringify(v)).join(', ')})` : '()'}
        </span>
        {node.returnVal !== undefined && (
          <span className="text-[10px] text-emerald-400 font-mono">→ {JSON.stringify(node.returnVal)}</span>
        )}
        {node.count > 1 && <span className="badge bg-primary/15 text-primary text-[9px]">×{node.count}</span>}
      </div>
      {open && hasKids && <TreeNodes nodes={node.children} palette={palette} depth={depth + 1} />}
    </div>
  )
}

/* ── timeline with full-span markers ────────────────────────────────────── */
function TimelineBar({ steps, idx, onSeek }) {
  const ref = useRef(null)
  const n = steps.length
  const pct = n > 1 ? (idx / (n - 1)) * 100 : 100
  const EVENT_COLOR = { call: '#22D3EE', callreturn: '#8B5CF6', return: '#a855f7', output: '#34d399', input: '#f59e0b', exception: '#f87171' }
  const click = (e) => {
    const r = ref.current.getBoundingClientRect()
    onSeek(Math.round(((e.clientX - r.left) / r.width) * (n - 1)))
  }
  return (
    <div className="space-y-1">
      <div ref={ref} onClick={click} className="relative h-2.5 bg-surface2/70 rounded-full cursor-pointer border border-line/60">
        <motion.div className="absolute left-0 top-0 h-full rounded-full bg-gradient-to-r from-primary to-accent"
          style={{ width: `${pct}%` }} transition={{ duration: REDUCED ? 0 : 0.12 }} />
        {steps.map((s, i) => {
          if (!(s.event in EVENT_COLOR)) return null
          const left = n > 1 ? (i / (n - 1)) * 100 : 50
          return <div key={i} className="absolute top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full pointer-events-none"
            style={{ left: `calc(${left}% - 3px)`, background: EVENT_COLOR[s.event] }} />
        })}
        <div className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-surface border-2 border-primary shadow aurora-glow pointer-events-none"
          style={{ left: `calc(${pct}% - 7px)` }} />
      </div>
      <div className="flex justify-between text-[10px] text-muted">
        <span>start</span><span>step {idx + 1} / {n}</span><span>end</span>
      </div>
    </div>
  )
}
