import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Clock, XCircle, PauseCircle, Ban, RefreshCw, LogOut,
  Home, CheckCircle2, Mail, AlertTriangle,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import toast from 'react-hot-toast'

const STATUS_CONFIG = {
  pending: {
    icon: Clock,
    iconColor:   'text-amber-400',
    bgColor:     'bg-amber-500/10',
    borderColor: 'border-amber-500/20',
    badgeClass:  'bg-amber-500/15 text-amber-400',
    title:       'Awaiting Admin Approval',
    subtitle:    'Your account is under review',
    description: 'Your instructor application has been submitted successfully. The platform admin will review your registration and approve or reject it. You will be able to access the instructor dashboard once approved.',
    tip:         'This usually takes 1–2 business days.',
  },
  on_hold: {
    icon: PauseCircle,
    iconColor:   'text-blue-400',
    bgColor:     'bg-blue-500/10',
    borderColor: 'border-blue-500/20',
    badgeClass:  'bg-blue-500/15 text-blue-400',
    title:       'Application Under Review',
    subtitle:    'Additional review in progress',
    description: 'Your application is currently being reviewed more closely. The admin may require additional information before making a decision.',
    tip:         'Check back later or contact the platform admin.',
  },
  rejected: {
    icon: XCircle,
    iconColor:   'text-red-400',
    bgColor:     'bg-red-500/10',
    borderColor: 'border-red-500/20',
    badgeClass:  'bg-red-500/15 text-red-400',
    title:       'Application Rejected',
    subtitle:    'Your instructor application was not approved',
    description: 'Unfortunately, your instructor registration has been rejected by the admin. See the reason below if provided.',
    tip:         'You may contact the admin for clarification.',
  },
  inactive: {
    icon: Ban,
    iconColor:   'text-muted',
    bgColor:     'bg-slate-500/10',
    borderColor: 'border-line/20',
    badgeClass:  'bg-primary/10 text-muted',
    title:       'Account Deactivated',
    subtitle:    'Your account has been deactivated',
    description: 'Your instructor account has been deactivated by the platform admin. Access to instructor features is currently restricted.',
    tip:         'Contact the admin if you believe this is an error.',
  },
}

export default function InstructorStatusPage() {
  const { profile, status, logout, refreshProfile } = useAuth()
  const navigate  = useNavigate()
  const [checking, setChecking] = useState(false)

  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.pending
  const Icon = cfg.icon

  const handleCheckStatus = async () => {
    setChecking(true)
    try {
      await refreshProfile()
      toast.success('Status refreshed')
    } catch {
      toast.error('Could not refresh status')
    } finally {
      setChecking(false)
    }
  }

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10 bg-base">
      {/* Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[500px] h-[300px] bg-synapse-600/6 blur-3xl rounded-full" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-lg"
      >
        {/* Status card */}
        <div className={`card border ${cfg.borderColor} relative overflow-hidden`}>
          {/* Subtle top glow strip */}
          <div className={`absolute top-0 left-0 right-0 h-0.5 ${cfg.bgColor}`} />

          {/* Header */}
          <div className="flex items-start gap-5 mb-6">
            <div className={`w-14 h-14 rounded-2xl ${cfg.bgColor} border ${cfg.borderColor} flex items-center justify-center shrink-0`}>
              <Icon size={26} className={cfg.iconColor} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h1 className="text-xl font-bold text-ink">{cfg.title}</h1>
                <span className={`badge ${cfg.badgeClass} text-xs`}>{status?.replace('_', ' ')}</span>
              </div>
              <p className="text-muted text-sm">{cfg.subtitle}</p>
            </div>
          </div>

          {/* Account info strip */}
          <div className="bg-surface2/50 border border-white/5 rounded-xl px-4 py-3 mb-5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-synapse-600 to-cyber-400 flex items-center justify-center text-white font-bold text-sm shrink-0">
              {(profile?.name || 'I')[0].toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink truncate">{profile?.name}</p>
              <p className="text-xs text-muted truncate">{profile?.email}</p>
            </div>
            <span className="ml-auto badge bg-amber-500/15 text-amber-400 text-xs shrink-0">Instructor</span>
          </div>

          {/* Description */}
          <p className="text-muted text-sm leading-relaxed mb-4">{cfg.description}</p>

          {/* Rejection reason */}
          {status === 'rejected' && profile?.rejectionReason && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-red-500/8 border border-red-500/20 rounded-xl px-4 py-3 mb-4"
            >
              <p className="text-xs font-semibold text-red-400 uppercase tracking-wide mb-1">Reason</p>
              <p className="text-sm text-red-300/80">{profile.rejectionReason}</p>
            </motion.div>
          )}

          {/* Hold reason */}
          {status === 'on_hold' && profile?.holdReason && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-blue-500/8 border border-blue-500/20 rounded-xl px-4 py-3 mb-4"
            >
              <p className="text-xs font-semibold text-blue-400 uppercase tracking-wide mb-1">Admin Note</p>
              <p className="text-sm text-blue-300/80">{profile.holdReason}</p>
            </motion.div>
          )}

          {/* Tip */}
          <div className="flex items-start gap-2 bg-surface2/50 border border-white/5 rounded-xl px-3 py-2.5 mb-6">
            <AlertTriangle size={13} className="text-muted mt-0.5 shrink-0" />
            <p className="text-xs text-muted">{cfg.tip}</p>
          </div>

          {/* Action buttons */}
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={handleCheckStatus}
              disabled={checking}
              className="flex-1 flex items-center justify-center gap-2 btn-secondary text-sm py-2.5"
            >
              <RefreshCw size={14} className={checking ? 'animate-spin' : ''} />
              {checking ? 'Checking...' : 'Check Status'}
            </button>

            <Link to="/" className="flex-1 flex items-center justify-center gap-2 btn-secondary text-sm py-2.5">
              <Home size={14} /> Go to Homepage
            </Link>

            <button
              onClick={handleLogout}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium
                         text-red-400 bg-red-500/10 border border-red-500/20 hover:bg-red-500/20 transition-all"
            >
              <LogOut size={14} /> Logout
            </button>
          </div>
        </div>

        {/* Footer note */}
        <p className="text-center text-xs text-muted mt-4">
          Need help? Contact the platform admin at{' '}
          <a href="mailto:admin@codesynapse.dev" className="text-muted hover:text-ink transition-colors">
            admin@codesynapse.dev
          </a>
        </p>
      </motion.div>
    </div>
  )
}
