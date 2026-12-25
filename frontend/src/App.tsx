import { lazy, Suspense, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { AuthPage } from './pages/AuthPage'
import { SidebarNav } from './components/SidebarNav'
import { Toaster } from './components/ui/sonner'
import { TooltipProvider } from './components/ui/tooltip'
import { ErrorBoundary } from './components/ErrorBoundary'
import { Loader2 } from 'lucide-react'
import { cn } from './lib/utils'

const DashboardPage = lazy(() => import('./pages/DashboardPage').then(m => ({ default: m.DashboardPage })))
const ReconciliationPage = lazy(() => import('./pages/ReconciliationPage').then(m => ({ default: m.ReconciliationPage })))
const InvoicesPage = lazy(() => import('./pages/InvoicesPage').then(m => ({ default: m.InvoicesPage })))
const LedgerPage = lazy(() => import('./pages/LedgerPage').then(m => ({ default: m.LedgerPage })))
const HistoryPage = lazy(() => import('./pages/HistoryPage').then(m => ({ default: m.HistoryPage })))
const SplitReconciliationPage = lazy(() => import('./pages/SplitReconciliationPage').then(m => ({ default: m.SplitReconciliationPage })))
const PartialMatchingPage = lazy(() => import('./pages/PartialMatchingPage').then(m => ({ default: m.PartialMatchingPage })))
const DuplicateReviewDashboard = lazy(() => import('./components/DuplicateReviewDashboard').then(m => ({ default: m.DuplicateReviewDashboard })))
const FileMergePage = lazy(() => import('./pages/FileMergePage').then(m => ({ default: m.FileMergePage })))
const FindInvoicePage = lazy(() => import('./pages/FindInvoicePage').then(m => ({ default: m.FindInvoicePage })))
const AlertsPage = lazy(() => import('./pages/AlertsPage').then(m => ({ default: m.AlertsPage })))
const RemindersPage = lazy(() => import('./pages/RemindersPage').then(m => ({ default: m.RemindersPage })))
const BillingPage = lazy(() => import('./pages/BillingPage').then(m => ({ default: m.BillingPage })))
const CashFlowPage = lazy(() => import('./pages/CashFlowPage').then(m => ({ default: m.CashFlowPage })))
const TaxSystemPage = lazy(() => import('./pages/TaxSystemPage').then(m => ({ default: m.TaxSystemPage })))
const FraudDetectionPage = lazy(() => import('./pages/FraudDetectionPage').then(m => ({ default: m.FraudDetectionPage })))
const DocsPage = lazy(() => import('./pages/DocsPage'))
const SupportPage = lazy(() => import('./pages/SupportPage'))
const CompaniesPage = lazy(() => import('./pages/CompaniesPage').then(m => ({ default: m.CompaniesPage })))
const TeamPage = lazy(() => import('./pages/TeamPage').then(m => ({ default: m.TeamPage })))
const RolesPage = lazy(() => import('./pages/RolesPage').then(m => ({ default: m.RolesPage })))
const AuditLogPage = lazy(() => import('./pages/AuditLogPage').then(m => ({ default: m.AuditLogPage })))
const ApiKeysPage = lazy(() => import('./pages/ApiKeysPage').then(m => ({ default: m.ApiKeysPage })))

function PageLoader() {
  return (
    <div role="status" className="grid place-items-center min-h-48 text-indigo-600">
      <Loader2 className="animate-spin" aria-label="Loading page" />
    </div>
  )
}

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
    <div className="workspace min-h-screen font-sans antialiased text-foreground flex selection:bg-indigo-500 selection:text-white">
      {/* Modern Collapsible Sidebar + Floating Mobile Dock */}
      <SidebarNav
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
      />

      {/* Main Content Area: Automatically adjusts margin for sidebar and bottom padding for mobile dock */}
      <div
        className={cn(
          'min-w-0 flex-1 flex flex-col min-h-screen w-full transition-all duration-300 ease-in-out',
          collapsed ? 'lg:pl-[72px]' : 'lg:pl-64',
          'pb-28 sm:pb-24 lg:pb-6'
        )}
      >
        <main className="flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-6">
          <Suspense fallback={<PageLoader />}>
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
          </Suspense>
        </main>
      </div>
    </div>
  )
}

function AppContent() {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="min-h-screen workspace flex flex-col items-center justify-center text-muted-foreground gap-3">
        <Loader2 className="h-8 w-8 text-indigo-600 animate-spin" />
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
            <Suspense fallback={<PageLoader />}>
              <AppContent />
            </Suspense>
          </BrowserRouter>
          {/* Global Production Toast Notifications (Sonner) */}
          <Toaster />
        </AuthProvider>
      </TooltipProvider>
    </ErrorBoundary>
  )
}
