import React, { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Bot, Send, Volume2, VolumeX, Loader2, X, Sparkles, Square, Trash2,
} from 'lucide-react'
import { chatWithTutor, explainError, explainCode } from '../../services/api'
import toast from 'react-hot-toast'

const LANG_OPTIONS = [
  { value: 'english', label: 'English',   flag: '🇬🇧' },
  { value: 'hindi',   label: 'हिंदी',      flag: '🇮🇳' },
  { value: 'marathi', label: 'मराठी',     flag: '🟠' },
]

const VOICE_LANG_MAP = { english: 'en-US', hindi: 'hi-IN', marathi: 'mr-IN' }
/* Devanagari fallback: if no Marathi voice exists, any Hindi voice can read it */
const VOICE_FALLBACK = { 'mr-IN': ['mr-IN', 'mr', 'hi-IN', 'hi'], 'hi-IN': ['hi-IN', 'hi'], 'en-US': ['en-US', 'en'] }

const MAX_SHOWN = 30
const MAX_SENT  = 12
const VOICE_KEY = 'cs-tutor-voice'
const CHAT_KEY  = 'cs-tutor-chat'

/* ── speech helpers ─────────────────────────────────────────────────────── */

function availableVoices() {
  try { return window.speechSynthesis?.getVoices() || [] } catch { return [] }
}

function pickVoice(targetLang, tutorLang) {
  const voices = availableVoices()
  if (!voices.length) return null
  const prefs = VOICE_FALLBACK[targetLang] || [targetLang, targetLang.split('-')[0]]
  for (const p of prefs) {
    const hit = voices.find(v => v.lang?.replace('_', '-') === p)
               || voices.find(v => v.lang?.toLowerCase().startsWith(p.toLowerCase()))
    if (hit) return hit
  }
  return null
}

function cleanForSpeech(text) {
  return String(text)
    .replace(/```[\s\S]*?```/g, ' code example omitted. ')   // don't read code aloud
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[#*_>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 900)
}

function loadChat() {
  try { const raw = sessionStorage.getItem(CHAT_KEY); const arr = raw ? JSON.parse(raw) : []; return Array.isArray(arr) ? arr.slice(-MAX_SHOWN) : [] } catch { return [] }
}
function saveChat(msgs) {
  try { sessionStorage.setItem(CHAT_KEY, JSON.stringify(msgs.slice(-MAX_SHOWN))) } catch {}
}

/* ── component ─────────────────────────────────────────────────────────── */

export default function AiTutorPanel({ code = '', language = 'python', error = null, onClose }) {
  const [messages,  setMessages]  = useState(loadChat)          // survives panel close & refresh
  const [input,     setInput]     = useState('')
  const [loading,   setLoading]   = useState(false)
  const [tutorLang, setTutorLang] = useState('english')
  const [speaking,  setSpeaking]  = useState(false)
  const [voiceOn,   setVoiceOn]   = useState(() => {
    try { return localStorage.getItem(VOICE_KEY) === 'on' } catch { return false }
  })
  const bottomRef = useRef(null)
  const synth     = useRef(window.speechSynthesis)
  const warnedRef = useRef('')   // one friendly notice per language

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages])
  useEffect(() => () => synth.current?.cancel(), [])
  useEffect(() => {
    try { localStorage.setItem(VOICE_KEY, voiceOn ? 'on' : 'off') } catch {}
    if (!voiceOn) synth.current?.cancel()
  }, [voiceOn])

  /* Chrome/Safari load the voice list asynchronously — request it early so the
     first Hindi/Marathi answer can actually find its voice. */
  useEffect(() => {
    const warm = () => availableVoices()
    warm()
    window.speechSynthesis?.addEventListener?.('voiceschanged', warm)
    return () => window.speechSynthesis?.removeEventListener?.('voiceschanged', warm)
  }, [])

  const stopSpeech = () => { synth.current?.cancel(); setSpeaking(false) }

  const speak = (text) => {
    if (!voiceOn || !window.speechSynthesis) return
    stopSpeech()
    const target = VOICE_LANG_MAP[tutorLang] || 'en-US'
    const voice  = pickVoice(target, tutorLang)
    if (!voice && tutorLang !== 'english' && warnedRef.current !== tutorLang) {
      warnedRef.current = tutorLang
      toast(`${tutorLang === 'hindi' ? 'Hindi' : 'Marathi'} voice is not installed on this device — speaking may stay silent. Install it in your OS language settings, or use English.`, { duration: 5000, icon: '🔇' })
    }
    const utter = new SpeechSynthesisUtterance(cleanForSpeech(text))
    utter.lang   = voice?.lang || target
    if (voice) utter.voice = voice            // exact or Hindi fallback for Marathi
    utter.rate  = 0.95
    utter.onstart = () => setSpeaking(true)
    utter.onend   = () => setSpeaking(false)
    utter.onerror = () => setSpeaking(false)
    synth.current.speak(utter)
  }

  const addMessage = (role, content) =>
    setMessages(msgs => {
      const next = [...msgs, { role, content }].slice(-MAX_SHOWN)
      saveChat(next)
      return next
    })

  const sendMessage = async (text = input.trim()) => {
    if (!text || loading) return
    setInput('')
    addMessage('user', text)
    setLoading(true)
    try {
      const history = [...messages.slice(-MAX_SENT), { role: 'user', content: text }]
        .map(m => ({ role: m.role, content: m.content }))
      const { explanation } = await chatWithTutor(history, tutorLang, code || undefined)
      addMessage('model', explanation)
      speak(explanation)
    } catch {
      toast.error('AI Tutor unavailable. Check your API key.')
    } finally { setLoading(false) }
  }

  const handleExplainError = async () => {
    if (!error) return
    setLoading(true); addMessage('user', `Explain this error: ${error}`)
    try {
      const { explanation } = await explainError(code, error, language, tutorLang)
      addMessage('model', explanation); speak(explanation)
    } catch { toast.error('AI Tutor unavailable.') }
    finally { setLoading(false) }
  }

  const handleExplainCode = async () => {
    if (!code) return
    setLoading(true); addMessage('user', 'Explain this code step by step.')
    try {
      const { explanation } = await explainCode(code, language, tutorLang)
      addMessage('model', explanation); speak(explanation)
    } catch { toast.error('AI Tutor unavailable.') }
    finally { setLoading(false) }
  }

  const clearChat = () => {
    stopSpeech()
    setMessages([])
    try { sessionStorage.removeItem(CHAT_KEY) } catch {}   // explicit delete only
    toast.success('Chat cleared')
  }

  const QUICK_ACTIONS = [
    { label: 'Explain Code', action: handleExplainCode, disabled: !code },
    ...(error ? [{ label: 'Explain Error', action: handleExplainError }] : []),
    { label: 'What is a loop?', action: () => sendMessage('What is a loop in programming?') },
  ]

  return (
    <div className="flex flex-col h-full bg-surface border-l border-line/70">
      {/* header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-line/70 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center shrink-0">
            <Sparkles size={13} className="text-white" />
          </div>
          <span className="text-sm font-semibold text-ink">AI Tutor</span>
          {speaking && (
            <motion.span animate={{ opacity: [1, 0.3, 1] }} transition={{ repeat: Infinity, duration: 1 }}
              className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <select value={tutorLang} onChange={e => { setTutorLang(e.target.value); warnedRef.current = '' }}
            className="bg-surface2/70 border border-line rounded-lg text-[11px] text-ink px-1.5 py-1 outline-none">
            {LANG_OPTIONS.map(l => <option key={l.value} value={l.value}>{l.flag} {l.label}</option>)}
          </select>

          <button onClick={() => setVoiceOn(v => !v)}
            title={voiceOn ? 'Voice mode is ON — replies are narrated. Tap to turn off.' : 'Voice mode is OFF. Tap to turn on.'}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition-all
              ${voiceOn ? 'bg-primary/20 border-primary/60 text-primary' : 'bg-surface2/60 border-line text-muted hover:text-ink'}`}>
            {voiceOn ? <Volume2 size={12} /> : <VolumeX size={12} />}
            {voiceOn ? 'Voice on' : 'Voice off'}
          </button>

          {speaking && (
            <button onClick={stopSpeech} title="Stop speaking"
              className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-amber-500/20 border border-amber-500/50 text-amber-400">
              <Square size={10} /> Stop
            </button>
          )}

          {messages.length > 0 && (
            <button onClick={clearChat} title="Clear chat"
              className="p-1.5 rounded-lg text-muted hover:text-red-400 hover:bg-red-500/10 transition-all">
              <Trash2 size={13} />
            </button>
          )}

          {onClose && (
            <button onClick={onClose} className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-surface2/70 transition-all">
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {voiceOn && (
        <div className="px-3 py-1.5 bg-primary/10 border-b border-primary/20 text-[11px] text-primary flex items-center gap-1.5">
          <Volume2 size={11} /> Voice mode is on — every answer is spoken in the selected language.
        </div>
      )}

      {/* messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0">
        {messages.length === 0 && (
          <div className="text-center py-6">
            <Bot size={30} className="text-primary/40 mx-auto mb-3" />
            <p className="text-muted text-sm">Ask anything about programming!</p>
            <div className="flex flex-wrap gap-2 justify-center mt-4">
              {QUICK_ACTIONS.map((qa, i) => (
                <button key={i} onClick={qa.action} disabled={qa.disabled}
                  className="text-xs px-3 py-1.5 rounded-full bg-primary/15 border border-primary/30 text-primary hover:bg-primary/25 transition-all disabled:opacity-30 disabled:cursor-not-allowed">
                  {qa.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <AnimatePresence initial={false}>
          {messages.map((msg, i) => (
            <motion.div key={`${i}-${msg.role}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.role === 'model' && (
                <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-primary to-accent flex items-center justify-center shrink-0 mt-1 mr-2">
                  <Sparkles size={11} className="text-white" />
                </div>
              )}
              <div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed
                ${msg.role === 'user'
                  ? 'bg-gradient-to-r from-primary to-accent text-white rounded-br-sm'
                  : 'bg-surface2/70 border border-line/70 text-ink rounded-bl-sm'}`}>
                <div className="whitespace-pre-wrap">{msg.content}</div>
                {msg.role === 'model' && (
                  <button onClick={() => speak(msg.content)}
                    className="mt-2 text-[10px] text-muted hover:text-primary flex items-center gap-1 transition-colors">
                    <Volume2 size={10} /> replay audio
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {loading && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2 text-muted text-sm">
            <div className="w-6 h-6 rounded-lg bg-primary/20 flex items-center justify-center">
              <Loader2 size={12} className="animate-spin text-primary" />
            </div>
            <span className="text-xs">Thinking…</span>
          </motion.div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* input */}
      <div className="p-2.5 border-t border-line/70">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
            placeholder="Ask the AI Tutor…"
            className="flex-1 bg-surface2/70 border border-line rounded-xl px-3 py-2 text-sm text-ink placeholder-muted outline-none focus:border-primary transition-all"
          />
          <button onClick={() => sendMessage()} disabled={!input.trim() || loading}
            className="w-9 h-9 rounded-xl bg-gradient-to-r from-primary to-accent hover:brightness-110 flex items-center justify-center transition-all disabled:opacity-30 disabled:cursor-not-allowed">
            <Send size={14} className="text-white" />
          </button>
        </div>
      </div>
    </div>
  )
}
