import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Search, ArrowUpDown, Dice5, Eraser, Play, Pause, StepBack, StepForward } from 'lucide-react'
import { useScriptPlayer } from '../../hooks/useScriptPlayer'

const BUBBLE_PSEUDO = [
  'for i in 0..n-1:',
  '  for j in 0..n-i-2:',
  '    if a[j] > a[j+1]:',
  '      swap(a[j], a[j+1])',
  'sorted ✓',
]
const SEARCH_PSEUDO = [
  'for i in 0..n-1:',
  '  if a[i] == target:',
  '    return i',
  'return not found',
]

const HL_COLOR = {
  compare: 'border-amber-400/80 bg-amber-500/25 text-amber-300',
  swap:    'border-pink-400/80   bg-pink-500/25   text-pink-300',
  done:    'border-emerald-400/80 bg-emerald-500/25 text-emerald-300',
  found:   'border-emerald-400/80 bg-emerald-500/25 text-emerald-300',
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms))

export default function ArrayVisualizer() {
  const [arr, setArr]         = useState([5, 3, 8, 1, 9, 2, 7, 4, 6])
  const [inputVal, setInputVal] = useState('')
  const [searchVal, setSearchVal] = useState('')
  const [live, setLive]       = useState(null) // {arr, highlights, msg, pseudo, pseudoLine}
  const player = useScriptPlayer(520)

  const emit = (a, highlights, msg, pseudo, pseudoLine) =>
    ({ arr: [...a], highlights: { ...highlights }, msg, pseudo, pseudoLine })

  /* ── operations build scripts, then hand them to the player ── */

  const insert = () => {
    const v = Number(inputVal)
    if (!inputVal || isNaN(v)) return
    const a = [...arr, v]
    setArr(a); setInputVal('')
    player.load([
      emit(arr, {}, `Array had ${arr.length} elements.`, BUBBLE_PSEUDO, -1),
      emit(a, { [a.length - 1]: 'done' }, `Inserted ${v} at index ${a.length - 1} — O(1) append.`, BUBBLE_PSEUDO, -1),
    ])
  }

  const removeAt = (idx) => {
    const a = arr.filter((_, i) => i !== idx)
    player.load([
      emit(arr, { [idx]: 'swap' }, `Removing index ${idx} (value ${arr[idx]}) — O(n) shift.`, BUBBLE_PSEUDO, -1),
      emit(a, {}, 'Element removed; following elements shifted left.', BUBBLE_PSEUDO, -1),
    ])
    setArr(a)
  }

  const linearSearch = async () => {
    const target = Number(searchVal)
    if (!searchVal || isNaN(target)) return
    const script = [emit(arr, {}, `Searching for ${target} — Linear Search, O(n).`, SEARCH_PSEUDO, 0)]
    let found = -1
    for (let i = 0; i < arr.length; i++) {
      script.push(emit(arr, { [i]: 'compare' }, `Comparing a[${i}] = ${arr[i]} with target ${target}.`, SEARCH_PSEUDO, 1))
      if (arr[i] === target) { found = i; break }
    }
    if (found >= 0) script.push(emit(arr, { [found]: 'found' }, `✅ Found ${target} at index ${found}.`, SEARCH_PSEUDO, 2))
    else script.push(emit(arr, {}, `❌ ${target} is not in the array.`, SEARCH_PSEUDO, 3))
    player.load(script)
    await sleep(0)
  }

  const bubbleSort = () => {
    const a = [...arr]
    const script = [emit(a, {}, 'Bubble Sort — O(n²) comparisons.', BUBBLE_PSEUDO, 0)]
    for (let i = 0; i < a.length - 1; i++) {
      for (let j = 0; j < a.length - 1 - i; j++) {
        script.push(emit(a, { [j]: 'compare', [j + 1]: 'compare' }, `Pass ${i + 1}: compare a[${j}]=${a[j]} and a[${j + 1}]=${a[j + 1]}.`, BUBBLE_PSEUDO, 1))
        if (a[j] > a[j + 1]) {
          ;[a[j], a[j + 1]] = [a[j + 1], a[j]]
          script.push(emit(a, { [j]: 'swap', [j + 1]: 'swap' }, `Swap → ${a[j]} and ${a[j + 1]} exchange places.`, BUBBLE_PSEUDO, 3))
        }
      }
      script.push(emit(a, { [a.length - 1 - i]: 'done' }, `Largest of this pass locked at index ${a.length - 1 - i}.`, BUBBLE_PSEUDO, 1))
    }
    script.push(emit(a, {}, '✅ Array fully sorted.', BUBBLE_PSEUDO, 4))
    setArr(a)
    player.load(script)
  }

  const randomize = () => {
    const a = Array.from({ length: 8 }, () => Math.floor(Math.random() * 90) + 5)
    setArr(a)
    player.load([emit(a, {}, 'Fresh random data loaded.', BUBBLE_PSEUDO, -1)])
  }
  const clearAll = () => { setArr([]); player.load([]) }

  // displayed state = live scripted state during playback, else resting arr
  const view = player.cur ?? { arr, highlights: {}, msg: '', pseudo: null, pseudoLine: -1 }
  const nums = view.arr.map(v => (typeof v === 'number' ? v : String(v).length))
  const max = Math.max(...nums, 1)

  return (
    <div className="flex flex-col lg:flex-row h-full">
      {/* stage */}
      <div className="flex-1 min-w-0 flex flex-col p-4 gap-3">
        {/* controls */}
        <div className="flex flex-wrap gap-2 items-center">
          <input type="number" placeholder="Value" value={inputVal} onChange={e => setInputVal(e.target.value)}
            className="input-field py-1.5 px-3 w-24 text-sm" />
          <button onClick={insert} className="btn-primary py-1.5 px-3 text-sm flex items-center gap-1"><Plus size={13} /> Insert</button>

          <input type="number" placeholder="Search" value={searchVal} onChange={e => setSearchVal(e.target.value)}
            className="input-field py-1.5 px-3 w-24 text-sm" />
          <button onClick={linearSearch} className="btn-secondary py-1.5 px-3 text-sm flex items-center gap-1"><Search size={13} /> Search</button>
          <button onClick={bubbleSort} className="btn-secondary py-1.5 px-3 text-sm flex items-center gap-1"><ArrowUpDown size={13} /> Bubble Sort</button>
          <div className="ml-auto flex gap-2">
            <button onClick={randomize} className="btn-ghost py-1.5 px-3 text-sm flex items-center gap-1"><Dice5 size={13} /> Random</button>
            <button onClick={clearAll} className="btn-ghost py-1.5 px-3 text-sm flex items-center gap-1 text-red-400"><Eraser size={13} /> Clear</button>
          </div>
        </div>

        {/* step message */}
        {view.msg && (
          <motion.div key={view.msg} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
            className="text-sm text-ink bg-surface2/60 border border-line rounded-xl px-4 py-2">
            {view.msg}
          </motion.div>
        )}

        {/* bars */}
        <div className="flex-1 min-h-0 flex items-end justify-center gap-2 bg-base/60 border border-line/60 rounded-2xl p-4">
          {view.arr.length === 0 ? (
            <p className="text-muted italic text-sm self-center">Array is empty — insert values or hit Random.</p>
          ) : (
            <AnimatePresence mode="popLayout">
              {view.arr.map((v, i) => {
                const hl = view.highlights[i]
                return (
                  <motion.div key={`${i}-${v}`} layout
                    initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -26 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 26 }}
                    className="flex flex-col items-center justify-end h-full min-w-[34px] flex-1 max-w-[64px] cursor-pointer group"
                    onClick={() => removeAt(i)} title="Click to remove">
                    <span className="text-[11px] font-mono text-ink mb-1">{v}</span>
                    <motion.div layout
                      className={`w-full rounded-t-lg border-t-2 transition-colors duration-200
                        ${hl ? HL_COLOR[hl] : 'border-primary/60 bg-primary/20 group-hover:border-primary'}`}
                      style={{ height: `${Math.max(12, (nums[i] / max) * 92)}%` }} />
                    <span className="text-[10px] text-muted mt-1 font-mono">{i}</span>
                  </motion.div>
                )
              })}
            </AnimatePresence>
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
          <span className="text-xs text-muted ml-2">
            {player.steps.length ? `step ${player.idx + 1}/${player.steps.length}` : 'idle'}
          </span>
          <input type="range" min={150} max={1400} step={50} value={player.speed}
            onChange={e => player.setSpeed(Number(e.target.value))} className="w-24 h-1 accent-primary ml-2" />
        </div>
      </div>

      {/* pseudocode side panel */}
      <aside className="lg:w-72 shrink-0 border-t lg:border-t-0 lg:border-l border-line/70 p-4 flex flex-col gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted font-semibold mb-2">Pseudocode</p>
          <div className="rounded-xl border border-line/70 bg-base/60 p-3 font-mono text-[11px] space-y-1">
            {(view.pseudo || BUBBLE_PSEUDO).map((l, i) => (
              <div key={i} className={`px-2 py-0.5 rounded transition-colors duration-200
                ${i === view.pseudoLine ? 'bg-primary/25 text-ink' : 'text-muted'}`}>{l}</div>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-line/70 bg-surface2/50 p-3 text-[11px] text-muted space-y-1">
          <p className="text-ink font-semibold text-xs mb-1">Complexity</p>
          <p>Access / update — O(1)</p>
          <p>Insert / delete — O(n)</p>
          <p>Linear search — O(n)</p>
          <p>Bubble sort — O(n²)</p>
        </div>
        <div className="flex flex-wrap gap-3 text-[11px] text-muted">
          <span className="flex items-center gap-1"><i className="w-3 h-3 rounded bg-amber-400/40 border border-amber-400/60 inline-block" />compare</span>
          <span className="flex items-center gap-1"><i className="w-3 h-3 rounded bg-pink-400/40 border border-pink-400/60 inline-block" />swap</span>
          <span className="flex items-center gap-1"><i className="w-3 h-3 rounded bg-emerald-400/40 border border-emerald-400/60 inline-block" />done / found</span>
        </div>
      </aside>
    </div>
  )
}
