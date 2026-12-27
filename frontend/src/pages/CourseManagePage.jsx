import React, { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft, BookOpen, Code2, HelpCircle, Users, Globe, EyeOff,
  PlusCircle, Trash2, Edit3, Save, Loader2, ChevronDown, ChevronUp,
  CheckCircle2, Play, GripVertical, RefreshCw,
} from 'lucide-react'
import PageLayout   from '../components/layout/PageLayout'
import CodeEditor   from '../components/editor/CodeEditor'
import {
  getCourse, updateCourse, publishCourse, unpublishCourse,
  getCourseLessons, addLesson, deleteLesson,
  getCourseQuestions, addQuestion, deleteQuestion,
  getCourseQuizzes, addQuiz, deleteQuiz,
  getCourseStudents,
} from '../services/api'
import toast from 'react-hot-toast'

const TABS = [
  { key: 'overview',   label: 'Overview',  icon: BookOpen },
  { key: 'lessons',    label: 'Lessons',   icon: BookOpen },
  { key: 'questions',  label: 'Questions', icon: Code2 },
  { key: 'quizzes',    label: 'Quizzes',   icon: HelpCircle },
  { key: 'students',   label: 'Students',  icon: Users },
]

export default function CourseManagePage() {
  const { courseId } = useParams()
  const navigate = useNavigate()

  const [course,    setCourse]    = useState(null)
  const [loading,   setLoading]   = useState(true)
  const [activeTab, setActiveTab] = useState('overview')

  useEffect(() => {
    getCourse(courseId)
      .then(setCourse)
      .catch(() => { toast.error('Course not found'); navigate('/dashboard') })
      .finally(() => setLoading(false))
  }, [courseId])

  const handleTogglePublish = async () => {
    try {
      if (course.published) {
        await unpublishCourse(courseId)
        setCourse(c => ({ ...c, published: false }))
        toast.success('Unpublished')
      } else {
        await publishCourse(courseId)
        setCourse(c => ({ ...c, published: true }))
        toast.success('Published — students can now see this course!')
      }
    } catch { toast.error('Failed') }
  }

  if (loading) return (
    <PageLayout>
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 size={28} className="animate-spin text-synapse-400" />
      </div>
    </PageLayout>
  )

  return (
    <PageLayout>
      <div className="max-w-screen-xl mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div className="flex items-start gap-4">
            <Link to="/dashboard" className="p-2 rounded-xl hover:bg-white/5 text-muted hover:text-ink mt-0.5 transition-all">
              <ArrowLeft size={18} />
            </Link>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h1 className="text-2xl font-bold text-ink">{course?.title}</h1>
                <span className={`badge ${course?.published ? 'bg-green-500/15 text-green-400' : 'bg-primary/10 text-muted'}`}>
                  {course?.published ? 'Published' : 'Draft'}
                </span>
              </div>
              <p className="text-muted text-sm">{course?.language} · {course?.level}</p>
            </div>
          </div>
          <button
            onClick={handleTogglePublish}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all
              ${course?.published
                ? 'bg-amber-500/15 text-amber-400 hover:bg-amber-500/25'
                : 'bg-green-500/15 text-green-400 hover:bg-green-500/25'}`}
          >
            {course?.published ? <EyeOff size={14} /> : <Globe size={14} />}
            {course?.published ? 'Unpublish' : 'Publish Course'}
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-white/5 mb-6 overflow-x-auto">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-all
                ${activeTab === key
                  ? 'border-synapse-500 text-synapse-400'
                  : 'border-transparent text-muted hover:text-ink'}`}
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {activeTab === 'overview'  && <OverviewTab course={course} setCourse={setCourse} courseId={courseId} />}
            {activeTab === 'lessons'   && <LessonsTab courseId={courseId} courseLang={course?.language} />}
            {activeTab === 'questions' && <QuestionsTab courseId={courseId} courseLang={course?.language} />}
            {activeTab === 'quizzes'   && <QuizzesTab courseId={courseId} />}
            {activeTab === 'students'  && <StudentsTab courseId={courseId} />}
          </motion.div>
        </AnimatePresence>
      </div>
    </PageLayout>
  )
}

// ── Overview tab ─────────────────────────────────────────────────────────────

function OverviewTab({ course, setCourse, courseId }) {
  const [editing, setEditing] = useState(false)
  const [form,    setForm]    = useState({
    title: course?.title || '', description: course?.description || '',
    level: course?.level || 'beginner',
  })
  const [saving,  setSaving]  = useState(false)

  const handleSave = async () => {
    setSaving(true)
    try {
      await updateCourse(courseId, form)
      setCourse(c => ({ ...c, ...form }))
      setEditing(false)
      toast.success('Course updated')
    } catch { toast.error('Failed to save') }
    finally { setSaving(false) }
  }

  return (
    <div className="max-w-2xl">
      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-ink">Course Details</h3>
          {!editing
            ? <button onClick={() => setEditing(true)} className="btn-secondary text-sm flex items-center gap-2 py-1.5 px-3"><Edit3 size={13} /> Edit</button>
            : <div className="flex gap-2">
                <button onClick={handleSave} disabled={saving} className="btn-primary text-sm flex items-center gap-2 py-1.5 px-3">
                  {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save
                </button>
                <button onClick={() => setEditing(false)} className="btn-secondary text-sm py-1.5 px-3">Cancel</button>
              </div>
          }
        </div>
        <div className="space-y-4">
          <div>
            <label className="block text-xs text-muted mb-1">Title</label>
            {editing
              ? <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} className="input-field" />
              : <p className="text-ink font-medium">{course?.title}</p>}
          </div>
          <div>
            <label className="block text-xs text-muted mb-1">Description</label>
            {editing
              ? <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} className="input-field resize-none h-24" />
              : <p className="text-muted text-sm leading-relaxed">{course?.description}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-muted text-xs">Language</span>
              <p className="text-ink font-medium capitalize mt-0.5">{course?.language}</p>
            </div>
            <div>
              <span className="text-muted text-xs">Level</span>
              {editing
                ? <select value={form.level} onChange={e => setForm(f => ({ ...f, level: e.target.value }))} className="input-field mt-0.5 py-1">
                    {['beginner','intermediate','advanced'].map(l => <option key={l} value={l}>{l}</option>)}
                  </select>
                : <p className="text-ink font-medium capitalize mt-0.5">{course?.level}</p>}
            </div>
            <div>
              <span className="text-muted text-xs">Enrolled Students</span>
              <p className="text-cyan-400 font-bold text-lg mt-0.5">{course?.enrollmentCount || 0}</p>
            </div>
            <div>
              <span className="text-muted text-xs">Status</span>
              <p className={`font-medium mt-0.5 ${course?.published ? 'text-green-400' : 'text-muted'}`}>
                {course?.published ? 'Published' : 'Draft'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Lessons tab ───────────────────────────────────────────────────────────────

function LessonsTab({ courseId, courseLang }) {
  const [lessons,    setLessons]    = useState([])
  const [loading,    setLoading]    = useState(true)
  const [showForm,   setShowForm]   = useState(false)
  const [saving,     setSaving]     = useState(false)
  const [form, setForm] = useState({ title: '', content: '', order: 0, code_example: '', language: courseLang || 'python' })

  const fetch = useCallback(async () => {
    setLoading(true)
    try { setLessons(await getCourseLessons(courseId)) }
    catch { toast.error('Could not load lessons') }
    finally { setLoading(false) }
  }, [courseId])

  useEffect(() => { fetch() }, [fetch])

  const handleAdd = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const created = await addLesson(courseId, { ...form, order: lessons.length })
      setLessons(prev => [...prev, created])
      setShowForm(false)
      setForm({ title: '', content: '', order: 0, code_example: '', language: courseLang || 'python' })
      toast.success('Lesson added!')
    } catch { toast.error('Failed to add lesson') }
    finally { setSaving(false) }
  }

  const handleDelete = async (lessonId, title) => {
    if (!confirm(`Delete lesson "${title}"?`)) return
    try {
      await deleteLesson(courseId, lessonId)
      setLessons(prev => prev.filter(l => l.id !== lessonId))
      toast.success('Lesson deleted')
    } catch { toast.error('Failed to delete') }
  }

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-ink">{lessons.length} Lesson{lessons.length !== 1 ? 's' : ''}</h3>
        <button onClick={() => setShowForm(v => !v)} className="btn-primary text-sm flex items-center gap-2 py-2 px-4">
          <PlusCircle size={14} /> Add Lesson
        </button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="card mb-5 border-synapse-500/20">
            <h4 className="font-medium text-ink mb-3">New Lesson</h4>
            <form onSubmit={handleAdd} className="space-y-3">
              <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                required className="input-field text-sm" placeholder="Lesson title" />
              <textarea value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))}
                required className="input-field resize-none h-32 text-sm" placeholder="Lesson content / theory..." />
              <div>
                <label className="block text-xs text-muted mb-1">Code Example (optional)</label>
                <div className="h-48 rounded-xl overflow-hidden border border-white/10">
                  <CodeEditor
                    code={form.code_example}
                    onChange={v => setForm(f => ({ ...f, code_example: v }))}
                    language={form.language}
                    height="100%"
                  />
                </div>
                <select value={form.language} onChange={e => setForm(f => ({ ...f, language: e.target.value }))}
                  className="input-field mt-2 text-xs py-1.5">
                  {['python','c','cpp','java'].map(l => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
              <div className="flex gap-2">
                <button type="submit" disabled={saving} className="btn-primary text-sm flex items-center gap-2 py-2">
                  {saving ? <Loader2 size={12} className="animate-spin" /> : <PlusCircle size={12} />} Add Lesson
                </button>
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary text-sm py-2">Cancel</button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? <div className="flex justify-center py-10"><Loader2 size={22} className="animate-spin text-synapse-400" /></div> :
       lessons.length === 0 ? (
        <div className="card text-center py-10">
          <BookOpen size={28} className="text-muted mx-auto mb-2" />
          <p className="text-muted text-sm">No lessons yet. Add the first one!</p>
        </div>
       ) : (
        <div className="space-y-3">
          {lessons.map((l, i) => (
            <motion.div key={l.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card flex gap-4">
              <div className="w-8 h-8 rounded-lg bg-synapse-500/10 border border-synapse-500/20 flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-xs font-mono font-bold text-synapse-400">{i + 1}</span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-ink text-sm">{l.title}</p>
                <p className="text-xs text-muted mt-0.5 line-clamp-1">{l.content?.slice(0, 80)}…</p>
                {l.code_example && (
                  <span className="text-[10px] text-synapse-400 bg-synapse-500/10 px-2 py-0.5 rounded-full mt-1 inline-block">
                    Has code example
                  </span>
                )}
              </div>
              <button onClick={() => handleDelete(l.id, l.title)}
                className="p-1.5 rounded-lg text-red-400/50 hover:text-red-400 hover:bg-red-500/10 transition-all shrink-0">
                <Trash2 size={13} />
              </button>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Questions tab ─────────────────────────────────────────────────────────────

function QuestionsTab({ courseId, courseLang }) {
  const [questions, setQuestions] = useState([])
  const [loading,   setLoading]   = useState(true)
  const [showForm,  setShowForm]  = useState(false)
  const [saving,    setSaving]    = useState(false)
  const [form, setForm] = useState({
    title: '', description: '', language: courseLang || 'python',
    starter_code: '', solution_code: '', expected_output: '',
    test_cases: '', difficulty: 'easy',
  })

  useEffect(() => {
    setLoading(true)
    getCourseQuestions(courseId).then(setQuestions).catch(() => toast.error('Could not load questions')).finally(() => setLoading(false))
  }, [courseId])

  const handleAdd = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const test_cases = form.test_cases
        ? form.test_cases.split('\n').filter(Boolean).map(l => ({ input: l }))
        : []
      await addQuestion(courseId, { ...form, test_cases, order: questions.length })
      const updated = await getCourseQuestions(courseId)
      setQuestions(updated)
      setShowForm(false)
      toast.success('Question added!')
    } catch { toast.error('Failed to add question') }
    finally { setSaving(false) }
  }

  const handleDelete = async (qid, title) => {
    if (!confirm(`Delete question "${title}"?`)) return
    try { await deleteQuestion(courseId, qid); setQuestions(prev => prev.filter(q => q.id !== qid)); toast.success('Deleted') }
    catch { toast.error('Failed') }
  }

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-ink">{questions.length} Coding Question{questions.length !== 1 ? 's' : ''}</h3>
        <button onClick={() => setShowForm(v => !v)} className="btn-primary text-sm flex items-center gap-2 py-2 px-4">
          <PlusCircle size={14} /> Add Question
        </button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="card mb-5 border-synapse-500/20">
            <h4 className="font-medium text-ink mb-3">New Coding Question</h4>
            <form onSubmit={handleAdd} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} required
                  className="input-field text-sm" placeholder="Question title" />
                <select value={form.difficulty} onChange={e => setForm(f => ({ ...f, difficulty: e.target.value }))} className="input-field text-sm">
                  {['easy','medium','hard'].map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} required
                className="input-field resize-none h-20 text-sm" placeholder="Problem statement..." />
              <div>
                <label className="block text-xs text-muted mb-1">Starter Code</label>
                <div className="h-36 rounded-xl overflow-hidden border border-white/10">
                  <CodeEditor code={form.starter_code} onChange={v => setForm(f => ({ ...f, starter_code: v }))} language={form.language} height="100%" />
                </div>
              </div>
              <div>
                <label className="block text-xs text-muted mb-1">Expected Output</label>
                <input value={form.expected_output} onChange={e => setForm(f => ({ ...f, expected_output: e.target.value }))}
                  className="input-field text-sm font-mono" placeholder="Expected output for test cases" />
              </div>
              <div>
                <label className="block text-xs text-muted mb-1">Test Inputs (one per line)</label>
                <textarea value={form.test_cases} onChange={e => setForm(f => ({ ...f, test_cases: e.target.value }))}
                  className="input-field resize-none h-16 text-sm font-mono" placeholder="5&#10;10&#10;15" />
              </div>
              <select value={form.language} onChange={e => setForm(f => ({ ...f, language: e.target.value }))} className="input-field text-xs py-1.5">
                {['python','c','cpp','java'].map(l => <option key={l} value={l}>{l}</option>)}
              </select>
              <div className="flex gap-2">
                <button type="submit" disabled={saving} className="btn-primary text-sm flex items-center gap-2 py-2">
                  {saving ? <Loader2 size={12} className="animate-spin" /> : <PlusCircle size={12} />} Add
                </button>
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary text-sm py-2">Cancel</button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? <div className="flex justify-center py-10"><Loader2 size={22} className="animate-spin text-synapse-400" /></div> :
       questions.length === 0 ? (
        <div className="card text-center py-10">
          <Code2 size={28} className="text-muted mx-auto mb-2" />
          <p className="text-muted text-sm">No coding questions yet.</p>
        </div>
       ) : (
        <div className="space-y-3">
          {questions.map((q, i) => (
            <div key={q.id} className="card flex gap-4">
              <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center shrink-0 mt-0.5">
                <Code2 size={14} className="text-purple-400" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-ink text-sm">{q.title}</p>
                  <span className={`badge text-[10px] ${q.difficulty === 'easy' ? 'bg-green-500/15 text-green-400' : q.difficulty === 'hard' ? 'bg-red-500/15 text-red-400' : 'bg-amber-500/15 text-amber-400'}`}>
                    {q.difficulty}
                  </span>
                </div>
                <p className="text-xs text-muted mt-0.5 line-clamp-1">{q.description}</p>
              </div>
              <button onClick={() => handleDelete(q.id, q.title)}
                className="p-1.5 rounded-lg text-red-400/50 hover:text-red-400 hover:bg-red-500/10 transition-all shrink-0">
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Quizzes tab ───────────────────────────────────────────────────────────────

function QuizzesTab({ courseId }) {
  const [quizzes,  setQuizzes]  = useState([])
  const [loading,  setLoading]  = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving,   setSaving]   = useState(false)
  const [quizTitle, setQuizTitle] = useState('')
  const [questions, setQs] = useState([{ question: '', options: ['','','',''], correct_index: 0, explanation: '' }])

  useEffect(() => {
    setLoading(true)
    getCourseQuizzes(courseId).then(setQuizzes).catch(() => {}).finally(() => setLoading(false))
  }, [courseId])

  const addQ = () => setQs(prev => [...prev, { question: '', options: ['','','',''], correct_index: 0, explanation: '' }])
  const removeQ = (i) => setQs(prev => prev.filter((_, idx) => idx !== i))
  const updateQ = (i, field, val) => setQs(prev => prev.map((q, idx) => idx === i ? { ...q, [field]: val } : q))
  const updateOption = (qi, oi, val) => setQs(prev => prev.map((q, idx) => idx === qi ? { ...q, options: q.options.map((o, oidx) => oidx === oi ? val : o) } : q))

  const handleAdd = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await addQuiz(courseId, { title: quizTitle, questions, order: quizzes.length })
      const updated = await getCourseQuizzes(courseId)
      setQuizzes(updated)
      setShowForm(false)
      setQuizTitle('')
      setQs([{ question: '', options: ['','','',''], correct_index: 0, explanation: '' }])
      toast.success('Quiz added!')
    } catch { toast.error('Failed') }
    finally { setSaving(false) }
  }

  const handleDelete = async (qid) => {
    if (!confirm('Delete this quiz?')) return
    try { await deleteQuiz(courseId, qid); setQuizzes(prev => prev.filter(q => q.id !== qid)); toast.success('Deleted') }
    catch { toast.error('Failed') }
  }

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-ink">{quizzes.length} Quiz{quizzes.length !== 1 ? 'zes' : ''}</h3>
        <button onClick={() => setShowForm(v => !v)} className="btn-primary text-sm flex items-center gap-2 py-2 px-4">
          <PlusCircle size={14} /> Add Quiz
        </button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="card mb-5 border-synapse-500/20">
            <h4 className="font-medium text-ink mb-3">New Quiz</h4>
            <form onSubmit={handleAdd} className="space-y-4">
              <input value={quizTitle} onChange={e => setQuizTitle(e.target.value)} required
                className="input-field text-sm" placeholder="Quiz title" />

              {questions.map((q, i) => (
                <div key={i} className="bg-surface2/50 border border-white/5 rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted uppercase">Q{i + 1}</span>
                    {questions.length > 1 && (
                      <button type="button" onClick={() => removeQ(i)} className="text-red-400/60 hover:text-red-400 text-xs">Remove</button>
                    )}
                  </div>
                  <input value={q.question} onChange={e => updateQ(i, 'question', e.target.value)} required
                    className="input-field text-sm" placeholder="Question text" />
                  <div className="grid grid-cols-2 gap-2">
                    {q.options.map((opt, oi) => (
                      <div key={oi} className="flex items-center gap-2">
                        <input type="radio" name={`correct-${i}`} checked={q.correct_index === oi}
                          onChange={() => updateQ(i, 'correct_index', oi)} className="accent-synapse-500" />
                        <input value={opt} onChange={e => updateOption(i, oi, e.target.value)}
                          className="input-field py-1.5 text-xs flex-1" placeholder={`Option ${oi + 1}`} />
                      </div>
                    ))}
                  </div>
                  <input value={q.explanation} onChange={e => updateQ(i, 'explanation', e.target.value)}
                    className="input-field py-1.5 text-xs" placeholder="Explanation (optional)" />
                </div>
              ))}

              <button type="button" onClick={addQ} className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1">
                <PlusCircle size={12} /> Add Question
              </button>
              <div className="flex gap-2">
                <button type="submit" disabled={saving} className="btn-primary text-sm flex items-center gap-2 py-2">
                  {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save Quiz
                </button>
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary text-sm py-2">Cancel</button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {loading ? <div className="flex justify-center py-10"><Loader2 size={22} className="animate-spin text-synapse-400" /></div> :
       quizzes.length === 0 ? (
        <div className="card text-center py-10">
          <HelpCircle size={28} className="text-muted mx-auto mb-2" />
          <p className="text-muted text-sm">No quizzes yet.</p>
        </div>
       ) : (
        <div className="space-y-3">
          {quizzes.map(qz => (
            <div key={qz.id} className="card flex items-center gap-4">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                <HelpCircle size={14} className="text-amber-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-ink text-sm">{qz.title}</p>
                <p className="text-xs text-muted">{qz.questions?.length || 0} questions</p>
              </div>
              <button onClick={() => handleDelete(qz.id)} className="p-1.5 rounded-lg text-red-400/50 hover:text-red-400 hover:bg-red-500/10 transition-all">
                <Trash2 size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Students tab ─────────────────────────────────────────────────────────────

function StudentsTab({ courseId }) {
  const [students, setStudents] = useState([])
  const [loading,  setLoading]  = useState(true)

  const fetchStudents = useCallback(async () => {
    setLoading(true)
    try {
      setStudents(await getCourseStudents(courseId))
    } catch {
      toast.error('Could not load students')
    } finally {
      setLoading(false)
    }
  }, [courseId])

  useEffect(() => { fetchStudents() }, [fetchStudents])

  if (loading) return (
    <div className="flex justify-center py-10"><Loader2 size={22} className="animate-spin text-synapse-400" /></div>
  )

  if (students.length === 0) return (
    <div className="card text-center py-14 max-w-md">
      <Users size={32} className="text-muted mx-auto mb-3" />
      <p className="text-muted font-medium">No students enrolled yet</p>
      <p className="text-muted text-sm mt-1">Students will appear here once they enroll in this published course.</p>
    </div>
  )

  const fmt = (pct) => pct == null ? '—' : `${pct}%`

  return (
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-semibold text-ink">
          {students.length} Student{students.length !== 1 ? 's' : ''} Enrolled
        </h3>
        <button onClick={fetchStudents} className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5">
          <RefreshCw size={12} /> Refresh progress
        </button>
      </div>

      <div className="card overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/5 bg-white/2">
                <th className="text-left text-[10px] text-muted uppercase tracking-wider px-5 py-2.5">Student</th>
                <th className="text-left text-[10px] text-muted uppercase tracking-wider px-3 py-2.5">Overall</th>
                <th className="text-left text-[10px] text-muted uppercase tracking-wider px-3 py-2.5">Lessons</th>
                <th className="text-left text-[10px] text-muted uppercase tracking-wider px-3 py-2.5">Quizzes</th>
                <th className="text-left text-[10px] text-muted uppercase tracking-wider px-3 py-2.5">Questions</th>
                <th className="text-left text-[10px] text-muted uppercase tracking-wider px-4 py-2.5">Enrolled</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {students.map((s, i) => {
                const p = s.progress || {}
                return (
                  <tr key={s.userId || i} className="hover:bg-white/[0.015] transition-colors">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-synapse-600/60 to-cyan-600/60 flex items-center justify-center text-xs font-bold text-white">
                          {(s.studentName || '?')[0].toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-ink">{s.studentName || '—'}</p>
                          <p className="text-xs text-muted">{s.studentEmail}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 bg-white/5 rounded-full overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-synapse-600 to-synapse-400 rounded-full"
                               style={{ width: `${p.overall ?? 0}%` }} />
                        </div>
                        <span className="text-xs font-semibold text-synapse-400">{p.overall ?? 0}%</span>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <span className="text-xs text-muted">{fmt(p.lessonPct)}</span>
                      <p className="text-[10px] text-muted">{p.lessonsCompleted ?? 0}/{p.lessonsTotal ?? 0}</p>
                    </td>
                    <td className="px-3 py-3">
                      <span className="text-xs text-muted">{fmt(p.quizPct)}</span>
                      <p className="text-[10px] text-muted">{p.quizzesCompleted ?? 0}/{p.quizzesTotal ?? 0}</p>
                    </td>
                    <td className="px-3 py-3">
                      <span className="text-xs text-muted">{fmt(p.questionPct)}</span>
                      <p className="text-[10px] text-muted">{p.questionsCompleted ?? 0}/{p.questionsTotal ?? 0}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-muted">
                        {s.enrolledAt ? new Date(s.enrolledAt).toLocaleDateString() : '—'}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-xs text-muted mt-3">
        Overall = average of Lessons, Quizzes and Coding Questions completion. A quiz counts only when
        all its answers were correct; a coding question counts only when the submitted code passes every test case.
      </p>
    </div>
  )
}
