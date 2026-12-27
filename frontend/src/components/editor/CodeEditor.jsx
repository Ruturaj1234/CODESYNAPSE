import React, { useRef, useEffect } from 'react'
import Editor from '@monaco-editor/react'
import { Maximize2, Minimize2 } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'

const LANGUAGE_MAP = { python: 'python', c: 'c', cpp: 'cpp', java: 'java' }

const DARK_RULES = [
  { token: 'comment',  foreground: '6b7aa8', fontStyle: 'italic' },
  { token: 'keyword',  foreground: 'a78bfa' },
  { token: 'string',   foreground: '7ee7c7' },
  { token: 'number',   foreground: 'f0a860' },
  { token: 'type',     foreground: '67e8f9' },
  { token: 'function', foreground: 'fbbf24' },
  { token: 'variable', foreground: 'eef0ff' },
  { token: 'operator', foreground: 'c4b5fd' },
]
const DARK_COLORS = {
  'editor.background':             '#0B0D1A',
  'editor.foreground':             '#EEF0FF',
  'editor.lineHighlightBackground':'#1c2140',
  'editor.selectionBackground':    '#3b2f63',
  'editorGutter.background':       '#0B0D1A',
  'editorLineNumber.foreground':   '#4a5273',
  'editorLineNumber.activeForeground': '#a78bfa',
  'scrollbarSlider.background':    '#2A2F4D80',
  'editorSuggestWidget.background':'#141729',
  'editorSuggestWidget.border':    '#2A2F4D',
  'editorWidget.background':       '#141729',
}

const LIGHT_RULES = [
  { token: 'comment',  foreground: '7a7f9a', fontStyle: 'italic' },
  { token: 'keyword',  foreground: '6D28D9' },
  { token: 'string',   foreground: '0E7490' },
  { token: 'number',   foreground: 'B45309' },
  { token: 'type',     foreground: '0E7490' },
  { token: 'function', foreground: '92400E' },
  { token: 'variable', foreground: '171A2E' },
  { token: 'operator', foreground: '6D28D9' },
]
const LIGHT_COLORS = {
  'editor.background':             '#FFFFFF',
  'editor.foreground':             '#171A2E',
  'editor.lineHighlightBackground':'#EDEAFC',
  'editor.selectionBackground':    '#DDD6FE',
  'editorGutter.background':       '#FFFFFF',
  'editorLineNumber.foreground':   '#9aa0b5',
  'editorLineNumber.activeForeground': '#6D28D9',
  'scrollbarSlider.background':    '#DDE0F080',
  'editorSuggestWidget.background':'#FFFFFF',
  'editorSuggestWidget.border':    '#DDE0F0',
  'editorWidget.background':       '#FFFFFF',
}

export default function CodeEditor({
  code, onChange, language = 'python', currentLine = null,
  readOnly = false, height = '100%', fullscreen = false, onToggleFullscreen,
}) {
  const editorRef = useRef(null)
  const monacoRef = useRef(null)
  const decorationsRef = useRef([])
  const { theme } = useTheme()

  function handleMount(editor, monaco) {
    editorRef.current = editor
    monacoRef.current = monaco
    monaco.editor.defineTheme('cs-dark',  { base: 'vs-dark', inherit: true, rules: DARK_RULES,  colors: DARK_COLORS })
    monaco.editor.defineTheme('cs-light', { base: 'vs',      inherit: true, rules: LIGHT_RULES, colors: LIGHT_COLORS })
    monaco.editor.setTheme(theme === 'light' ? 'cs-light' : 'cs-dark')
  }

  useEffect(() => {
    const monaco = monacoRef.current
    if (monaco) monaco.editor.setTheme(theme === 'light' ? 'cs-light' : 'cs-dark')
  }, [theme])

  useEffect(() => {
    const editor = editorRef.current
    const monaco = monacoRef.current
    if (!editor || !monaco) return
    decorationsRef.current = editor.deltaDecorations(decorationsRef.current, [])
    if (currentLine != null && currentLine > 0) {
      decorationsRef.current = editor.deltaDecorations([], [{
        range: new monaco.Range(currentLine, 1, currentLine, 1),
        options: {
          isWholeLine: true,
          className: 'current-exec-line',
          glyphMarginClassName: 'current-exec-glyph',
          overviewRuler: { color: '#8B5CF6', position: 1 },
        },
      }])
      editor.revealLineInCenter(currentLine)
    }
  }, [currentLine])

  return (
    <div className="relative h-full w-full group">
      {onToggleFullscreen && (
        <button
          onClick={onToggleFullscreen}
          className="absolute top-2 right-2 z-10 p-1.5 rounded-lg bg-surface2/80 border border-line
                     text-muted hover:text-ink opacity-0 group-hover:opacity-100 transition-all"
          title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
        >
          {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        </button>
      )}

      <Editor
        height={height}
        language={LANGUAGE_MAP[language] || 'python'}
        value={code}
        onChange={onChange}
        onMount={handleMount}
        theme={theme === 'light' ? 'cs-light' : 'cs-dark'}
        options={{
          fontSize: 13.5,
          fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
          fontLigatures: true,
          lineNumbers: 'on',
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          wordWrap: 'on',
          readOnly,
          automaticLayout: true,
          tabSize: 4,
          insertSpaces: true,
          bracketPairColorization: { enabled: true },
          guides: { bracketPairs: true, indentation: true },
          renderLineHighlight: 'line',
          cursorBlinking: 'smooth',
          cursorSmoothCaretAnimation: 'on',
          smoothScrolling: true,
          padding: { top: 12, bottom: 12 },
          glyphMargin: true,
        }}
      />
    </div>
  )
}
