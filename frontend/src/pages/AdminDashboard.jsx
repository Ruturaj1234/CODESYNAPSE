import React, { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Users, Shield, CheckCircle2, XCircle, PauseCircle, Ban,
  Clock, RefreshCw, Search, ChevronDown, AlertTriangle,
  BarChart2, UserCheck, UserX, Loader2,
} from 'lucide-react'
import PageLayout from '../components/layout/PageLayout'
import { useAuth } from '../context/AuthContext'
import { getAdminStats, getAdminUsers, handleApproval } from '../services/api'
import toast from 'react-hot-toast'

// ── constants ───────────────────────────────────────────────────────────────

const ROLE_BADGE = {
  admin:      'bg-red-500/20 text-red-400 border-red-500/25',
  instructor: 'bg-amber-500/20 text-amber-400 border-amber-500/25',
  student:    'bg-synapse-500/20 text-synapse-400 border-synapse-500/25',
}

const STATUS_BADGE = {
  active:   'bg-green-500/20 text-green-400',
  pending:  'bg-amber-500/20 text-amber-400',
  on_hold:  'bg-blue-500/20 text-blue-400',
  rejected: 'bg-red-500/20 text-red-400',
  inactive: 'bg-primary/15 text-muted',
}

const STATUS_ICON = {
  active:   CheckCircle2,
  pending:  Clock,
  on_hold:  PauseCircle,
  rejected: XCircle,
  inactive: Ban,
}

const FILTER_TABS = [
  { key: 'all',        label: 'All' },
  { key: 'pending',    label: 'Pending' },
  { key: 'on_hold',    label: 'On Hold' },
  { key: 'rejected',   label: 'Rejected' },
  { key: 'active',     label: 'Active' },
  { key: 'inactive',   label: 'Inactive' },
]

// ── component ───────────────────────────────────────────────────────────────

export default function AdminDashboard() {
  const { profile } = useAuth()
  const [users,   setUsers]   = useState([])
  const [stats,   setStats]   = useState(null)
  const [loading, setLoading] = useState(true)
  const [filter,  setFilter]  = useState('all')
  const [search,  setSearch]  = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [acting,  setActing]  = useState(null)      // uid of row being actioned
  const [rejectModal, setRejectModal] = useState(null) // { uid, action }

  const fetchAll = useCallback(async () => {
    setLoading(true)
    try {
      const [u, s] = await Promise.all([getAdminUsers(), getAdminStats()])
      setUsers(u)
      setStats(s)
    } catch {
      toast.error('Failed to load users')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchAll() }, [fetchAll])

  const doAction = async (uid, action, reason = null) => {
    setActing(uid)
    try {
      await handleApproval(uid, action, reason)
      toast.success(`User ${action}d successfully`)
      await fetchAll()
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Action failed')
    } finally {
      setActing(null)
      setRejectModal(null)
    }
  }

  // Filter logic
  const filtered = users.filter(u => {
    const matchStatus = filter === 'all' || u.status === filter
    const matchRole   = roleFilter === 'all' || u.role === roleFilter
    const matchSearch = !search ||
      u.name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase())
    return matchStatus && matchRole && matchSearch
  })

  const instructors = filtered.filter(u => u.role === 'instructor')
  const others      = filtered.filter(u => u.role !== 'instructor')

  return (
    <PageLayout>
      <div className="max-w-screen-xl mx-auto px-6 py-8">

        {/* Header — hero band */}
        <div className="relative overflow-hidden rounded-3xl border border-line/70 bg-surface p-7 mb-8">
          <div className="absolute inset-0 bg-gradient-to-br from-red-500/10 via-transparent to-primary/12 pointer-events-none" />
          <div className="relative flex items-center justify-between gap-4 flex-wrap">
            <div>
              <span className="badge bg-red-500/15 border border-red-500/30 text-red-400 mb-2">
                <Shield size={11} /> Platform control
              </span>
              <h1 className="text-3xl font-black tracking-tight text-ink">Admin Dashboard</h1>
              <p className="text-muted text-sm mt-1">Welcome back, {profile?.name}</p>
            </div>
            <button
              onClick={fetchAll}
              disabled={loading}
              className="btn-secondary flex items-center gap-2 text-sm"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        </div>

        {/* Stats cards */}
        {stats && <StatsRow stats={stats} />}

        {/* Search + filters */}
        <div className="flex flex-wrap gap-3 mb-5 mt-8">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name or email..."
              className="input-field pl-10 py-2 text-sm"
            />
          </div>

          {/* Status tabs */}
          <div className="flex gap-1.5 flex-wrap">
            {FILTER_TABS.map(({ key, label }) => {
              const count = key === 'all' ? users.length :
                users.filter(u => u.status === key).length
              return (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all
                    ${filter === key
                      ? 'bg-synapse-600 text-white'
                      : 'bg-white/5 text-muted hover:bg-white/10 border border-white/5'}`}
                >
                  {label}
                  <span className="ml-1.5 opacity-60">({count})</span>
                </button>
              )
            })}
          </div>

          {/* Role filter */}
          <select
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
            className="bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-ink outline-none"
          >
            <option value="all">All Roles</option>
            <option value="student">Students</option>
            <option value="instructor">Instructors</option>
            <option value="admin">Admins</option>
          </select>
        </div>

        {/* Users table */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={28} className="animate-spin text-synapse-400" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="card text-center py-14">
            <Users size={32} className="text-muted mx-auto mb-3" />
            <p className="text-muted">No users match your filters</p>
          </div>
        ) : (
          <>
            {/* Instructors section */}
            {instructors.length > 0 && (
              <div className="mb-6">
                <h2 className="text-xs font-semibold text-muted uppercase tracking-wider mb-3 flex items-center gap-2">
                  <UserCheck size={13} /> Instructors ({instructors.length})
                </h2>
                <UserTable
                  users={instructors}
                  acting={acting}
                  onAction={doAction}
                  onRejectModal={setRejectModal}
                />
              </div>
            )}

            {/* Other users */}
            {others.length > 0 && (
              <div>
                <h2 className="text-xs font-semibold text-muted uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Users size={13} /> Other Users ({others.length})
                </h2>
                <UserTable
                  users={others}
                  acting={acting}
                  onAction={doAction}
                  onRejectModal={setRejectModal}
                  compact
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* Reject / Hold modal */}
      <AnimatePresence>
        {rejectModal && (
          <ReasonModal
            action={rejectModal.action}
            onConfirm={(reason) => doAction(rejectModal.uid, rejectModal.action, reason)}
            onCancel={() => setRejectModal(null)}
          />
        )}
      </AnimatePresence>
    </PageLayout>
  )
}

// ── Stats row ────────────────────────────────────────────────────────────────

function StatsRow({ stats }) {
  const cards = [
    { label: 'Total Users',  val: stats.total,       color: 'text-ink',         tint: 'from-primary/20 to-primary/5',     icon: Users },
    { label: 'Students',     val: stats.students,    color: 'text-primary',     tint: 'from-primary/25 to-primary/5',     icon: Users },
    { label: 'Instructors',  val: stats.instructors, color: 'text-amber-400',   tint: 'from-amber-500/20 to-amber-500/5', icon: UserCheck },
    { label: 'Pending',      val: stats.pending,     color: 'text-amber-400',   tint: 'from-amber-500/25 to-amber-500/5', icon: Clock, pulse: stats.pending > 0 },
    { label: 'Approved',     val: stats.approved,    color: 'text-emerald-400', tint: 'from-emerald-500/20 to-emerald-500/5', icon: CheckCircle2 },
    { label: 'Rejected',     val: stats.rejected,    color: 'text-red-400',     tint: 'from-red-500/20 to-red-500/5',     icon: XCircle },
    { label: 'On Hold',      val: stats.on_hold,     color: 'text-accent',      tint: 'from-accent/20 to-accent/5',       icon: PauseCircle },
    { label: 'Inactive',     val: stats.inactive,    color: 'text-muted',       tint: 'from-line/40 to-line/10',          icon: Ban },
  ]
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
      {cards.map(({ label, val, color, tint, icon: Icon, pulse }, i) => (
        <motion.div key={label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
          className={`relative overflow-hidden rounded-2xl border bg-surface py-3.5 px-4
            ${pulse && val > 0 ? 'border-amber-500/40 ring-1 ring-amber-500/25' : 'border-line'}`}>
          <div className={`absolute -right-3 -top-3 w-14 h-14 rounded-full bg-gradient-to-br ${tint} blur-lg opacity-60 pointer-events-none`} />
          <div className="relative flex items-center justify-between mb-1">
            <span className="text-[10px] text-muted uppercase tracking-wide leading-tight">{label}</span>
            <div className={`w-6 h-6 rounded-lg bg-gradient-to-br ${tint} border border-line/70 flex items-center justify-center`}>
              <Icon size={11} className={`${color} ${pulse && val > 0 ? 'animate-pulse' : ''}`} />
            </div>
          </div>
          <p className={`relative text-xl font-bold ${color}`}>{val}</p>
        </motion.div>
      ))}
    </div>
  )
}

// ── User table ───────────────────────────────────────────────────────────────

function UserTable({ users, acting, onAction, onRejectModal, compact = false }) {
  return (
    <div className="card overflow-hidden p-0">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-white/5 bg-white/2">
              <th className="text-left text-[10px] text-muted uppercase tracking-wider px-5 py-2.5">User</th>
              <th className="text-left text-[10px] text-muted uppercase tracking-wider px-4 py-2.5">Role</th>
              <th className="text-left text-[10px] text-muted uppercase tracking-wider px-4 py-2.5">Status</th>
              {!compact && <th className="text-left text-[10px] text-muted uppercase tracking-wider px-4 py-2.5">Registered</th>}
              <th className="text-left text-[10px] text-muted uppercase tracking-wider px-4 py-2.5">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {users.map((u, i) => (
              <UserRow
                key={u.uid || i}
                user={u}
                acting={acting === u.uid}
                compact={compact}
                onAction={onAction}
                onRejectModal={onRejectModal}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function UserRow({ user: u, acting, compact, onAction, onRejectModal }) {
  const StatusIcon = STATUS_ICON[u.status] || Clock
  const isLoading  = acting

  const registeredDate = u.createdAt
    ? new Date(u.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    : '—'

  return (
    <motion.tr
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="hover:bg-white/[0.015] transition-colors"
    >
      {/* User info */}
      <td className="px-5 py-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-synapse-600/80 to-cyber-500/60 flex items-center justify-center text-xs font-bold text-white shrink-0">
            {(u.name || u.email || '?')[0].toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink truncate max-w-[160px]">{u.name || '—'}</p>
            <p className="text-xs text-muted truncate max-w-[160px]">{u.email}</p>
          </div>
        </div>
      </td>

      {/* Role */}
      <td className="px-4 py-3">
        <span className={`badge border ${ROLE_BADGE[u.role] || 'bg-primary/15 text-muted border-line/20'} text-xs`}>
          {u.role}
        </span>
      </td>

      {/* Status */}
      <td className="px-4 py-3">
        <div className="flex flex-col gap-0.5">
          <span className={`badge ${STATUS_BADGE[u.status] || 'bg-primary/15 text-muted'} text-xs flex items-center gap-1 w-fit`}>
            <StatusIcon size={10} />
            {u.status?.replace('_', ' ')}
          </span>
          {u.rejectionReason && (
            <p className="text-[10px] text-red-400/70 max-w-[140px] truncate" title={u.rejectionReason}>
              {u.rejectionReason}
            </p>
          )}
          {u.holdReason && (
            <p className="text-[10px] text-blue-400/70 max-w-[140px] truncate" title={u.holdReason}>
              {u.holdReason}
            </p>
          )}
        </div>
      </td>

      {/* Registered date */}
      {!compact && (
        <td className="px-4 py-3">
          <span className="text-xs text-muted">{registeredDate}</span>
        </td>
      )}

      {/* Actions */}
      <td className="px-4 py-3">
        {u.role === 'admin' ? (
          <span className="text-xs text-muted italic">— admin —</span>
        ) : (
          <div className="flex items-center gap-1.5 flex-wrap">
            {isLoading ? (
              <Loader2 size={14} className="animate-spin text-synapse-400" />
            ) : (
              <>
                {/* Approve — show for pending, on_hold, rejected */}
                {['pending', 'on_hold', 'rejected', 'inactive'].includes(u.status) && (
                  <ActionBtn
                    color="green"
                    icon={CheckCircle2}
                    label="Approve"
                    onClick={() => onAction(u.uid, 'approve')}
                  />
                )}

                {/* Hold — show for pending */}
                {u.status === 'pending' && (
                  <ActionBtn
                    color="blue"
                    icon={PauseCircle}
                    label="Hold"
                    onClick={() => onRejectModal({ uid: u.uid, action: 'hold' })}
                  />
                )}

                {/* Reject — show for pending, on_hold */}
                {['pending', 'on_hold'].includes(u.status) && (
                  <ActionBtn
                    color="red"
                    icon={XCircle}
                    label="Reject"
                    onClick={() => onRejectModal({ uid: u.uid, action: 'reject' })}
                  />
                )}

                {/* Deactivate — show for active accounts */}
                {u.status === 'active' && (
                  <ActionBtn
                    color="slate"
                    icon={Ban}
                    label="Deactivate"
                    onClick={() => onAction(u.uid, 'deactivate')}
                  />
                )}
              </>
            )}
          </div>
        )}
      </td>
    </motion.tr>
  )
}

function ActionBtn({ color, icon: Icon, label, onClick }) {
  const styles = {
    green: 'bg-green-500/15 text-green-400 hover:bg-green-500/25 border-green-500/20',
    blue:  'bg-blue-500/15  text-blue-400  hover:bg-blue-500/25  border-blue-500/20',
    red:   'bg-red-500/15   text-red-400   hover:bg-red-500/25   border-red-500/20',
    slate: 'bg-primary/10 text-muted hover:bg-slate-500/25 border-line/20',
  }
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg border transition-all font-medium ${styles[color]}`}
    >
      <Icon size={11} />
      {label}
    </button>
  )
}

// ── Reason modal ─────────────────────────────────────────────────────────────

function ReasonModal({ action, onConfirm, onCancel }) {
  const [reason, setReason] = useState('')
  const isReject = action === 'reject'

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center px-4 bg-black/60 backdrop-blur-sm"
      onClick={onCancel}
    >
      <motion.div
        initial={{ scale: 0.92, y: 10 }}
        animate={{ scale: 1, y: 0 }}
        exit={{ scale: 0.92, y: 10 }}
        className="card w-full max-w-md"
        onClick={e => e.stopPropagation()}
      >
        <div className={`flex items-center gap-3 mb-4`}>
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isReject ? 'bg-red-500/15' : 'bg-blue-500/15'}`}>
            {isReject ? <XCircle size={20} className="text-red-400" /> : <PauseCircle size={20} className="text-blue-400" />}
          </div>
          <div>
            <h3 className="font-bold text-ink capitalize">{action} Instructor</h3>
            <p className="text-xs text-muted">
              {isReject ? 'Provide a reason for the rejection (optional)' : 'Provide a note for the hold (optional)'}
            </p>
          </div>
        </div>

        <textarea
          value={reason}
          onChange={e => setReason(e.target.value)}
          placeholder={isReject
            ? 'e.g. Insufficient credentials or incomplete application...'
            : 'e.g. Requires additional documentation...'}
          className="input-field resize-none h-24 text-sm mb-4"
        />

        <div className="flex gap-3">
          <button
            onClick={() => onConfirm(reason || null)}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium transition-all
              ${isReject
                ? 'bg-red-600 hover:bg-red-500 text-white'
                : 'bg-blue-600 hover:bg-blue-500 text-white'}`}
          >
            {isReject ? <XCircle size={14} /> : <PauseCircle size={14} />}
            Confirm {action}
          </button>
          <button onClick={onCancel} className="btn-secondary flex-1 py-2.5 text-sm">Cancel</button>
        </div>
      </motion.div>
    </motion.div>
  )
}
