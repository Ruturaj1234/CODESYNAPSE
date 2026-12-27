import React from 'react'
import { Link } from 'react-router-dom'
import { Zap } from 'lucide-react'

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center text-center px-6">
      <div className="w-16 h-16 rounded-2xl bg-synapse-500/15 border border-synapse-500/25 flex items-center justify-center mb-6">
        <Zap size={28} className="text-synapse-400" />
      </div>
      <h1 className="text-6xl font-black gradient-text mb-4">404</h1>
      <p className="text-xl text-muted mb-2">Page not found</p>
      <p className="text-muted text-sm mb-8">The page you're looking for doesn't exist or was moved.</p>
      <Link to="/" className="btn-primary px-8 py-3">Go Home</Link>
    </div>
  )
}
