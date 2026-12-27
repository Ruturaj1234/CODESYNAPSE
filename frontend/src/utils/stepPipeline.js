/**
 * stepPipeline — turns raw tracer steps into replay-ready views.
 * Pure frontend logic; works with both new and legacy saved sessions.
 */

const RE = {
  input:    /(^|[^.\w])(input\s*\(|scanf\s*\(|cin\s*>>|Scanner|BufferedReader)/,
  compare:  /\b(if|elif|while|for)\b|\?|<|>|==|!=|<=|>=/,
  swap:     /^\s*\w+(\.\w+|\[[^\]]+\])?\s*,\s*\w+(\.\w+|\[[^\]]+\])?\s*=\s*\1?\s*,|\bcontiguous\b|\.swap\(/i,
  print:    /\b(print\s*\(|printf\s*\(|cout\s*<<|System\.out\.print)/,
}

export function lineText(code, lineNo) {
  if (!code) return ''
  const lines = code.split('\n')
  const t = (lines[(lineNo || 1) - 1] || '').trim()
  return t.length > 90 ? t.slice(0, 90) + '…' : t
}

export function classifyLine(code, lineNo) {
  const t = lineText(code, lineNo)
  if (!t) return 'other'
  if (RE.input.test(t)) return 'input'
  if (/^\s*\w+\s*(,\s*\w+)+\s*=\s*[^=]*\b\w+\s*(,\s*\w+)+/.test(t) && t.includes(',') && t.includes('=')) {
    // tuple-ish assignment; swap shape like: a, b = b, a  /  arr[i], arr[j] = arr[j], arr[i]
    const [lhs] = t.split('=')
    if ((lhs.match(/,/g) || []).length >= 1) return 'swap-candidate'
  }
  if (RE.print.test(t)) return 'print'
  if (RE.compare.test(t)) return 'compare'
  return 'assign'
}

function varsOf(step) { return step?.locals || {} }

function diffVars(prev, next) {
  const changes = []
  const keys = new Set([...Object.keys(prev || {}), ...Object.keys(next || {})])
  for (const k of keys) {
    if (k.startsWith('_')) continue
    const a = JSON.stringify(prev?.[k]); const b = JSON.stringify(next?.[k])
    if (a !== b) changes.push({ name: k, from: prev?.[k], to: next?.[k], created: a === undefined })
  }
  return changes
}

/** enrich raw steps with kind + changed vars (same-scope diffs) */
export function buildDetail(steps, code) {
  const out = []
  let prevScope = null   // key: depth+func
  for (const s of steps || []) {
    const depth = (s.stack?.length || 1) - 1
    const key = `${depth}:${s.func}`
    const changed = prevScope === key
      ? diffVars(out[out.length - 1]?.__locals || {}, varsOf(s))
      : Object.keys(varsOf(s)).filter(k => !k.startsWith('_'))
          .map(k => ({ name: k, from: undefined, to: varsOf(s)[k], created: true }))
    out.push({
      ...s,
      kind: s.event !== 'line' ? s.event : classifyLine(code, s.line),
      changedVars: s.event === 'line' ? changed : [],
      depth,
      src: lineText(code, s.line),
      __locals: varsOf(s),
    })
    if (s.event === 'line') prevScope = key
  }
  return out
}

/**
 * Smart timeline: keep only meaningful moments.
 * Leaf calls merge with their matching return; plain line steps are kept only
 * when they change variables, read input, evaluate a condition, swap, or print.
 */
export function buildSmart(detail) {
  const keep = []
  const openCalls = []   // indices in `keep` of currently open calls
  for (let i = 0; i < detail.length; i++) {
    const s = detail[i]
    if (s.event === 'call') {
      keep.push({ ...s, callIdx: keep.length })
      openCalls.push(keep.length - 1)
      continue
    }
    if (s.event === 'return') {
      if (openCalls.length) {
        const callIdx = openCalls.pop()
        const callStep = keep[callIdx]
        const hadInner = keep.slice(callIdx + 1).some(k => k.event === 'call' || k.event === 'return')
        if (!hadInner) {
          // leaf: merge call + return into one moment
          keep[callIdx] = { ...callStep, event: 'callreturn', returnVal: s.returnVal,
                            locals: s.locals || callStep.locals }
          continue
        }
        keep.push(s) // structural return (unwinds a frame)
        continue
      }
      keep.push(s)
      continue
    }
    if (['output', 'input', 'exception'].includes(s.event)) { keep.push(s); continue }
    // line step
    const meaningful = s.kind === 'input' || s.kind === 'compare' ||
      s.kind === 'swap-candidate' || s.kind === 'print' ||
      (s.changedVars && s.changedVars.length)
    if (meaningful) keep.push(s)
  }
  return keep
}

/**
 * Structural moments (calls/returns/outputs) can themselves be numerous in
 * deep recursion — collapse repeats per function so the cap always holds.
 */
function dedupeStructural(events, cap) {
  if (events.length <= cap) return events
  const keep = []
  const seenFunc = new Set()
  let outputs = 0, inputs = 0
  for (const s of events) {
    if (s.event === 'output' || s.event === 'input' || s.event === 'exception') {
      keep.push(s)                                 // always meaningful
      if (s.event === 'output') outputs++
      if (s.event === 'input') inputs++
      continue
    }
    if (seenFunc.has(s.func)) continue              // one call/return moment per function
    seenFunc.add(s.func)
    keep.push(s)
  }
  return keep.slice(0, Math.max(cap, outputs + inputs))
}

/* compressSmart — guarantee a small, teachable smart timeline (default cap 25). */
export function compressSmart(smart, cap = 25) {
  if (!smart || smart.length <= cap) return smart || []

  const structural = dedupeStructural(
    smart.filter(s => ['call', 'callreturn', 'return', 'output', 'input', 'exception'].includes(s.event)),
    cap)
  const lines = smart.filter(s => !structural.includes(s))

  // dedupe line steps by (kind, func, line) — repeated iterations collapse
  const seenSig = new Set()
  const deduped = []
  for (const s of lines) {
    const sig = s.event === 'line' ? `${s.kind}:${s.func}:${s.line}` : `${s.event}`
    if (seenSig.has(sig)) continue
    seenSig.add(sig); deduped.push(s)
  }

  // collapse repetitive counter updates (i/j/k/n changing again and again)
  const counterSeen = new Set()
  const nonCounter = []
  for (const s of deduped) {
    const counters = (s.changedVars || []).filter(c => /^[ijkn]$/.test(c.name))
    const others   = (s.changedVars || []).filter(c => !/^[ijkn]$/.test(c.name))
    if (s.event === 'line' && counters.length && !others.length) {
      const key = counters.map(c => c.name).sort().join(',')
      if (counterSeen.has(key)) continue
      counterSeen.add(key)
    }
    nonCounter.push(s)
  }

  let kept = [...structural, ...nonCounter]
  kept.sort((a, b) => (a.stepId ?? 0) - (b.stepId ?? 0))

  if (kept.length <= cap) return kept

  // final trim: always keep every structural moment; fill the rest evenly
  const budget = Math.max(0, cap - structural.length)
  if (budget === 0) return structural.slice(0, cap)
  const pool = kept.filter(s => !structural.includes(s))
  const picked = []
  const stride = pool.length / budget
  for (let i = 0; i < budget; i++) picked.push(pool[Math.floor(i * stride)])
  const merged = [...structural, ...picked.filter(Boolean)]
  merged.sort((a, b) => (a.stepId ?? 0) - (b.stepId ?? 0))
  return merged.slice(0, cap)
}

/** chapters: labelled ranges over the chosen timeline */
export function buildChapters(steps, code) {
  const chapters = []
  let start = 0
  let label = null
  const push = (endIdx) => {
    if (endIdx > start) chapters.push({ label: label || 'Program setup', from: start, to: endIdx - 1 })
  }
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i]
    if ((s.event === 'call' || s.event === 'callreturn') && s.depth <= 1) {
      push(i)
      start = i
      const args = s.callArgs ? Object.values(s.callArgs).map(v => JSON.stringify(v)).join(', ') : ''
      label = `${s.func}(${args})${s.event === 'callreturn' && s.returnVal !== undefined ? ' → ' + JSON.stringify(s.returnVal) : ''}`
      push(i + 1 > steps.length ? steps.length : i + 1) // chapter of length ≥1 anchored at the call
      start = i + 1
    } else if (s.kind === 'compare' && s.depth === 0 && !label) {
      label = label || (s.src ? s.src.slice(0, 34) : 'Main flow')
    }
  }
  push(steps.length)
  // merge micro-chapters (<2 steps) backwards for stability
  return chapters.filter(c => c.to >= c.from)
}

/** one plain-English sentence per step — local template, no AI call */
export function sentenceFor(s) {
  if (!s) return ''
  const args = s.callArgs
    ? Object.entries(s.callArgs).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(', ')
    : ''
  switch (s.event) {
    case 'call':      return `Calls ${s.func}(${args}) — a new stack frame opens.`
    case 'callreturn':return `${s.func}(${args}) returned ${JSON.stringify(s.returnVal)} — its frame opens and closes.`
    case 'return':    return `${s.func} returns ${JSON.stringify(s.returnVal)} — its frame is removed from the stack.`
    case 'output':    return `Prints: ${(s.outputDelta || '').trim()}`
    case 'input':     return `Reads input${s.prompt ? ` (“${s.prompt}”)` : ''} — value: ${JSON.stringify(s.value)}.`
    case 'exception': return `Error: ${s.arg || s.returnVal || 'runtime exception'}`
    default: break
  }
  const ch = (s.changedVars || [])[0]
  if (s.kind === 'swap-candidate' && ch) return `Swaps values — ${ch.name} is now ${JSON.stringify(ch.to)}.`
  if (s.kind === 'compare')              return `Evaluates the condition on line ${s.line}.`
  if (s.kind === 'input')                return `Line ${s.line} prepares to read input.`
  if (s.kind === 'print')                return `Line ${s.line} prints output.`
  if (ch) {
    const fromTxt = ch.created ? 'created' : `changed from ${JSON.stringify(ch.from)}`
    return `${ch.name} ${ch.from === undefined && ch.created ? 'is created with' : 'changes to'} ${JSON.stringify(ch.to)}${ch.created ? '' : ` (${fromTxt})`}.`
  }
  return `Runs line ${s.line} in ${s.func === '<module>' ? 'the main program' : s.func + '()'}.`
}

/** recursion tree from call/return moments; identical calls collapse to one node with a repeat count */
export function buildRecursionTree(steps) {
  const roots = []
  const open = []
  const byKey = new Map()
  let seq = 0
  for (const s of steps || []) {
    if (s.event === 'call' || s.event === 'callreturn') {
      const args = s.callArgs ? Object.values(s.callArgs).map(v => JSON.stringify(v)).join(',') : ''
      const key = `${s.func}(${args})`
      let node = byKey.get(key)
      if (!node) {
        node = { id: seq++, key, func: s.func, args: s.callArgs || {}, count: 0,
                 returnVal: undefined, children: [], collapsed: false, parent: null }
        byKey.set(key, node)
        const parent = open[open.length - 1]?.node
        if (parent) parent.children.push(node)
        else roots.push(node)
      }
      node.count += 1
      if (s.event === 'callreturn') node.returnVal = s.returnVal
      else open.push({ node, func: s.func })
    } else if (s.event === 'return' && open.length) {
      // find matching open frame (top with same func)
      for (let k = open.length - 1; k >= 0; k--) {
        if (open[k].func === s.func) {
          const { node } = open[k]
          node.returnVal = s.returnVal
          open.splice(k)
          break
        }
      }
    }
  }
  return roots
}
