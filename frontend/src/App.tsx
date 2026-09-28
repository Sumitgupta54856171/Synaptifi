import { useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { AuthPage } from './pages/AuthPage'
import { SidebarNav } from './components/SidebarNav'
import { DashboardPage } from './pages/DashboardPage'
import { ReconciliationPage } from './pages/ReconciliationPage'
import { InvoicesPage } from './pages/InvoicesPage'
import { LedgerPage } from './pages/LedgerPage'
import { HistoryPage } from './pages/HistoryPage'
import { SplitReconciliationPage } from './pages/SplitReconciliationPage'
import { PartialMatchingPage } from './pages/PartialMatchingPage'
import { DuplicateReviewDashboard } from './components/DuplicateReviewDashboard'
import { FileMergePage } from './pages/FileMergePage'
import { FindInvoicePage } from './pages/FindInvoicePage'
import { AlertsPage } from './pages/AlertsPage'
import { RemindersPage } from './pages/RemindersPage'
import { BillingPage } from './pages/BillingPage'
import { CashFlowPage } from './pages/CashFlowPage'
import { TaxSystemPage } from './pages/TaxSystemPage'
import { FraudDetectionPage } from './pages/FraudDetectionPage'
import DocsPage from './pages/DocsPage'
import SupportPage from './pages/SupportPage'
import { CompaniesPage } from './pages/CompaniesPage'
import { TeamPage } from './pages/TeamPage'
import { RolesPage } from './pages/RolesPage'
import { AuditLogPage } from './pages/AuditLogPage'
import { ApiKeysPage } from './pages/ApiKeysPage'
import { Toaster } from './components/ui/sonner'
import { TooltipProvider } from './components/ui/tooltip'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Loader2 } from 'lucide-react'
import { cn } from './lib/utils'

function OrgAdminRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const userRole = (user?.role || '').toLowerCase()
  const userPlan = (user?.current_plan_id || '').toLowerCase()
  const isEligibleOrgPlan =
    userPlan === 'enterprise' || userPlan === 'business' || userPlan === '199' || userPlan === '300'
  const isOrgAdminOrOwner = userRole === 'admin' || userRole === 'owner' || userRole === 'cfo_admin'
  const isNonOrgRole = userRole === 'member' || userRole === 'individual'
  const allowed = isEligibleOrgPlan && isOrgAdminOrOwner && !isNonOrgRole

  if (!allowed) {
    return <Navigate to="/" replace />
  }
  return <>{children}</>
}

// Authenticated layout with collapsible sidebar and floating mobile navigation
function AuthenticatedLayout() {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem('synaptifi_sidebar_collapsed') ?? localStorage.getItem('autocfo_sidebar_collapsed')
      return stored === 'true'
    } catch {
      return false
    }
  })

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem('synaptifi_sidebar_collapsed', String(next))
      } catch {}
      return next
    })
  }

  return (
    <div className="min-h-screen bg-slate-50/70 dark:bg-zinc-950 font-sans antialiased text-foreground flex selection:bg-indigo-500 selection:text-white">
      {/* Modern Collapsible Sidebar + Floating Mobile Dock */}
      <SidebarNav
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
      />

      {/* Main Content Area: Automatically adjusts margin for sidebar and bottom padding for mobile dock */}
      <div
        className={cn(
          'flex-1 flex flex-col min-h-screen w-full transition-all duration-300 ease-in-out',
          collapsed ? 'md:pl-[72px]' : 'md:pl-64',
          'pb-28 sm:pb-24 md:pb-6'
        )}
      >
        <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-6">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/cash-flow" element={<CashFlowPage />} />
            <Route path="/reconciliation" element={<ReconciliationPage />} />
            <Route path="/find-invoice" element={<FindInvoicePage />} />
            <Route path="/search" element={<FindInvoicePage />} />
            <Route path="/invoices" element={<InvoicesPage />} />
            <Route path="/ledger" element={<LedgerPage />} />
            <Route path="/tax-system" element={<TaxSystemPage />} />
            <Route path="/split-reconciliation" element={<SplitReconciliationPage />} />
            <Route path="/partial-matching" element={<PartialMatchingPage />} />
            <Route path="/partial-reconciliation" element={<PartialMatchingPage />} />
            <Route path="/duplicates" element={<DuplicateReviewDashboard />} />
            <Route path="/fraud-detection" element={<FraudDetectionPage />} />
            <Route path="/alerts" element={<AlertsPage />} />
            <Route path="/reminders" element={<RemindersPage />} />
            <Route path="/merge" element={<FileMergePage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/billing" element={<BillingPage />} />
            <Route
              path="/settings/companies"
              element={
                <OrgAdminRoute>
                  <CompaniesPage />
                </OrgAdminRoute>
              }
            />
            <Route
              path="/settings/team"
              element={
                <OrgAdminRoute>
                  <TeamPage />
                </OrgAdminRoute>
              }
            />
            <Route
              path="/settings/roles"
              element={
                <OrgAdminRoute>
                  <RolesPage />
                </OrgAdminRoute>
              }
            />
            <Route
              path="/settings/audit-logs"
              element={
                <OrgAdminRoute>
                  <AuditLogPage />
                </OrgAdminRoute>
              }
            />
            <Route
              path="/settings/api"
              element={
                <OrgAdminRoute>
                  <ApiKeysPage />
                </OrgAdminRoute>
              }
            />
            <Route path="/support" element={<SupportPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  )
}

function AppContent() {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-400 gap-3">
        <Loader2 className="h-8 w-8 text-cyan-500 animate-spin" />
        <p className="text-xs font-medium tracking-wide">Loading SynaptiFi Finance Portal...</p>
      </div>
    )
  }

  return (
    <Routes>
      {/* Public Standalone Documentation: accessible to anyone without login, completely separate from internal sidebar */}
      <Route path="/docs" element={<DocsPage />} />
      <Route path="/docs/*" element={<DocsPage />} />

      {!isAuthenticated ? (
        <>
          <Route path="/member-login" element={<AuthPage />} />
          <Route path="*" element={<AuthPage />} />
        </>
      ) : (
        <Route path="/*" element={<AuthenticatedLayout />} />
      )}
    </Routes>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <TooltipProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppContent />
          </BrowserRouter>
          {/* Global Production Toast Notifications (Sonner) */}
          <Toaster />
        </AuthProvider>
      </TooltipProvider>
    </ErrorBoundary>
  )
}
