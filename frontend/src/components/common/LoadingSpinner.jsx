import React from 'react'
import { motion } from 'framer-motion'
import { Zap } from 'lucide-react'

export function Spinner({ size = 'md', className = '' }) {
  const sizes = { sm: 'w-4 h-4', md: 'w-8 h-8', lg: 'w-12 h-12' }
  return (
    <div className={`${sizes[size]} ${className} relative`}>
      <motion.div
        className="absolute inset-0 rounded-full border-2 border-synapse-500/30"
        animate={{ rotate: 360 }}
        transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
        style={{ borderTopColor: '#3d6cff' }}
      />
    </div>
  )
}

export default function LoadingSpinner({ message = 'Loading...' }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4">
      <div className="relative">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-synapse-600 to-cyber-400 flex items-center justify-center shadow-2xl animate-pulse-slow">
          <Zap size={28} className="text-white" />
        </div>
        <motion.div
          className="absolute inset-[-4px] rounded-2xl border-2 border-synapse-500/40"
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
          style={{ borderTopColor: '#3d6cff', borderRightColor: 'transparent' }}
        />
      </div>
      <p className="text-muted text-sm">{message}</p>
    </div>
  )
}
