import React, { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Code2, LayoutDashboard, BookOpen, FlaskConical, User,
  LogOut, Menu, X, Sun, Moon, ChevronDown, Zap,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import toast from 'react-hot-toast'

const NAV_LINKS = [
  { label: 'Dashboard', icon: LayoutDashboard, to: '/dashboard' },
  { label: 'Playground', icon: Code2, to: '/playground' },
  { label: 'Courses', icon: BookOpen, to: '/courses' },
  { label: 'DS Lab', icon: FlaskConical, to: '/ds-lab' },
]

export default function Navbar() {
  const { user, profile, logout, role } = useAuth()
  const { theme, toggle } = useTheme()
  const navigate   = useNavigate()
  const location   = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [userMenu, setUserMenu] = useState(false)

  const handleLogout = async () => {
    await logout()
    toast.success('Signed out')
    navigate('/login')
  }

  const isActive = (path) => location.pathname === path || location.pathname.startsWith(path + '/')

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 h-16 bg-base/80 backdrop-blur-xl border-b border-white/5">
      <div className="max-w-screen-2xl mx-auto h-full px-4 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 group">
          <div className="relative">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-synapse-500 to-cyber-400 flex items-center justify-center shadow-lg group-hover:shadow-synapse-500/40 transition-shadow">
              <Zap size={16} className="text-white" />
            </div>
          </div>
          <span className="font-bold text-lg tracking-tight">
            <span className="gradient-text">Code</span>
            <span className="text-ink">Synapse</span>
          </span>
        </Link>

        {/* Desktop nav */}
        {user && (
          <div className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map(({ label, icon: Icon, to }) => (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200
                  ${isActive(to)
                    ? 'bg-synapse-500/20 text-synapse-300 border border-synapse-500/30'
                    : 'text-muted hover:text-ink hover:bg-white/5'}`}
              >
                <Icon size={15} />
                {label}
              </Link>
            ))}
          </div>
        )}

        {/* Right section */}
        <div className="flex items-center gap-2">
          {/* Theme toggle */}
          <button
            onClick={toggle}
            className="p-2 rounded-lg text-muted hover:text-ink hover:bg-white/5 transition-all"
            title="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          {user ? (
            <div className="relative">
              <button
                onClick={() => setUserMenu(v => !v)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all"
              >
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-synapse-600 to-cyber-500 flex items-center justify-center text-xs font-bold text-white">
                  {(profile?.name || user.email || 'U')[0].toUpperCase()}
                </div>
                <span className="text-sm font-medium text-ink max-w-[100px] truncate hidden sm:block">
                  {profile?.name || user.email}
                </span>
                <ChevronDown size={14} className="text-muted" />
              </button>

              <AnimatePresence>
                {userMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-52 bg-surface border border-line rounded-xl shadow-2xl shadow-black/50 overflow-hidden"
                    onMouseLeave={() => setUserMenu(false)}
                  >
                    <div className="px-4 py-3 border-b border-white/5">
                      <p className="text-sm font-semibold text-ink">{profile?.name}</p>
                      <p className="text-xs text-muted truncate">{user.email}</p>
                      <span className={`badge mt-1 ${
                        role === 'admin' ? 'bg-red-500/20 text-red-400' :
                        role === 'instructor' ? 'bg-amber-500/20 text-amber-400' :
                        'bg-synapse-500/20 text-synapse-400'
                      }`}>
                        {role}
                      </span>
                    </div>
                    <Link
                      to="/profile"
                      onClick={() => setUserMenu(false)}
                      className="flex items-center gap-3 px-4 py-2.5 text-sm text-ink hover:bg-white/5 transition-colors"
                    >
                      <User size={15} /> Profile
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
                    >
                      <LogOut size={15} /> Sign Out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login"    className="btn-ghost text-sm">Sign in</Link>
              <Link to="/register" className="btn-primary text-sm py-2 px-4">Get Started</Link>
            </div>
          )}

          {/* Mobile hamburger */}
          {user && (
            <button
              onClick={() => setMenuOpen(v => !v)}
              className="md:hidden p-2 rounded-lg text-muted hover:text-ink hover:bg-white/5 transition-all"
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          )}
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-base/95 backdrop-blur border-b border-white/5"
          >
            <div className="px-4 py-3 space-y-1">
              {NAV_LINKS.map(({ label, icon: Icon, to }) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setMenuOpen(false)}
                  className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all
                    ${isActive(to)
                      ? 'bg-synapse-500/20 text-synapse-300'
                      : 'text-muted hover:text-ink hover:bg-white/5'}`}
                >
                  <Icon size={16} />
                  {label}
                </Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  )
}
