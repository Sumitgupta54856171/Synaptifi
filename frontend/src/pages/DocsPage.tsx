import { useState } from 'react'
import {
  DocsHeader,
  DocsSidebar,
  WorkflowSimulator,
  ShortfallCalculator,
  ApiReferenceCard,
} from '../components/docs'

export default function DocsPage() {
  const [activeSection, setActiveSection] = useState<'overview' | 'protocol' | 'split' | 'duplicate' | 'vendor' | 'search' | 'billing' | 'api'>('overview')

  return (
    <div className="space-y-8 pb-16">
      {/* Header Banner */}
      <DocsHeader />

      {/* Main Grid: Sidebar Nav + Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Navigation Sidebar */}
        <DocsSidebar activeSection={activeSection} onSelectSection={setActiveSection} />

        {/* Content Body */}
        <main className="lg:col-span-9 space-y-8">
          {/* Animated Workflow Simulator */}
          <WorkflowSimulator />

          {/* 5-Layer Fee Shortfall Calculator */}
          <ShortfallCalculator />

          {/* REST API Reference */}
          <ApiReferenceCard />
        </main>
      </div>
    </div>
  )
}
