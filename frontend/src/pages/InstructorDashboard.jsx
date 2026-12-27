import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  PlusCircle, BookOpen, Users, Edit3, Trash2, Globe, EyeOff,
  RefreshCw, Loader2, GraduationCap,
} from 'lucide-react'
import PageLayout from '../components/layout/PageLayout'
import { useAuth } from '../context/AuthContext'
import { getMyCourses, createCourse, deleteCourse, publishCourse, unpublishCourse } from '../services/api'
import toast from 'react-hot-toast'

const LANG_EMOJI = { python: '🐍', c: '⚙️', cpp: '🔧', java: '☕' }
const LEVEL_COLORS = {
  beginner:     'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  intermediate: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  advanced:     'bg-rose-500/15 text-rose-400 border-rose-500/30',
}
const COVER_GRADIENTS = [
  'from-primary/25 via-accent/10 to-transparent',
  'from-fuchsia-500/20 via-primary/10 to-transparent',
  'from-accent/20 via-primary/10 to-transparent',
]
const BLANK_FORM = { title: '', description: '', language: 'python', level: 'beginner', tags: '' }

export default function InstructorDashboard() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [courses,  setCourses]  = useState([])
  const [loading,  setLoading]  = useState(true)
  const [creating, setCreating] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [form,      setForm]     = useState(BLANK_FORM)
  const [filter,    setFilter]   = useState('all')

  const fetchCourses = useCallback(async () => {
    setLoading(true)
    try { setCourses(await getMyCourses()) }
    catch { toast.error('Could not load courses') }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { fetchCourses() }, [fetchCourses])

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!form.title.trim() || !form.description.trim()) { toast.error('Title and description are required'); return }
    setCreating(true)
    try {
      const tags = form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : []
      const created = await createCourse({ ...form, tags })
      setCourses(prev => [created, ...prev])
      toast.success('Course created!')
      setShowForm(false); setForm(BLANK_FORM)
    } catch (e) { toast.error(e.response?.data?.detail || 'Failed to create course') }
    finally { setCreating(false) }
  }

  const handleDelete = async (courseId, title) => {
    if (!confirm(`Delete "${title}"? This cannot be undone.`)) return
    try { await deleteCourse(courseId); setCourses(prev => prev.filter(c => c.id !== courseId)); toast.success('Course deleted') }
    catch { toast.error('Failed to delete course') }
  }

  const handleTogglePublish = async (course) => {
    try {
      if (course.published) { await unpublishCourse(course.id); toast.success('Course unpublished') }
      else { await publishCourse(course.id); toast.success('Published — students can now enroll!') }
      setCourses(prev => prev.map(c => c.id === course.id ? { ...c, published: !c.published } : c))
    } catch { toast.error('Failed to update publish status') }
  }

  const filtered = courses.filter(c =>
    filter === 'all' ? true : filter === 'draft' ? !c.published : c.published)
  const stats = {
    total:     courses.length,
    published: courses.filter(c => c.published).length,
    drafts:    courses.filter(c => !c.published).length,
    students:  courses.reduce((s, c) => s + (c.enrollmentCount || 0), 0),
  }

  return (
    <PageLayout>
      <div className="max-w-screen-xl mx-auto px-6 py-8">

        {/* hero band */}
        <div className="relative overflow-hidden rounded-3xl border border-line/70 bg-surface p-8 mb-8">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/15 via-transparent to-accent/10 pointer-events-none" />
          <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="badge bg-primary/15 border border-primary/30 text-primary mb-3">
                <GraduationCap size={11} /> Instructor workspace
              </span>
              <h1 className="text-3xl font-black tracking-tight text-ink">{profile?.name}</h1>
              <p className="text-muted mt-1">Create courses, add lessons, quizzes and coding challenges — then track every learner.</p>
            </div>
            <div className="flex gap-3">
              <button onClick={fetchCourses} className="btn-secondary flex items-center gap-2 text-sm">
                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
              </button>
              <button onClick={() => setShowForm(v => !v)} className="btn-primary flex items-center gap-2">
                <PlusCircle size={16} /> New Course
              </button>
            </div>
          </div>
        </div>

        {/* stat chips */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Total Courses',  val: stats.total,     icon: BookOpen, tint: 'from-primary/20 to-primary/5 text-primary' },
            { label: 'Published',      val: stats.published, icon: Globe,    tint: 'from-emerald-500/20 to-emerald-500/5 text-emerald-400' },
            { label: 'Drafts',         val: stats.drafts,    icon: EyeOff,   tint: 'from-amber-500/20 to-amber-500/5 text-amber-400' },
            { label: 'Total Students', val: stats.students, icon: Users,    tint: 'from-accent/20 to-accent/5 text-accent' },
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
              <p className="relative text-3xl font-black text-ink">{val}</p>
            </motion.div>
          ))}
        </div>

        {/* create form */}
        <AnimatePresence>
          {showForm && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden mb-6">
              <div className="card border-primary/30 relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-primary/8 via-transparent to-accent/8 pointer-events-none" />
                <div className="relative">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold text-ink">Create New Course</h3>
                    <button onClick={() => setShowForm(false)} className="text-muted hover:text-ink text-sm">✕</button>
                  </div>
                  <form onSubmit={handleCreate} className="grid md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-muted mb-1.5">Title *</label>
                      <input value={form.title} required onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                        className="input-field" placeholder="e.g. Introduction to Python" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-muted mb-1.5">Language *</label>
                      <select value={form.language} onChange={e => setForm(f => ({ ...f, language: e.target.value }))} className="input-field">
                        {Object.entries(LANG_EMOJI).map(([l, e]) => <option key={l} value={l}>{e} {l}</option>)}
                      </select>
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium text-muted mb-1.5">Description *</label>
                      <textarea value={form.description} required onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                        className="input-field resize-none h-20" placeholder="What will students learn?" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-muted mb-1.5">Level</label>
                      <select value={form.level} onChange={e => setForm(f => ({ ...f, level: e.target.value }))} className="input-field">
                        {['beginner', 'intermediate', 'advanced'].map(l => <option key={l} value={l}>{l}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-muted mb-1.5">Tags (comma separated)</label>
                      <input value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))}
                        className="input-field" placeholder="loops, functions, recursion" />
                    </div>
                    <div className="md:col-span-2 flex gap-3">
                      <button type="submit" disabled={creating} className="btn-primary flex items-center gap-2">
                        {creating ? <Loader2 size={14} className="animate-spin" /> : <PlusCircle size={14} />} Create Course
                      </button>
                      <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Cancel</button>
                    </div>
                  </form>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* filter tabs */}
        <div className="flex gap-2 mb-5">
          {[
            { key: 'all',       label: `All (${stats.total})` },
            { key: 'published', label: `Published (${stats.published})` },
            { key: 'draft',     label: `Drafts (${stats.drafts})` },
          ].map(({ key, label }) => (
            <button key={key} onClick={() => setFilter(key)}
              className={`px-4 py-1.5 rounded-xl text-sm font-medium transition-all
                ${filter === key
                  ? 'bg-gradient-to-r from-primary to-accent text-white'
                  : 'bg-surface2/60 text-muted hover:text-ink border border-line'}`}>
              {label}
            </button>
          ))}
        </div>

        {/* course cards */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="flex flex-col items-center gap-3">
              <Loader2 size={28} className="animate-spin text-primary" />
              <span className="text-sm text-muted">Loading your courses…</span>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="card text-center py-14 border-dashed">
            <BookOpen size={34} className="text-muted/50 mx-auto mb-3" />
            <p className="text-ink font-semibold">
              {filter === 'all' ? 'No courses yet' : filter === 'draft' ? 'No draft courses' : 'Nothing published yet'}
            </p>
            {filter === 'all' && (
              <button onClick={() => setShowForm(true)} className="btn-primary text-sm mt-4 py-2 px-5 inline-flex items-center gap-2">
                <PlusCircle size={14} /> Create your first course
              </button>
            )}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((c, i) => (
              <motion.div key={c.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
                className="rounded-2xl border border-line bg-surface overflow-hidden transition-all duration-300
                           hover:-translate-y-1 hover:border-primary/50 hover:shadow-[0_16px_44px_-16px_rgb(var(--rgb-primary)/0.4)]">
                <div className={`relative h-20 bg-gradient-to-br ${COVER_GRADIENTS[i % COVER_GRADIENTS.length]} border-b border-line/70 flex items-center justify-between px-4`}>
                  <span className="text-2xl">{LANG_EMOJI[c.language] || '📘'}</span>
                  <span className={`badge border bg-surface/80 backdrop-blur ${c.published ? 'text-emerald-400 border-emerald-500/30' : 'text-muted border-line'}`}>
                    {c.published ? '● Published' : '○ Draft'}
                  </span>
                </div>
                <div className="p-5">
                  <h3 className="font-bold text-ink leading-snug mb-1">{c.title}</h3>
                  <p className="text-xs text-muted line-clamp-2 leading-relaxed mb-3">{c.description}</p>
                  <div className="flex items-center gap-2 text-[11px] text-muted mb-4">
                    <span className={`badge border ${LEVEL_COLORS[c.level] || ''}`}>{c.level}</span>
                    <span className="flex items-center gap-1"><Users size={11} /> {c.enrollmentCount || 0} students</span>
                  </div>
                  <div className="flex gap-2 pt-3 border-t border-line/70">
                    <button onClick={() => navigate(`/instructor/course/${c.id}`)}
                      className="flex-1 flex items-center justify-center gap-1.5 text-xs py-2 rounded-xl bg-primary/15 text-primary hover:bg-primary/25 transition-all font-semibold">
                      <Edit3 size={12} /> Manage
                    </button>
                    <button onClick={() => handleTogglePublish(c)}
                      className={`flex-1 flex items-center justify-center gap-1.5 text-xs py-2 rounded-xl font-semibold transition-all border
                        ${c.published
                          ? 'bg-amber-500/15 text-amber-400 border-amber-500/30 hover:bg-amber-500/25'
                          : 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25'}`}>
                      {c.published ? <EyeOff size={12} /> : <Globe size={12} />} {c.published ? 'Unpublish' : 'Publish'}
                    </button>
                    <button onClick={() => handleDelete(c.id, c.title)} title="Delete course"
                      className="px-3 rounded-xl text-red-400/70 hover:text-red-400 hover:bg-red-500/10 transition-all">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </PageLayout>
  )
}
