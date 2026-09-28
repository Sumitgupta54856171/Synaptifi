import { useState } from 'react'
import {
  DocsNavbar,
  DocsFooter,
  DocsHeader,
  DocsSidebar,
  HelpCenterContent,
} from '../components/docs'

export default function DocsPage() {
  const [activeSection, setActiveSection] = useState<string>('getting-started')
  const [searchQuery, setSearchQuery] = useState<string>('')

  const handleSelectSection = (sectionId: string) => {
    setActiveSection(sectionId)
    // Clear search query so user can read the selected category
    if (searchQuery) setSearchQuery('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSelectTag = (tagCategory: string) => {
    setActiveSection(tagCategory)
    setSearchQuery('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="min-h-screen bg-slate-50/70 dark:bg-zinc-950 font-sans antialiased text-foreground flex flex-col selection:bg-indigo-500 selection:text-white">
      {/* Standalone Public Docs Top Navbar */}
      <DocsNavbar onSelectSection={handleSelectSection} />

      {/* Main Container */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8 pb-16">
        {/* Search Header Banner */}
        <DocsHeader
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSelectTag={handleSelectTag}
        />

        {/* Main Grid: Docs Navigation Sidebar + Help Center Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <DocsSidebar
            activeSection={activeSection}
            onSelectSection={handleSelectSection}
          />

          <main className="lg:col-span-9 space-y-8">
            <HelpCenterContent
              activeSection={activeSection}
              searchQuery={searchQuery}
              onSelectSection={handleSelectSection}
            />
          </main>
        </div>
      </div>

      {/* Standalone Docs Footer */}
      <DocsFooter />
    </div>
  )
}
