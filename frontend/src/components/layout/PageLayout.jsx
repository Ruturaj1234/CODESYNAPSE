import React from 'react'
import Navbar from './Navbar'

export default function PageLayout({ children, fullScreen = false }) {
  return (
    <div className="min-h-screen bg-base">
      <Navbar />
      <main className={fullScreen ? 'pt-16 h-screen overflow-hidden' : 'pt-16'}>
        {children}
      </main>
    </div>
  )
}
