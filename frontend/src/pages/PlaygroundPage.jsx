import React, { useState, useCallback, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Play, RotateCcw, ChevronDown, Terminal, Bot, Bookmark, BookmarkCheck,
  Loader2, AlertCircle, CheckCircle2, Keyboard, Info, ChevronLeft, ChevronRight,
} from 'lucide-react'
import PageLayout from '../components/layout/PageLayout'
import CodeEditor from '../components/editor/CodeEditor'
import VisualizationEngine from '../components/visualization/VisualizationEngine'
import AiTutorPanel from '../components/ai/AiTutorPanel'
import { runCode, saveVisualization } from '../services/api'
import toast from 'react-hot-toast'

const LANGUAGES = [
  { value: 'python', label: 'Python 3.11', emoji: '🐍' },
  { value: 'c',      label: 'C (GCC)',     emoji: '⚙️' },
  { value: 'cpp',    label: 'C++ (G++)',   emoji: '🔧' },
  { value: 'java',   label: 'Java 17',     emoji: '☕' },
]

const SAMPLE_PROGRAMS = {
  python: `# Fibonacci with recursion visualization
def fibonacci(n):
    if n <= 1:
        return n
    return fibonacci(n - 1) + fibonacci(n - 2)

result = fibonacci(7)
print(f"fibonacci(7) = {result}")

# Bubble sort
arr = [64, 34, 25, 12, 22, 11, 90]
n = len(arr)
for i in range(n - 1):
    for j in range(n - i - 1):
        if arr[j] > arr[j + 1]:
            arr[j], arr[j + 1] = arr[j + 1], arr[j]
print(f"Sorted: {arr}")`,
  c: `#include <stdio.h>
int factorial(int n) {
    if (n <= 1) return 1;
    return n * factorial(n - 1);
}
int main() {
    for (int i = 1; i <= 10; i++)
        printf("factorial(%d) = %d\\n", i, factorial(i));
    return 0;
}`,
  cpp: `#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;
int main() {
    vector<int> v = {5, 2, 8, 1, 9, 3};
    sort(v.begin(), v.end());
    cout << "Sorted: ";
    for (int x : v) cout << x << " ";
    cout << endl;
    return 0;
}`,
  java: `public class Solution {
    static int fibonacci(int n) {
        if (n <= 1) return n;
        return fibonacci(n - 1) + fibonacci(n - 2);
    }
    public static void main(String[] args) {
        for (int i = 0; i <= 10; i++)
            System.out.println("fib(" + i + ") = " + fibonacci(i));
    }
}`,
}

/** Does this program read stdin? Returns list of input prompt labels. */
function detectInputs(code, language) {
  if (!code) return []
  const labels = []
  if (language === 'python') {
    const re = /input\s*\(\s*(?:"([^"]*)"|'([^']*)')?\s*\)/g
    let m; let guard = 0
    while ((m = re.exec(code)) && guard++ < 8) labels.push(m[1] ?? m[2] ?? `input ${labels.length + 1}`)
  } else if (language === 'c') {
    const hits = (code.match(/scanf\s*\(/g) || []).length
    for (let i = 0; i < Math.min(hits, 8); i++) labels.push(`scanf ${i + 1}`)
  } else if (language === 'cpp') {
    const hits = (code.match(/cin\s*>>/g) || []).length
    for (let i = 0; i < Math.min(hits, 8); i++) labels.push(`cin ${i + 1}`)
  } else if (language === 'java') {
    if (/Scanner|BufferedReader/.test(code)) labels.push('Java input')
  }
  return labels
}

export default function PlaygroundPage() {
  const [language, setLanguage] = useState('python')
  const [code, setCode] = useState(SAMPLE_PROGRAMS.python)
  const [stdin, setStdin] = useState('')
  const [output, setOutput] = useState('')
  const [error, setError] = useState(null)
  const [steps, setSteps] = useState([])
  const [running, setRunning] = useState(false)
  const [currentLine, setCurrentLine] = useState(null)
  const [showAI, setShowAI] = useState(false)
  const [showInput, setShowInput] = useState(false)
  const [inputDismissed, setInputDismissed] = useState(false)
  const [showOutput, setShowOutput] = useState(true)
  const [execNote, setExecNote] = useState(null)
  const [saving, setSaving] = useState(false)
  const [saveModal, setSaveModal] = useState(false)
  const [saveTitle, setSaveTitle] = useState('')

  // resizable split between editor and visualization
  const [editorPct, setEditorPct] = useState(40)
  const dragRef = useRef(null)

  const inputLabels = detectInputs(code, language)
  const inputNeeded = inputLabels.length > 0

  useEffect(() => {
    // auto-open the input drawer when the program needs stdin (unless dismissed)
    if (inputNeeded && !inputDismissed) setShowInput(true)
    if (!inputNeeded) setShowInput(false)
  }, [inputNeeded, inputDismissed])

  // replay a saved session (kept compatible with old snapshots)
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('replay_viz')
      if (!raw) return
      sessionStorage.removeItem('replay_viz')
      const v = JSON.parse(raw)
      setCode(v.code || '')
      setLanguage(v.language || 'python')
      setStdin(v.stdin || '')
      setOutput(v.output || '')
      setError(v.error || null)
      setSteps(Array.isArray(v.steps) ? v.steps : [])
      toast('Replaying saved visualization', { icon: '▶️' })
    } catch {}
  }, [])

  const startDrag = useCallback((e) => {
    dragRef.current = { x: e.clientX, pct: editorPct }
    const move = (ev) => {
      const d = dragRef.current
      if (!d) return
      const dx = ev.clientX - d.x
      const container = document.getElementById('pg-split')
      const w = container?.getBoundingClientRect().width || 1000
      setEditorPct(Math.max(22, Math.min(68, d.pct + (dx / w) * 100)))
    }
    const up = () => { dragRef.current = null; window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up) }
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up)
  }, [editorPct])

  const handleLanguageChange = (lang) => {
    setLanguage(lang); setCode(SAMPLE_PROGRAMS[lang])
    setSteps([]); setOutput(''); setError(null); setCurrentLine(null); setInputDismissed(false)
  }

  const handleRun = async () => {
    if (!code.trim()) { toast.error('Write some code first!'); return }
    setRunning(true); setOutput(''); setError(null); setSteps([]); setCurrentLine(null); setExecNote(null)
    try {
      const result = await runCode(language, code, stdin)
      const err = result.error || null
      let friendly = err
      if (err && err.includes('INPUT_EXHAUSTED')) {
        friendly = 'Your program asked for more input than provided — add more input lines and run again.'
        setShowInput(true); setInputDismissed(false)
      }
      setOutput(result.output || '')
      setError(friendly)
      setSteps(result.steps || [])
      setExecNote(result.note || null)
      if (friendly) toast.error('Execution error — check output', { duration: 3500 })
      else toast.success(result.steps?.length ? `${result.steps.length} steps recorded` : 'Executed successfully')
    } catch (e) {
      const msg = e.response?.data?.detail || 'Execution failed. Is the backend running?'
      setError(msg); toast.error(msg)
    } finally { setRunning(false) }
  }

  const handleReset = () => {
    setCode(SAMPLE_PROGRAMS[language]); setOutput(''); setError(null); setSteps([]); setCurrentLine(null)
    toast('Code reset to sample', { icon: '🔄' })
  }

  const handleSaveClick = () => {
    if (!output && !steps.length) { toast.error('Run the program first before saving'); return }
    setSaveTitle(`${language} program – ${new Date().toLocaleDateString()}`)
    setSaveModal(true)
  }

  const handleSaveConfirm = async () => {
    if (!saveTitle.trim()) { toast.error('Enter a title'); return }
    setSaving(true)
    try {
      await saveVisualization({ title: saveTitle, language, code, stdin, output, steps, error })
      toast.success('Visualization saved!'); setSaveModal(false)
    } catch (e) { toast.error(e.response?.data?.detail || 'Save failed') }
    finally { setSaving(false) }
  }

  const handleStepChange = useCallback((s) => setCurrentLine(s?.line || null), [])

  return (
    <PageLayout fullScreen>
      <div className="flex flex-col h-full">
        {/* toolbar */}
        <div className="flex items-center gap-2.5 px-4 py-2 border-b border-line/70 bg-surface shrink-0 flex-wrap">
          <div className="relative">
            <select value={language} onChange={e => handleLanguageChange(e.target.value)}
              className="appearance-none bg-surface2/70 border border-line rounded-xl pl-3 pr-8 py-2 text-sm text-ink outline-none focus:border-primary cursor-pointer">
              {LANGUAGES.map(l => <option key={l.value} value={l.value}>{l.emoji} {l.label}</option>)}
            </select>
            <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
          </div>

          <div className="w-px h-6 bg-line/70" />

          <motion.button onClick={handleRun} disabled={running} whileTap={{ scale: 0.95 }}
            className="flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-emerald-400 disabled:opacity-50
                       text-white font-medium px-4 py-2 rounded-xl text-sm transition-all shadow-lg shadow-emerald-600/25">
            {running ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} className="fill-white" />}
            {running ? 'Running…' : 'Run'}
          </motion.button>

          <button onClick={handleReset} className="btn-ghost py-2 px-3 text-sm flex items-center gap-1.5">
            <RotateCcw size={13} /> Reset
          </button>

          <button onClick={() => { setShowInput(v => !v); setInputDismissed(true) }}
            className={`btn-ghost py-2 px-3 text-sm flex items-center gap-1.5 ${showInput ? 'text-primary' : ''}`}>
            <Keyboard size={13} /> Input{inputNeeded ? ` (${inputLabels.length})` : ''}
          </button>

          <button onClick={handleSaveClick} className="btn-ghost py-2 px-3 text-sm flex items-center gap-1.5 text-primary">
            <Bookmark size={13} /> Save
          </button>

          <div className="ml-auto flex items-center gap-2">
            {error && <AlertCircle size={15} className="text-red-400" />}
            {!error && output && !running && <CheckCircle2 size={15} className="text-emerald-400" />}
            <button onClick={() => setShowAI(v => !v)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all border
                ${showAI ? 'bg-primary/20 border-primary/50 text-primary' : 'bg-surface2/60 border-line text-muted hover:text-ink'}`}>
              <Bot size={14} /> AI Tutor
            </button>
          </div>
        </div>

        {/* input drawer */}
        <AnimatePresence>
          {showInput && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              className="border-b border-line/70 bg-surface overflow-hidden shrink-0">
              <div className="px-4 py-3">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs text-muted flex items-center gap-1.5">
                    <Keyboard size={13} className="text-primary" /> Program input — one value per line
                  </label>
                  <button onClick={() => { setShowInput(false); setInputDismissed(true) }}
                    className="text-muted hover:text-ink text-xs">hide</button>
                </div>
                {inputLabels.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {inputLabels.map((l, i) => (
                      <span key={i} className="badge bg-primary/10 border border-primary/25 text-primary text-[10px]">{l}</span>
                    ))}
                  </div>
                )}
                <textarea value={stdin} onChange={e => setStdin(e.target.value)}
                  placeholder={'e.g.\n7\nalice'}
                  className="input-field py-2 text-sm font-mono resize-none h-20" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* resizable workspace */}
        <div className="flex flex-1 overflow-hidden min-h-0">
          <div id="pg-split" className="flex flex-1 min-w-0">
            {/* editor */}
            <div className="flex flex-col border-r border-line/70 min-w-[240px]" style={{ width: `${editorPct}%` }}>
              <div className="panel-head">Editor <span className="ml-1">{LANGUAGES.find(l => l.value === language)?.emoji}</span></div>
              <div className="flex-1 min-h-0"><CodeEditor code={code} onChange={setCode} language={language} currentLine={currentLine} height="100%" /></div>
            </div>

            {/* splitter */}
            <div onMouseDown={startDrag}
              className="w-1.5 shrink-0 cursor-col-resize bg-transparent hover:bg-primary/40 transition-colors flex items-center justify-center group">
              <div className="w-0.5 h-14 rounded bg-line group-hover:bg-primary transition-colors" />
            </div>

            {/* visualization (largest panel) */}
            <div className="flex flex-col min-w-0 flex-1 bg-base">
              <div className="panel-head justify-between">
                <span className="normal-case tracking-normal text-xs">Visualization</span>
                {steps.length > 0 && <span className="badge bg-primary/15 text-primary text-[10px] normal-case">{steps.length} raw steps</span>}
              </div>
              <div className="flex-1 min-h-0">
                <VisualizationEngine steps={steps} code={code} output={output} error={error} onStepChange={handleStepChange} />
              </div>
            </div>
          </div>

          {/* right column: collapsible output or AI tutor */}
          <div className="w-[300px] shrink-0 flex flex-col border-l border-line/70">
            {showAI ? (
              <AiTutorPanel code={code} language={language} error={error} onClose={() => setShowAI(false)} />
            ) : showOutput ? (
              <>
                <div className="panel-head justify-between">
                  <span>Output</span>
                  <button onClick={() => setShowOutput(false)} title="Collapse"
                    className="text-muted hover:text-ink"><ChevronRight size={13} /></button>
                </div>
                <OutputConsole output={output} error={error} note={execNote} />
              </>
            ) : (
              <button onClick={() => setShowOutput(true)}
                className="flex-1 flex flex-col items-center justify-center gap-2 text-muted hover:text-ink transition-colors">
                <ChevronLeft size={16} />
                <span className="text-[10px] uppercase tracking-widest rotate-90 whitespace-nowrap">output</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* save modal */}
      <AnimatePresence>
        {saveModal && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setSaveModal(false)}
            className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/60 backdrop-blur-sm">
            <motion.div initial={{ scale: 0.92, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.92 }}
              onClick={e => e.stopPropagation()} className="card w-full max-w-sm">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-xl bg-primary/15 flex items-center justify-center">
                  <BookmarkCheck size={18} className="text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-ink">Save Visualization</h3>
                  <p className="text-xs text-muted">Saves code, output and recorded steps</p>
                </div>
              </div>
              <input value={saveTitle} onChange={e => setSaveTitle(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSaveConfirm()}
                placeholder="Give it a name…" className="input-field mb-4 text-sm" autoFocus />
              <div className="flex gap-3">
                <button onClick={handleSaveConfirm} disabled={saving} className="btn-primary flex-1 flex items-center justify-center gap-2 py-2.5">
                  {saving ? <Loader2 size={14} className="animate-spin" /> : <BookmarkCheck size={14} />} Save
                </button>
                <button onClick={() => setSaveModal(false)} className="btn-secondary flex-1 py-2.5">Cancel</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageLayout>
  )
}

function OutputConsole({ output, error, note }) {
  if (!output && !error && !note) return (
    <div className="flex-1 flex items-center justify-center p-4">
      <div className="text-center text-muted"><Terminal size={22} className="mx-auto mb-2 opacity-40" /><p className="text-xs">Output appears here</p></div>
    </div>
  )
  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
      {note && (
        <div className="flex items-start gap-2 bg-accent/10 border border-accent/30 rounded-xl p-3 text-xs text-accent">
          <Info size={13} className="mt-0.5 shrink-0" /><span>{note}</span>
        </div>
      )}
      {output && (
        <div>
          <p className="text-[10px] text-muted uppercase font-semibold mb-1.5">stdout</p>
          <pre className="font-mono text-xs text-emerald-400 whitespace-pre-wrap leading-relaxed bg-base/70 rounded-xl p-3 border border-line/60">{output}</pre>
        </div>
      )}
      {error && (
        <div>
          <p className="text-[10px] text-red-400 uppercase font-semibold mb-1.5">error</p>
          <pre className="font-mono text-xs text-red-400 whitespace-pre-wrap leading-relaxed bg-red-500/5 rounded-xl p-3 border border-red-500/20">{error}</pre>
        </div>
      )}
    </div>
  )
}
