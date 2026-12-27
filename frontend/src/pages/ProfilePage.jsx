import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { User, Mail, Edit3, Save, Loader2, Shield } from 'lucide-react'
import PageLayout from '../components/layout/PageLayout'
import { useAuth } from '../context/AuthContext'
import { updateProfile } from '../services/api'
import toast from 'react-hot-toast'

export default function ProfilePage() {
  const { user, profile, role, refreshProfile } = useAuth()
  const [editing, setEditing] = useState(false)
  const [form,    setForm]    = useState({ name: profile?.name || '', bio: profile?.bio || '' })
  const [loading, setLoading] = useState(false)

  const handleSave = async () => {
    setLoading(true)
    try {
      await updateProfile(form)
      await refreshProfile()
      toast.success('Profile updated!')
      setEditing(false)
    } catch {
      toast.error('Failed to update profile')
    } finally {
      setLoading(false)
    }
  }

  return (
    <PageLayout>
      <div className="max-w-2xl mx-auto px-6 py-8">
        <h1 className="text-3xl font-bold text-ink mb-8">Profile</h1>

        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>
          <div className="card">
            {/* Avatar */}
            <div className="flex items-center gap-5 mb-6 pb-6 border-b border-white/5">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-synapse-600 to-cyber-400 flex items-center justify-center text-3xl font-bold text-white shadow-xl">
                {(profile?.name || user?.email || 'U')[0].toUpperCase()}
              </div>
              <div>
                <h2 className="text-xl font-bold text-ink">{profile?.name || '—'}</h2>
                <p className="text-muted text-sm">{user?.email}</p>
                <span className={`badge mt-1.5 ${
                  role === 'admin' ? 'bg-red-500/20 text-red-400' :
                  role === 'instructor' ? 'bg-amber-500/20 text-amber-400' :
                  'bg-synapse-500/20 text-synapse-400'
                }`}>
                  <Shield size={10} />
                  {role}
                </span>
              </div>
              <button
                onClick={() => setEditing(v => !v)}
                className="ml-auto btn-secondary flex items-center gap-2 text-sm"
              >
                <Edit3 size={14} />
                {editing ? 'Cancel' : 'Edit'}
              </button>
            </div>

            {/* Fields */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">
                  Full Name
                </label>
                {editing ? (
                  <input
                    value={form.name}
                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                    className="input-field"
                  />
                ) : (
                  <p className="text-ink font-medium">{profile?.name || '—'}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">Email</label>
                <div className="flex items-center gap-2">
                  <Mail size={15} className="text-muted" />
                  <p className="text-ink">{user?.email}</p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">Bio</label>
                {editing ? (
                  <textarea
                    value={form.bio}
                    onChange={e => setForm(f => ({ ...f, bio: e.target.value }))}
                    placeholder="Tell us about yourself..."
                    className="input-field resize-none h-24"
                  />
                ) : (
                  <p className="text-muted text-sm leading-relaxed">{profile?.bio || 'No bio yet.'}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted uppercase tracking-wider mb-2">Account Status</label>
                <span className={`badge ${
                  profile?.status === 'active' ? 'bg-green-500/20 text-green-400' :
                  profile?.status === 'pending' ? 'bg-amber-500/20 text-amber-400' :
                  'bg-primary/15 text-muted'
                }`}>
                  {profile?.status || 'active'}
                </span>
              </div>
            </div>

            {editing && (
              <div className="mt-6 flex gap-3">
                <button
                  onClick={handleSave}
                  disabled={loading}
                  className="btn-primary flex items-center gap-2"
                >
                  {loading ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  Save Changes
                </button>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </PageLayout>
  )
}
