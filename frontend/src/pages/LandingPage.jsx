import React from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Zap, Play, Code2, FlaskConical, Bot, ArrowRight, CheckCircle2, Layers, GitBranch, Cpu } from 'lucide-react'

const FEATURES = [
  {
    icon: Play,
    title: 'Step-by-Step Visualization',
    desc: 'Watch every variable, loop, and function call animate in real time as your code executes.',
    color: 'text-synapse-400 bg-synapse-500/10 border-synapse-500/20',
  },
  {
    icon: Code2,
    title: 'Multi-language Playground',
    desc: 'Write and execute real programs in Python, C, C++, and Java with Monaco Editor.',
    color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20',
  },
  {
    icon: FlaskConical,
    title: 'Data Structure Lab',
    desc: 'Interact with Arrays, Linked Lists, Stacks, Queues, and Trees through animated operations.',
    color: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
  },
  {
    icon: Bot,
    title: 'Multilingual AI Tutor',
    desc: 'Get explanations in English, Hindi, or Marathi from a Gemini-powered AI with voice narration.',
    color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  },
  {
    icon: Layers,
    title: 'Structured Courses',
    desc: 'Follow instructor-created courses with lessons, assignments, and quizzes.',
    color: 'text-green-400 bg-green-500/10 border-green-500/20',
  },
  {
    icon: Cpu,
    title: 'Secure Execution',
    desc: 'Every program runs in an isolated Docker container with resource limits.',
    color: 'text-red-400 bg-red-500/10 border-red-500/20',
  },
]

const LANGS = ['Python', 'C', 'C++', 'Java']

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-base overflow-x-hidden">
      {/* Nav */}
      <nav className="fixed top-0 left-0 right-0 z-50 h-16 flex items-center justify-between px-6 max-w-screen-xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-synapse-500 to-cyber-400 flex items-center justify-center">
            <Zap size={16} className="text-white" />
          </div>
          <span className="font-bold text-lg">
            <span className="gradient-text">Code</span>
            <span className="text-ink">Synapse</span>
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/login"    className="text-sm text-muted hover:text-white transition-colors">Sign in</Link>
          <Link to="/register" className="btn-primary text-sm py-2 px-4">Get Started Free</Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative pt-32 pb-20 px-6 max-w-screen-xl mx-auto text-center">
        {/* Background glow */}
        <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-synapse-600/10 blur-3xl rounded-full pointer-events-none" />

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7 }}
        >
          <div className="inline-flex items-center gap-2 bg-synapse-500/10 border border-synapse-500/25 rounded-full px-4 py-1.5 text-sm text-synapse-400 mb-6">
            <Zap size={13} />
            Interactive Programming Education Platform
          </div>

          <h1 className="text-5xl md:text-7xl font-black tracking-tight mb-6 leading-tight">
            See your code
            <br />
            <span className="gradient-text">come alive</span>
          </h1>

          <p className="text-xl text-muted max-w-2xl mx-auto mb-10 leading-relaxed">
            CodeSynapse transforms abstract programs into animated, interactive visualizations.
            Watch every variable, loop, and function call happen in real time.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/register"
              className="btn-primary text-base px-8 py-3.5 flex items-center gap-2 group"
            >
              Start Learning Free
              <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
            </Link>
            <Link to="/login" className="btn-secondary text-base px-8 py-3.5">
              Sign in
            </Link>
          </div>

          {/* Language chips */}
          <div className="flex items-center justify-center gap-3 mt-8">
            <span className="text-xs text-muted">Supports:</span>
            {LANGS.map(l => (
              <span key={l} className="badge bg-white/5 border border-white/10 text-muted text-xs px-3 py-1">
                {l}
              </span>
            ))}
          </div>
        </motion.div>

        {/* Hero visualization mockup */}
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3 }}
          className="mt-16 relative max-w-5xl mx-auto"
        >
          <div className="card overflow-hidden shadow-2xl shadow-black/50">
            {/* Fake IDE chrome */}
            <div className="bg-surface border-b border-white/5 px-4 py-3 flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-red-500/70"></div>
              <div className="w-3 h-3 rounded-full bg-amber-500/70"></div>
              <div className="w-3 h-3 rounded-full bg-green-500/70"></div>
              <span className="ml-3 text-xs text-muted font-mono">playground.py</span>
            </div>
            <div className="grid grid-cols-2 divide-x divide-white/5 h-64">
              {/* Code side */}
              <div className="p-4 font-mono text-sm text-left overflow-hidden">
                {[
                  { line: 1, text: 'def factorial(n):', color: 'text-ink' },
                  { line: 2, text: '    if n <= 1:', color: 'text-muted', indent: true },
                  { line: 3, text: '        return 1', color: 'text-green-400', indent: true },
                  { line: 4, text: '    return n * factorial(n-1)', color: 'text-muted', indent: true },
                  { line: 5, text: '', color: '' },
                  { line: 6, text: 'result = factorial(5)', color: 'text-ink', active: true },
                  { line: 7, text: 'print(result)', color: 'text-ink' },
                ].map(({ line, text, color, active }) => (
                  <div key={line} className={`flex gap-3 ${active ? 'bg-synapse-500/15 rounded px-2 -mx-2 border-l-2 border-synapse-400' : ''}`}>
                    <span className="text-muted w-4 shrink-0">{line}</span>
                    <span className={color}>{text}</span>
                  </div>
                ))}
              </div>

              {/* Viz side */}
              <div className="p-4 flex flex-col gap-3 overflow-hidden">
                <p className="text-xs text-muted uppercase tracking-wider">Variables</p>
                {[
                  { name: 'n', val: '5', color: 'border-blue-500/50 bg-blue-500/10 text-blue-300' },
                  { name: 'result', val: '120', color: 'border-green-500/50 bg-green-500/10 text-green-300', new: true },
                ].map(({ name, val, color, new: isNew }) => (
                  <motion.div
                    key={name}
                    animate={isNew ? { scale: [1, 1.05, 1] } : {}}
                    transition={{ repeat: Infinity, duration: 2 }}
                    className={`flex items-center justify-between rounded-xl border-2 p-3 font-mono ${color}`}
                  >
                    <span className="text-xs opacity-70">{name}</span>
                    <span className="font-bold">{val}</span>
                  </motion.div>
                ))}
                <p className="text-xs text-muted uppercase tracking-wider mt-1">Call Stack</p>
                {['factorial(1)', 'factorial(2)', 'factorial(5)'].map((f, i) => (
                  <div key={i} className={`text-xs font-mono px-3 py-1.5 rounded-lg border
                    ${i === 0 ? 'border-synapse-500/40 bg-synapse-500/10 text-synapse-400' : 'border-white/5 text-muted'}`}>
                    {f}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Glow effects */}
          <div className="absolute -bottom-6 left-1/4 w-48 h-24 bg-synapse-600/20 blur-2xl rounded-full pointer-events-none" />
          <div className="absolute -bottom-6 right-1/4 w-48 h-24 bg-cyber-400/10 blur-2xl rounded-full pointer-events-none" />
        </motion.div>
      </section>

      {/* Features */}
      <section className="py-20 px-6 max-w-screen-xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold tracking-tight mb-3">
            Everything you need to <span className="gradient-text">truly understand</span> code
          </h2>
          <p className="text-muted max-w-xl mx-auto">
            Not just an IDE — an interactive learning environment where programs become visual experiences.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map(({ icon: Icon, title, desc, color }, i) => (
            <motion.div
              key={title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              className="card-hover"
            >
              <div className={`w-10 h-10 rounded-xl border flex items-center justify-center mb-4 ${color}`}>
                <Icon size={18} />
              </div>
              <h3 className="font-semibold text-ink mb-2">{title}</h3>
              <p className="text-muted text-sm leading-relaxed">{desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-6 text-center">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-4xl font-bold mb-4">Ready to see <span className="gradient-text">inside your code?</span></h2>
          <p className="text-muted mb-8">Join CodeSynapse for free and start understanding programming from the inside out.</p>
          <Link to="/register" className="btn-primary text-lg px-10 py-4 inline-flex items-center gap-2">
            <Zap size={18} />
            Start for Free
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-8 px-6 text-center text-muted text-sm">
        <p>© 2024 CodeSynapse. Built for learners, by learners.</p>
      </footer>
    </div>
  )
}
