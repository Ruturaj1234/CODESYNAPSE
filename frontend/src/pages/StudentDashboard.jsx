import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Code2, BookOpen, FlaskConical, Bookmark, Loader2, Trash2, Edit3,
  CheckCircle2, Play, Sparkles, TrendingUp,
} from 'lucide-react'
import PageLayout from '../components/layout/PageLayout'
import { useAuth } from '../context/AuthContext'
import { getCourses, getSavedVisualizations, deleteVisualization, renameVisualization } from '../services/api'
import toast from 'react-hot-toast'

const LANG_EMOJI = { python: '🐍', c: '⚙️', cpp: '🔧', java: '☕' }

const QUICK_ACTIONS = [
  { label: 'Open Playground', icon: Code2,       to: '/playground', tint: 'from-primary/25 to-primary/5 text-primary',      desc: 'Write & visualize code' },
  { label: 'Explore Courses', icon: BookOpen,    to: '/courses',    tint: 'from-fuchsia-500/20 to-fuchsia-500/5 text-fuchsia-400', desc: 'Follow structured paths' },
  { label: 'DS Laboratory',   icon: FlaskConical, to: '/ds-lab',    tint: 'from-accent/20 to-accent/5 text-accent',       desc: 'Interactive data structures' },
]

export default function StudentDashboard() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [courses,    setCourses]    = useState([])
  const [savedViz,   setSavedViz]   = useState([])
  const [loadingViz, setLoadingViz] = useState(true)
  const [renamingId, setRenamingId] = useState(null)
  const [renameVal,  setRenameVal]  = useState('')

  useEffect(() => {
    getCourses().then(c => setCourses(c.slice(0, 3))).catch(() => {})
    getSavedVisualizations().then(setSavedViz).catch(() => {}).finally(() => setLoadingViz(false))
  }, [])

  const greeting = () => {
    const h = new Date().getHours()
    if (h < 12) return 'Good morning'
    if (h < 17) return 'Good afternoon'
    return 'Good evening'
  }

  const handleDelete = async (vizId) => {
    try { await deleteVisualization(vizId); setSavedViz(prev => prev.filter(v => v.id !== vizId)); toast.success('Deleted') }
    catch { toast.error('Failed to delete') }
  }
  const startRename = (viz) => { setRenamingId(viz.id); setRenameVal(viz.title) }
  const confirmRename = async (vizId) => {
    if (!renameVal.trim()) return
    try { await renameVisualization(vizId, renameVal); setSavedViz(prev => prev.map(v => v.id === vizId ? { ...v, title: renameVal } : v)); toast.success('Renamed') }
    catch { toast.error('Failed to rename') }
    finally { setRenamingId(null) }
  }
  const handleReplay = (viz) => {
    sessionStorage.setItem('replay_viz', JSON.stringify(viz))
    navigate('/playground')
    toast('Opening saved visualization…', { icon: '▶️' })
  }

  return (
    <PageLayout>
      <div className="max-w-screen-xl mx-auto px-6 py-8">

        {/* hero band */}
        <div className="relative overflow-hidden rounded-3xl border border-line/70 bg-surface p-8 mb-8">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/15 via-transparent to-accent/10 pointer-events-none" />
          <div className="relative">
            <span className="badge bg-primary/15 border border-primary/30 text-primary mb-3">
              <Sparkles size={11} /> Learner workspace
            </span>
            <p className="text-muted text-sm">{greeting()},</p>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight text-ink mt-0.5">
              {profile?.name || 'Student'} 👋
            </h1>
            <p className="text-muted mt-1">Ready to watch your code think, step by step?</p>
          </div>
        </div>

        {/* stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Saved Programs', val: savedViz.length, icon: Bookmark,   tint: 'from-primary/20 to-primary/5 text-primary' },
            { label: 'Courses Active', val: courses.length,  icon: BookOpen,   tint: 'from-fuchsia-500/20 to-fuchsia-500/5 text-fuchsia-400' },
            { label: 'Explore Library', val: 'Open',          icon: TrendingUp, tint: 'from-accent/20 to-accent/5 text-accent' },
            { label: 'Practice Zone',  val: 'Ready',          icon: Play,       tint: 'from-emerald-500/20 to-emerald-500/5 text-emerald-400' },
          ].map(({ label, val, icon: Icon, tint }, i) => (
            <motion.div key={label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              className="rounded-2xl border border-line bg-surface p-5 relative overflow-hidden">
              <div className={`absolute -right-4 -top-4 w-20 h-20 rounded-full bg-gradient-to-br ${tint} blur-xl opacity-60 pointer-events-none`} />
              <div className="relative flex items-center justify-between mb-2">
                <span className="text-xs text-muted">{label}</span>
                <div className={`w-8 h-8 rounded-xl bg-gradient-to-br ${tint} border border-line flex items-center justify-center`}>
                  <Icon size={14} />
                </div>
              </div>
              <p className="relative text-2xl font-black text-ink">{val}</p>
            </motion.div>
          ))}
        </div>

        {/* quick actions */}
        <div className="mb-8">
          <h2 className="section-title mb-4">Quick Start</h2>
          <div className="grid md:grid-cols-3 gap-4">
            {QUICK_ACTIONS.map(({ label, icon: Icon, to, tint, desc }, i) => (
              <motion.div key={to} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}>
                <Link to={to} className="group block rounded-2xl border border-line bg-surface p-5 h-32 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:border-primary/50 hover:shadow-[0_14px_40px_-14px_rgb(var(--rgb-primary)/0.4)]">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${tint} border border-line flex items-center justify-center`}>
                    <Icon size={18} />
                  </div>
                  <div>
                    <p className="font-semibold text-ink group-hover:text-primary transition-colors">{label}</p>
                    <p className="text-xs text-muted">{desc}</p>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* saved visualizations */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="section-title">Saved Visualizations</h2>
              <Link to="/playground" className="text-xs text-primary hover:brightness-125 flex items-center gap-1 font-semibold">
                New <Play size={12} />
              </Link>
            </div>

            {loadingViz ? (
              <div className="flex justify-center py-8"><Loader2 size={20} className="animate-spin text-primary" /></div>
            ) : savedViz.length === 0 ? (
              <div className="card text-center py-10 border-dashed">
                <Bookmark size={26} className="text-muted/50 mx-auto mb-3" />
                <p className="text-ink text-sm font-semibold">No saved visualizations yet.</p>
                <p className="text-muted text-xs mt-1">Run a program in the Playground and tap Save.</p>
                <Link to="/playground" className="btn-primary text-sm mt-4 py-2 px-4 inline-flex items-center gap-1.5">
                  <Code2 size={13} /> Open Playground
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                <AnimatePresence>
                  {savedViz.slice(0, 5).map((viz, i) => (
                    <motion.div key={viz.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }}
                      transition={{ delay: i * 0.04 }}
                      className="group flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 transition-all duration-300 hover:border-primary/50">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary/15 to-accent/10 border border-line flex items-center justify-center text-lg shrink-0">
                        {LANG_EMOJI[viz.language] || '📄'}
                      </div>
                      <div className="flex-1 min-w-0">
                        {renamingId === viz.id ? (
                          <input value={renameVal} onChange={e => setRenameVal(e.target.value)} autoFocus
                            onKeyDown={e => { if (e.key === 'Enter') confirmRename(viz.id); if (e.key === 'Escape') setRenamingId(null) }}
                            onBlur={() => confirmRename(viz.id)} className="input-field py-1 text-sm w-full" />
                        ) : (
                          <>
                            <p className="text-sm font-semibold text-ink truncate">{viz.title}</p>
                            <p className="text-xs text-muted">
                              {viz.language} · {viz.steps?.length || 0} steps{viz.savedAt ? ` · ${new Date(viz.savedAt).toLocaleDateString()}` : ''}
                            </p>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
                        <button onClick={() => handleReplay(viz)} title="Replay"
                          className="p-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/25 transition-all"><Play size={13} /></button>
                        <button onClick={() => startRename(viz)} title="Rename"
                          className="p-2 rounded-lg hover:bg-surface2 text-muted hover:text-ink transition-all"><Edit3 size={13} /></button>
                        <button onClick={() => handleDelete(viz.id)} title="Delete"
                          className="p-2 rounded-lg text-red-400/60 hover:text-red-400 hover:bg-red-500/10 transition-all"><Trash2 size={13} /></button>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
                {savedViz.length > 5 && <p className="text-xs text-muted text-center">+{savedViz.length - 5} more saved</p>}
              </div>
            )}
          </div>

          {/* courses */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="section-title">Your Courses</h2>
              <Link to="/courses" className="text-xs text-primary hover:brightness-125 flex items-center gap-1 font-semibold">All →</Link>
            </div>
            {courses.length === 0 ? (
              <div className="card text-center py-10 border-dashed">
                <BookOpen size={26} className="text-muted/50 mx-auto mb-3" />
                <p className="text-muted text-sm">No courses published yet.</p>
                <Link to="/courses" className="btn-primary text-sm mt-4 py-2 px-4">Browse Courses</Link>
              </div>
            ) : (
              <div className="space-y-3">
                {courses.map((course, i) => (
                  <motion.div key={course.id} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
                    <Link to={`/courses/${course.id}`}
                      className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 transition-all duration-300 hover:border-primary/50 hover:-translate-y-0.5">
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-fuchsia-500/20 to-primary/10 border border-line flex items-center justify-center shrink-0">
                        <BookOpen size={16} className="text-fuchsia-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-ink truncate">{course.title}</p>
                        <p className="text-xs text-muted capitalize">{course.language} · {course.level}</p>
                      </div>
                      <CheckCircle2 size={14} className="text-accent/70 shrink-0" />
                    </Link>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </PageLayout>
  )
}
