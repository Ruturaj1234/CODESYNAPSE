import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Zap, Mail, Lock, User, Eye, EyeOff, Loader2, GraduationCap, Briefcase } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import toast from 'react-hot-toast'

export default function RegisterPage() {
  const { register } = useAuth()
  const navigate  = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', role: 'student' })
  const [showPass, setShowPass] = useState(false)
  const [loading,  setLoading]  = useState(false)

  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (form.password !== form.confirm) { toast.error('Passwords do not match'); return }
    if (form.password.length < 6) { toast.error('Password must be at least 6 characters'); return }
    setLoading(true)
    try {
      await register(form.email, form.password, form.name, form.role)
      if (form.role === 'instructor') {
        toast.success('Application submitted! Awaiting admin approval.', { duration: 5000 })
        navigate('/')
      } else {
        toast.success('Welcome to CodeSynapse!')
        navigate('/dashboard')
      }
    } catch (err) {
      toast.error(err.message?.includes('email') ? 'Email already in use' : 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-20">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 right-1/4 w-96 h-96 bg-synapse-600/8 blur-3xl rounded-full" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-synapse-500 to-cyber-400 flex items-center justify-center">
              <Zap size={20} className="text-white" />
            </div>
            <span className="font-bold text-xl">
              <span className="gradient-text">Code</span>
              <span className="text-ink">Synapse</span>
            </span>
          </Link>
          <h1 className="mt-6 text-2xl font-bold text-ink">Create your account</h1>
          <p className="text-muted text-sm mt-1">Start your programming journey today</p>
        </div>

        <div className="card">
          {/* Role selector */}
          <div className="grid grid-cols-2 gap-3 mb-5">
            {[
              { value: 'student',    label: 'Student',    Icon: GraduationCap, desc: 'Learn & practice' },
              { value: 'instructor', label: 'Instructor', Icon: Briefcase,     desc: 'Teach & create' },
            ].map(({ value, label, Icon, desc }) => (
              <button
                key={value}
                type="button"
                onClick={() => setForm(f => ({ ...f, role: value }))}
                className={`flex flex-col items-center gap-1.5 p-4 rounded-xl border-2 transition-all
                  ${form.role === value
                    ? 'border-synapse-500 bg-synapse-500/15 text-synapse-300'
                    : 'border-white/5 bg-surface2/50 text-muted hover:border-white/15'}`}
              >
                <Icon size={20} />
                <span className="text-sm font-semibold">{label}</span>
                <span className="text-[11px] opacity-70">{desc}</span>
              </button>
            ))}
          </div>

          {form.role === 'instructor' && (
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl px-4 py-3 text-xs text-amber-400 mb-4 leading-relaxed">
              <p className="font-semibold mb-0.5">📋 Approval required</p>
              Your account will be created immediately but access to instructor features is granted only after the admin approves your application. You'll be redirected to the homepage after registration.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-ink mb-1.5">Full Name</label>
              <div className="relative">
                <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input type="text" value={form.name} onChange={set('name')} required
                  placeholder="Your full name" className="input-field pl-10" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-ink mb-1.5">Email</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input type="email" value={form.email} onChange={set('email')} required
                  placeholder="you@example.com" className="input-field pl-10" />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-ink mb-1.5">Password</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input type={showPass ? 'text' : 'password'} value={form.password} onChange={set('password')}
                  required placeholder="Min. 6 characters" className="input-field pl-10 pr-10" />
                <button type="button" onClick={() => setShowPass(v => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink">
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-ink mb-1.5">Confirm Password</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input type="password" value={form.confirm} onChange={set('confirm')}
                  required placeholder="Repeat password" className="input-field pl-10" />
              </div>
            </div>

            <button type="submit" disabled={loading}
              className="btn-primary w-full flex items-center justify-center gap-2 py-3">
              {loading ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />}
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <p className="text-center text-sm text-muted mt-5">
            Already have an account?{' '}
            <Link to="/login" className="text-synapse-400 hover:text-synapse-300 font-medium">Sign in</Link>
          </p>
        </div>
      </motion.div>
    </div>
  )
}
