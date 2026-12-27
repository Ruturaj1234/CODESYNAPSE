import React, { useState, useEffect, useCallback } from 'react'
import { useParams, Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  BookOpen, Play, ChevronRight, Loader2, ArrowLeft, Users,
  CheckCircle2, XCircle, Code2, HelpCircle, Edit3, History,
} from 'lucide-react'
import PageLayout   from '../components/layout/PageLayout'
import CodeEditor   from '../components/editor/CodeEditor'
import { useAuth } from '../context/AuthContext'
import {
  getCourse, getCourseLessons, getCourseQuestions, getCourseQuizzes,
  enrollCourse, getEnrollmentStatus, completeLesson,
  submitQuizAttempt, getQuizAttempts, submitQuestionAttempt,
} from '../services/api'
import toast from 'react-hot-toast'

const LANG_EMOJI = { python: '🐍', c: '⚙️', cpp: '🔧', java: '☕' }

export default function CourseDetailPage() {
  const { id } = useParams()
  const { role } = useAuth()

  const isStudent = role === 'student'
  const isInstructor = role === 'instructor' || role === 'admin'

  const [course,    setCourse]    = useState(null)
  const [lessons,   setLessons]   = useState([])
  const [questions, setQuestions] = useState([])
  const [quizzes,   setQuizzes]   = useState([])
  const [loading,   setLoading]   = useState(true)
  const [enrolled,  setEnrolled]  = useState(false)
  const [enrolling, setEnrolling] = useState(false)
  const [activeLesson, setActiveLesson] = useState(null)
  const [completedIds, setCompletedIds] = useState([])
  const [progress, setProgress] = useState(null)   // {overall, lessonPct, quizPct, questionPct, counts}
  const [activeTab, setActiveTab] = useState('lessons')

  const applyProgress = useCallback((p) => {
    if (!p) return
    setProgress(p)
    if (Array.isArray(p.completedLessons)) setCompletedIds(p.completedLessons)
  }, [])

  useEffect(() => {
    setLoading(true)
    Promise.all([
      getCourse(id),
      getCourseLessons(id),
      getCourseQuestions(id),
      getCourseQuizzes(id),
      getEnrollmentStatus(id),
    ])
      .then(([c, l, q, qz, es]) => {
        setCourse(c); setLessons(l); setQuestions(q); setQuizzes(qz)
        setEnrolled(es.enrolled)
        if (es.data?.completedLessons) setCompletedIds(es.data.completedLessons)
        if (es.progress) applyProgress(es.progress)
        if (l.length > 0) setActiveLesson(l[0])
      })
      .catch(() => toast.error('Could not load course'))
      .finally(() => setLoading(false))
  }, [id, applyProgress])

  const handleEnroll = async () => {
    setEnrolling(true)
    try {
      await enrollCourse(id)
      setEnrolled(true)
      toast.success('Enrolled!')
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Enrollment failed')
    } finally { setEnrolling(false) }
  }

  const handleCompleteLesson = async (lessonId) => {
    if (!isStudent || !enrolled || completedIds.includes(lessonId)) return
    try {
      const breakdown = await completeLesson(id, lessonId)
      applyProgress(breakdown)
      toast.success('Lesson complete!')
    } catch { toast.error('Could not mark lesson complete') }
  }

  if (loading) return (
    <PageLayout>
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 size={28} className="animate-spin text-synapse-400" />
      </div>
    </PageLayout>
  )

  if (!course) return (
    <PageLayout>
      <div className="max-w-2xl mx-auto px-6 py-16 text-center">
        <p className="text-muted">Course not found.</p>
        <Link to="/courses" className="btn-primary mt-4 inline-flex">Back to Courses</Link>
      </div>
    </PageLayout>
  )

  return (
    <PageLayout>
      <div className="max-w-screen-xl mx-auto px-6 py-6">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-muted mb-5">
          <Link to="/courses" className="hover:text-ink flex items-center gap-1">
            <ArrowLeft size={13} /> Courses
          </Link>
          <ChevronRight size={13} />
          <span className="text-ink truncate max-w-[200px]">{course.title}</span>
        </div>

        <div className="grid lg:grid-cols-4 gap-6">
          {/* Sidebar */}
          <div className="lg:col-span-1">
            <div className="card sticky top-20 space-y-4">
              <div>
                <div className="flex gap-2 mb-2 flex-wrap">
                  <span className="badge bg-synapse-500/15 text-synapse-400">{LANG_EMOJI[course.language]} {course.language}</span>
                  <span className="badge bg-white/10 text-muted capitalize">{course.level}</span>
                </div>
                <h2 className="font-bold text-ink leading-snug">{course.title}</h2>
                <p className="text-xs text-muted mt-1 leading-relaxed">{course.description}</p>
              </div>

              {/* Progress — overall + three sections (students only) */}
              {isStudent && enrolled && progress && (
                <div className="space-y-2">
                  <div>
                    <div className="flex justify-between text-xs text-muted mb-1">
                      <span>Overall Progress</span>
                      <span>{progress.overall}%</span>
                    </div>
                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                      <motion.div className="h-full bg-gradient-to-r from-synapse-600 to-synapse-400 rounded-full"
                        initial={{ width: 0 }} animate={{ width: `${progress.overall}%` }} transition={{ duration: 0.5 }} />
                    </div>
                  </div>
                  <SectionBar label="Lessons"   pct={progress.lessonPct}   detail={`${progress.lessonsCompleted}/${progress.lessonsTotal}`} />
                  <SectionBar label="Quizzes"   pct={progress.quizPct}     detail={`${progress.quizzesCompleted}/${progress.quizzesTotal}`} />
                  <SectionBar label="Questions" pct={progress.questionPct} detail={`${progress.questionsCompleted}/${progress.questionsTotal}`} />
                </div>
              )}

              {/* Enrollment — students only */}
              {isStudent && !enrolled && (
                <button onClick={handleEnroll} disabled={enrolling}
                  className="btn-primary w-full flex items-center justify-center gap-2 text-sm">
                  {enrolling ? <Loader2 size={13} className="animate-spin" /> : <Users size={13} />}
                  {enrolling ? 'Enrolling...' : 'Enroll Free'}
                </button>
              )}
              {isStudent && enrolled && (
                <div className="flex items-center gap-2 text-green-400 text-sm font-medium">
                  <CheckCircle2 size={15} /> Enrolled
                </div>
              )}
              {isInstructor && (
                <p className="text-xs text-muted leading-relaxed">
                  Instructor view — course information only. Enrollment is available to student accounts.
                </p>
              )}

              {isInstructor && course.instructorId && (
                <Link to={`/instructor/course/${id}`}
                  className="flex items-center gap-2 text-xs text-synapse-400 hover:text-synapse-300 transition-colors">
                  <Edit3 size={12} /> Manage this course
                </Link>
              )}

              <div className="text-xs text-muted space-y-1 pt-2 border-t border-white/5">
                <p>{lessons.length} lessons</p>
                <p>{questions.length} coding questions</p>
                <p>{quizzes.length} quizzes</p>
                <p>{course.enrollmentCount || 0} students enrolled</p>
              </div>
            </div>
          </div>

          {/* Main content */}
          <div className="lg:col-span-3">
            <div className="flex gap-1 border-b border-white/5 mb-5 overflow-x-auto">
              {[
                { key: 'lessons',   label: `Lessons (${lessons.length})`,      icon: BookOpen },
                { key: 'questions', label: `Questions (${questions.length})`,  icon: Code2 },
                { key: 'quizzes',   label: `Quizzes (${quizzes.length})`,     icon: HelpCircle },
              ].map(({ key, label, icon: Icon }) => (
                <button key={key} onClick={() => setActiveTab(key)}
                  className={`flex items-center gap-2 px-4 py-2 text-sm font-medium whitespace-nowrap border-b-2 transition-all
                    ${activeTab === key ? 'border-synapse-500 text-synapse-400' : 'border-transparent text-muted hover:text-ink'}`}>
                  <Icon size={13} /> {label}
                </button>
              ))}
            </div>

            {activeTab === 'lessons' && (
              <LessonViewer lessons={lessons} activeLesson={activeLesson} setActiveLesson={setActiveLesson}
                completedIds={completedIds} isStudent={isStudent} enrolled={enrolled}
                onComplete={handleCompleteLesson} />
            )}
            {activeTab === 'questions' && (
              <QuestionsViewer courseId={id} questions={questions} isStudent={isStudent} enrolled={enrolled}
                completedIds={progress?.completedQuestions || []} onProgress={applyProgress} />
            )}
            {activeTab === 'quizzes' && (
              <QuizzesViewer courseId={id} quizzes={quizzes} isStudent={isStudent} enrolled={enrolled}
                onProgress={applyProgress} />
            )}
          </div>
        </div>
      </div>
    </PageLayout>
  )
}

function SectionBar({ label, pct, detail }) {
  const value = pct == null ? 0 : pct
  const absent = pct == null
  return (
    <div>
      <div className="flex justify-between text-[11px] text-muted mb-0.5">
        <span>{label}</span>
        <span>{absent ? '—' : `${pct}% · ${detail}`}</span>
      </div>
      <div className="h-1 bg-white/5 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${absent ? '' : 'bg-synapse-500/70'}`}
          style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

// ── Lesson viewer ────────────────────────────────────────────────────────────

function LessonViewer({ lessons, activeLesson, setActiveLesson, completedIds, isStudent, enrolled, onComplete }) {
  const [editCode, setEditCode] = useState('')
  const [runOutput, setRunOutput] = useState('')
  const [runError,  setRunError]  = useState(null)
  const [runLoading, setRunLoading] = useState(false)

  useEffect(() => {
    if (activeLesson) setEditCode(activeLesson.code_example || '')
    setRunOutput(''); setRunError(null)
  }, [activeLesson?.id])

  const handleRun = async () => {
    if (!editCode.trim()) return
    setRunLoading(true); setRunOutput(''); setRunError(null)
    try {
      const { runCode } = await import('../services/api')
      const res = await runCode(activeLesson.language || 'python', editCode)
      setRunOutput(res.output || '')
      setRunError(res.error || null)
    } catch { setRunError('Execution failed — is the backend running?') }
    finally { setRunLoading(false) }
  }

  if (lessons.length === 0) return (
    <div className="card text-center py-14">
      <BookOpen size={32} className="text-muted mx-auto mb-3" />
      <p className="text-muted">No lessons added yet.</p>
    </div>
  )

  return (
    <div className="grid md:grid-cols-3 gap-4">
      <div className="space-y-2">
        {lessons.map((l, i) => {
          const done = completedIds.includes(l.id)
          const isActive = activeLesson?.id === l.id
          return (
            <button key={l.id} onClick={() => setActiveLesson(l)}
              className={`w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all
                ${isActive ? 'bg-synapse-500/15 border border-synapse-500/30 text-synapse-300'
                           : 'hover:bg-white/5 text-muted'}`}>
              <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 text-[10px] font-bold
                ${done ? 'border-green-500 bg-green-500/20 text-green-400' : isActive ? 'border-synapse-500 text-synapse-400' : 'border-line text-muted'}`}>
                {done ? <CheckCircle2 size={12} /> : i + 1}
              </div>
              <span className="truncate">{l.title}</span>
            </button>
          )
        })}
      </div>

      <div className="md:col-span-2 space-y-4">
        {activeLesson ? (
          <>
            <div className="card">
              <h3 className="font-bold text-ink text-lg mb-3">{activeLesson.title}</h3>
              <div className="text-muted text-sm leading-relaxed whitespace-pre-wrap">{activeLesson.content}</div>
            </div>

            {activeLesson.code_example && (
              <div className="card">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-muted uppercase tracking-wide">Code Example</span>
                  <button onClick={handleRun} disabled={runLoading}
                    className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-500 text-white font-medium transition-all disabled:opacity-50">
                    {runLoading ? <Loader2 size={11} className="animate-spin" /> : <Play size={11} className="fill-white" />}
                    {runLoading ? 'Running…' : 'Run'}
                  </button>
                </div>
                <div className="h-48 rounded-xl overflow-hidden border border-white/10">
                  <CodeEditor code={editCode} onChange={setEditCode}
                    language={activeLesson.language || 'python'} height="100%" />
                </div>
                {(runOutput || runError) && (
                  <div className="mt-3">
                    {runOutput && (
                      <pre className="text-xs font-mono text-green-400 bg-black/20 rounded-xl p-3 border border-white/5 whitespace-pre-wrap">
                        {runOutput}
                      </pre>
                    )}
                    {runError && (
                      <pre className="text-xs font-mono text-red-400 bg-red-500/5 rounded-xl p-3 border border-red-500/15 whitespace-pre-wrap mt-2">
                        {runError}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            )}

            {isStudent && enrolled && !completedIds.includes(activeLesson.id) && (
              <button onClick={() => onComplete(activeLesson.id)}
                className="flex items-center gap-2 text-sm text-green-400 hover:text-green-300 bg-green-500/10 border border-green-500/20 hover:bg-green-500/15 px-4 py-2 rounded-xl transition-all font-medium">
                <CheckCircle2 size={14} /> Mark as Complete
              </button>
            )}
            {completedIds.includes(activeLesson.id) && (
              <div className="flex items-center gap-2 text-green-400 text-sm">
                <CheckCircle2 size={14} /> Completed
              </div>
            )}
          </>
        ) : (
          <div className="card text-center py-10">
            <p className="text-muted text-sm">Select a lesson to start learning</p>
          </div>
        )}
      </div>
    </div>
  )
}

// ── Questions viewer (server-verified submission) ────────────────────────────

function QuestionsViewer({ courseId, questions, isStudent, enrolled, completedIds, onProgress }) {
  const [active,    setActive]    = useState(null)
  const [userCode,  setUserCode]  = useState('')
  const [result,    setResult]    = useState(null)   // {passed, output, error, progress}
  const [submitting, setSubmitting] = useState(false)

  const openQuestion = (q) => {
    setActive(q); setUserCode(q.starter_code || ''); setResult(null)
  }

  const handleSubmit = async (q) => {
    if (!userCode.trim()) { toast.error('Write your solution first'); return }
    setSubmitting(true); setResult(null)
    try {
      const res = await submitQuestionAttempt(courseId, q.id, userCode, q.language || 'python')
      setResult(res)
      if (res.progress) onProgress(res.progress)
      if (res.passed) toast.success('All test cases passed!')
      else if (res.error) toast.error(res.error)
      else toast.error('Output did not match the expected result.')
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Submission failed')
    } finally { setSubmitting(false) }
  }

  if (questions.length === 0) return (
    <div className="card text-center py-14">
      <Code2 size={32} className="text-muted mx-auto mb-3" />
      <p className="text-muted">No coding questions yet.</p>
    </div>
  )

  return (
    <div className="space-y-3">
      {questions.map((q, i) => {
        const done = completedIds.includes(q.id)
        return (
          <div key={q.id} className="card">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="font-semibold text-ink text-sm">Q{i + 1}. {q.title}</span>
                  <span className={`badge text-[10px] ${q.difficulty === 'easy' ? 'bg-green-500/15 text-green-400' : q.difficulty === 'hard' ? 'bg-red-500/15 text-red-400' : 'bg-amber-500/15 text-amber-400'}`}>
                    {q.difficulty}
                  </span>
                  {done && (
                    <span className="badge text-[10px] bg-green-500/15 text-green-400">
                      <CheckCircle2 size={10} /> Passed
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted leading-relaxed">{q.description}</p>
              </div>
              {isStudent && enrolled && (
                <button onClick={() => active?.id === q.id ? setActive(null) : openQuestion(q)}
                  className="ml-3 text-xs px-3 py-1.5 rounded-xl bg-synapse-500/15 text-synapse-400 hover:bg-synapse-500/25 transition-all font-medium flex items-center gap-1 shrink-0">
                  <Code2 size={11} /> {active?.id === q.id ? 'Close' : 'Solve'}
                </button>
              )}
            </div>

            <AnimatePresence>
              {active?.id === q.id && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-4 overflow-hidden">
                  <div className="h-52 rounded-xl overflow-hidden border border-white/10 mb-3">
                    <CodeEditor code={userCode} onChange={setUserCode} language={q.language || 'python'} height="100%" />
                  </div>
                  <div className="flex items-center gap-3 mb-3 flex-wrap">
                    <button onClick={() => handleSubmit(q)} disabled={submitting}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-600 hover:bg-green-500 text-white text-sm font-medium transition-all disabled:opacity-50">
                      {submitting ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} className="fill-white" />}
                      {submitting ? 'Checking…' : 'Submit Solution'}
                    </button>
                    {result?.passed === true && (
                      <span className="flex items-center gap-1 text-green-400 text-sm font-semibold">
                        <CheckCircle2 size={14} /> All test cases passed
                      </span>
                    )}
                    {result?.passed === false && (
                      <span className="flex items-center gap-1 text-red-400 text-sm">
                        <XCircle size={14} /> {result.error || 'Not correct yet — try again'}
                      </span>
                    )}
                  </div>
                  {result?.output && (
                    <pre className="text-xs text-green-400 font-mono bg-black/20 rounded-xl p-3 border border-white/5 whitespace-pre-wrap mb-2">
                      {result.output}
                    </pre>
                  )}
                  {result?.passed === false && result?.error && (
                    <pre className="text-xs text-red-400 font-mono bg-red-500/5 rounded-xl p-3 border border-red-500/15 whitespace-pre-wrap">
                      {result.error}
                    </pre>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )
      })}
      {!isStudent && <p className="text-center text-muted text-sm mt-4">Solving is available to enrolled student accounts.</p>}
      {isStudent && !enrolled && <p className="text-center text-muted text-sm mt-4">Enroll in this course to solve the coding questions.</p>}
    </div>
  )
}

// ── Quizzes viewer (history + reattempt) ─────────────────────────────────────

function QuizzesViewer({ courseId, quizzes, isStudent, enrolled, onProgress }) {
  const [active,    setActive]    = useState(null)
  const [answers,   setAnswers]   = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [lastResult, setLastResult] = useState(null)   // {score,total,best,perfect}
  const [attemptInfo, setAttemptInfo] = useState(null) // {attempts,best,attemptCount,lastAnswers}
  const [loadingInfo, setLoadingInfo] = useState(false)

  const openQuiz = async (qz) => {
    setActive(qz); setAnswers({}); setSubmitted(false); setLastResult(null)
    if (isStudent && enrolled) {
      setLoadingInfo(true)
      try {
        setAttemptInfo(await getQuizAttempts(courseId, qz.id))
      } catch { setAttemptInfo(null) }
      finally { setLoadingInfo(false) }
    }
  }

  const handleSubmit = async (qz) => {
    if (Object.keys(answers).length < qz.questions.length) {
      toast.error('Answer every question before submitting')
      return
    }
    const ordered = qz.questions.map((_, i) => answers[i])
    try {
      const res = await submitQuizAttempt(courseId, qz.id, ordered)
      setLastResult(res)
      setSubmitted(true)
      if (res.progress) onProgress(res.progress)
      toast.success(`Scored ${res.score}/${res.total}`)
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Submission failed')
    }
  }

  const retake = () => { setAnswers({}); setSubmitted(false); setLastResult(null) }

  if (quizzes.length === 0) return (
    <div className="card text-center py-14">
      <HelpCircle size={32} className="text-muted mx-auto mb-3" />
      <p className="text-muted">No quizzes yet.</p>
    </div>
  )

  return (
    <div className="space-y-3">
      {quizzes.map(qz => (
        <div key={qz.id} className="card">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold text-ink text-sm">{qz.title}</p>
              <p className="text-xs text-muted">{qz.questions?.length || 0} questions</p>
            </div>
            {isStudent && enrolled && (
              <button onClick={() => active?.id === qz.id ? setActive(null) : openQuiz(qz)}
                className="text-xs px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-400 hover:bg-amber-500/25 transition-all font-medium">
                {active?.id === qz.id ? 'Close' : 'Take Quiz'}
              </button>
            )}
          </div>

          <AnimatePresence>
            {active?.id === qz.id && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-4 overflow-hidden">
                {/* Previous attempts */}
                {loadingInfo ? (
                  <div className="flex justify-center py-2"><Loader2 size={16} className="animate-spin text-muted" /></div>
                ) : attemptInfo && (attemptInfo.attemptCount > 0) ? (
                  <div className="bg-surface2/50 border border-white/5 rounded-xl p-3 mb-4 text-xs text-muted space-y-1">
                    <p className="flex items-center gap-1.5 font-semibold text-ink">
                      <History size={12} /> Previous attempts
                    </p>
                    <p>Attempts: <span className="text-ink font-medium">{attemptInfo.attemptCount}</span>
                       {' '}· Best score: <span className="text-synapse-400 font-medium">
                         {attemptInfo.best ?? '—'}/{qz.questions?.length || 0}</span>
                       {' '}· Status: <span className={attemptInfo.best != null && attemptInfo.best >= (qz.questions?.length || 0) ? 'text-green-400' : 'text-amber-400'}>
                         {attemptInfo.best != null && attemptInfo.best >= (qz.questions?.length || 0) ? 'Completed (perfect)' : 'In progress'}
                       </span>
                    </p>
                  </div>
                ) : null}

                {!submitted ? (
                  <div className="space-y-4">
                    {qz.questions.map((q, i) => (
                      <div key={i} className="bg-surface2/50 border border-white/5 rounded-xl p-4">
                        <p className="text-sm font-medium text-ink mb-3">Q{i + 1}. {q.question}</p>
                        <div className="space-y-2">
                          {q.options.map((opt, oi) => (
                            <button key={oi} onClick={() => setAnswers(a => ({ ...a, [i]: oi }))}
                              className={`w-full text-left text-sm px-4 py-2.5 rounded-xl border transition-all
                                ${answers[i] === oi
                                  ? 'border-synapse-500 bg-synapse-500/15 text-synapse-300'
                                  : 'border-white/5 text-muted hover:bg-white/5'}`}>
                              {String.fromCharCode(65 + oi)}. {opt}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                    <button onClick={() => handleSubmit(qz)} className="btn-primary text-sm flex items-center gap-2">
                      <CheckCircle2 size={14} /> Submit Quiz
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="text-center py-3">
                      <p className="text-3xl font-bold text-synapse-400">
                        {lastResult?.score}/{lastResult?.total}
                      </p>
                      <p className="text-muted text-sm mt-1">
                        Best: {lastResult?.best}/{lastResult?.total} ·{' '}
                        {lastResult?.perfect ? 'Completed — all answers correct' : 'Not complete yet — reattempt to improve'}
                      </p>
                    </div>
                    {qz.questions.map((q, i) => {
                      const correct = answers[i] === q.correct_index
                      return (
                        <div key={i} className={`bg-surface2/50 border rounded-xl p-4 ${correct ? 'border-green-500/20' : 'border-red-500/20'}`}>
                          <p className="text-sm font-medium text-ink mb-2">Q{i + 1}. {q.question}</p>
                          <p className={`text-xs font-medium ${correct ? 'text-green-400' : 'text-red-400'}`}>
                            {correct ? '✓ Correct' : `✗ Wrong — correct answer: ${q.options?.[q.correct_index] ?? '—'}`}
                          </p>
                          {q.explanation && <p className="text-xs text-muted mt-1">{q.explanation}</p>}
                        </div>
                      )
                    })}
                    <button onClick={retake} className="btn-secondary text-sm">Reattempt Quiz</button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
      {!isStudent && <p className="text-center text-muted text-sm mt-4">Quizzes are available to enrolled student accounts.</p>}
      {isStudent && !enrolled && <p className="text-center text-muted text-sm mt-4">Enroll to take quizzes.</p>}
    </div>
  )
}
