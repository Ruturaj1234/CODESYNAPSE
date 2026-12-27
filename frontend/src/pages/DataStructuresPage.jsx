import React from 'react'
import PageLayout from '../components/layout/PageLayout'
import DSVisualizer from '../components/datastructures/DSVisualizer'

export default function DataStructuresPage() {
  return (
    <PageLayout fullScreen>
      <div className="flex flex-col h-full">
        <div className="shrink-0 px-6 py-4 border-b border-line/70 bg-surface">
          <h1 className="text-xl font-bold text-ink">🧪 Data Structure Laboratory</h1>
          <p className="text-muted text-sm mt-0.5">
            Insert values, run operations and watch every step animate — Arrays, Lists, Stacks, Queues, Trees and Graphs.
          </p>
        </div>
        <div className="flex-1 min-h-0 px-4 py-3">
          <DSVisualizer />
        </div>
      </div>
    </PageLayout>
  )
}
