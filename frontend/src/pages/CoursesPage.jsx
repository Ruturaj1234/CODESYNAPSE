import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BookOpen, Search, Loader2, ArrowRight, Layers } from 'lucide-react'
import PageLayout from '../components/layout/PageLayout'
import { getCourses } from '../services/api'

const LANG_COLORS = {
  python: 'bg-primary/15 text-primary border-primary/30',
  c:      'bg-amber-500/15 text-amber-400 border-amber-500/30',
  cpp:    'bg-fuchsia-500/15 text-fuchsia-400 border-fuchsia-500/30',
  java:   'bg-rose-500/15 text-rose-400 border-rose-500/30',
}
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
  'from-emerald-500/15 via-accent/10 to-transparent',
]

export default function CoursesPage() {
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [search,  setSearch]  = useState('')
  const [langFil, setLangFil] = useState('all')

  useEffect(() => {
    getCourses().then(c => { setCourses(c); setLoading(false) }).catch(() => setLoading(false))
  }, [])

  const filtered = courses.filter(c => {
    const matchLang = langFil === 'all' || c.language === langFil
    const q = search.toLowerCase()
    const matchSearch = !q || c.title?.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q)
    return matchLang && matchSearch
  })

  return (
    <PageLayout>
      <div className="max-w-screen-xl mx-auto px-6 py-8">

        {/* hero band */}
        <div className="relative overflow-hidden rounded-3xl border border-line/70 bg-surface p-8 mb-8">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/15 via-transparent to-accent/10 pointer-events-none" />
          <div className="relative flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="badge bg-primary/15 border border-primary/30 text-primary mb-3">
                <Layers size={11} /> Learning paths
              </span>
              <h1 className="text-3xl md:text-4xl font-black tracking-tight text-ink">Courses</h1>
              <p className="text-muted mt-1 max-w-lg">Structured paths that mix theory, runnable code examples, coding challenges and quizzes.</p>
            </div>
            <div className="flex items-center gap-3 text-sm text-muted">
              <span className="rounded-xl border border-line bg-surface2/60 px-3 py-2">
                <b className="text-ink">{courses.length}</b> published
              </span>
              <span className="rounded-xl border border-line bg-surface2/60 px-3 py-2">
                <b className="text-ink">{courses.filter(c => c.level === 'beginner').length}</b> beginner-friendly
              </span>
            </div>
          </div>
        </div>

        {/* filters */}
        <div className="flex flex-wrap gap-3 mb-8 items-center">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search courses…"
              className="input-field pl-10 py-2.5 text-sm" />
          </div>
          <div className="flex gap-2 flex-wrap">
            {['all', 'python', 'c', 'cpp', 'java'].map(l => (
              <button key={l} onClick={() => setLangFil(l)}
                className={`px-4 py-2 rounded-xl text-sm font-medium capitalize transition-all
                  ${langFil === l
                    ? 'bg-gradient-to-r from-primary to-accent text-white shadow-[0_6px_20px_-8px_rgb(var(--rgb-primary)/0.8)]'
                    : 'bg-surface2/60 text-muted hover:text-ink border border-line'}`}>
                {l === 'all' ? 'All' : `${LANG_EMOJI[l] || ''} ${l}`}
              </button>
            ))}
          </div>
        </div>

        {/* grid */}
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div className="flex flex-col items-center gap-3">
              <Loader2 size={30} className="animate-spin text-primary" />
              <span className="text-sm text-muted">Loading courses…</span>
            </div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="card text-center py-16 border-dashed">
            <BookOpen size={40} className="text-muted/50 mx-auto mb-3" />
            <p className="text-ink font-semibold">No courses found</p>
            <p className="text-muted text-sm mt-1">Try clearing the search or switching the language filter.</p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((course, i) => (
              <motion.div key={course.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Link to={`/courses/${course.id}`}
                  className="group block rounded-2xl border border-line bg-surface overflow-hidden transition-all duration-300
                             hover:-translate-y-1 hover:border-primary/50 hover:shadow-[0_18px_50px_-18px_rgb(var(--rgb-primary)/0.45)]">
                  {/* gradient cover */}
                  <div className={`relative h-24 bg-gradient-to-br ${COVER_GRADIENTS[i % COVER_GRADIENTS.length]} border-b border-line/70`}>
                    <span className="absolute top-3 left-3 badge border bg-surface/80 backdrop-blur px-2.5 py-1 text-base">
                      {LANG_EMOJI[course.language] || '📘'}
                    </span>
                    <span className={`absolute bottom-3 right-3 badge border bg-surface/80 backdrop-blur ${LEVEL_COLORS[course.level] || ''}`}>
                      {course.level}
                    </span>
                  </div>

                  <div className="p-5">
                    <h3 className="font-bold text-ink text-base mb-2 leading-snug group-hover:text-primary transition-colors">
                      {course.title}
                    </h3>
                    <p className="text-muted text-sm line-clamp-2 leading-relaxed">{course.description}</p>

                    <div className="flex items-center justify-between mt-4 pt-3 border-t border-line/70">
                      <div className="flex gap-1.5 flex-wrap">
                        <span className={`badge border ${LANG_COLORS[course.language] || 'bg-surface2/70 text-muted border-line'}`}>
                          {course.language}
                        </span>
                        {course.tags?.slice(0, 1).map(tag => (
                          <span key={tag} className="badge bg-surface2/70 border border-line text-muted">{tag}</span>
                        ))}
                      </div>
                      <span className="text-xs text-primary flex items-center gap-1 font-semibold group-hover:gap-2 transition-all">
                        View <ArrowRight size={12} />
                      </span>
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </PageLayout>
  )
}
