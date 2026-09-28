import { useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import {
  FileSpreadsheet,
  LayoutDashboard,
  FileText,
  Landmark,
  History,
  ShieldAlert,
  Layers,
  Files,
  CircleDot,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  MoreHorizontal,
  LogOut,
  Bot,
  AlertTriangle,
  Bell,
  CreditCard,
  BookOpen,
  LifeBuoy,
  Building2,
  Users,
  Key,
  ShieldCheck,
  TrendingUp,
  Percent,
  Search,
  Receipt,
} from 'lucide-react'
import { CompanySwitcher } from './CompanySwitcher'
import { useAuth } from '../context/AuthContext'
import { checkHealth } from '../services/api'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

interface SidebarNavProps {
  collapsed: boolean
  onToggleCollapse: () => void
}

interface NavItem {
  to: string
  label: string
  icon: typeof LayoutDashboard
  badge?: string
  badgeVariant?: 'default' | 'outline' | 'secondary'
  category?: string
  target?: string
  rel?: string
}

export function SidebarNav({
  collapsed,
  onToggleCollapse,
}: SidebarNavProps) {
  const { user, logout } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [backendOnline, setBackendOnline] = useState<boolean | null>(null)
  const location = useLocation()

  useEffect(() => {
    let mounted = true
    async function verifyBackend() {
      try {
        const health = await checkHealth()
        if (mounted) setBackendOnline(health.status === 'ok')
      } catch {
        if (mounted) setBackendOnline(false)
      }
    }
    verifyBackend()
    const interval = setInterval(verifyBackend, 15000)
    return () => {
      mounted = false
      clearInterval(interval)
    }
  }, [])

  const navItems: NavItem[] = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, category: 'CORE FINANCE' },
    { to: '/cash-flow', label: 'Cash Flow', icon: TrendingUp, badge: 'AI', badgeVariant: 'default', category: 'CORE FINANCE' },
    { to: '/invoices', label: 'Invoices', icon: FileText, category: 'CORE FINANCE' },
    { to: '/ledger', label: 'Bank Ledger', icon: Landmark, category: 'CORE FINANCE' },
    { to: '/tax-system', label: 'Tax System', icon: Receipt, badge: 'Tax', badgeVariant: 'secondary', category: 'CORE FINANCE' },
    {
      to: '/reconciliation',
      label: 'AI Reconciliation',
      icon: Bot,
      badge: 'Auto',
      badgeVariant: 'default',
      category: 'AI RECONCILIATION',
    },
    {
      to: '/split-reconciliation',
      label: 'Split Matching',
      icon: Layers,
      badge: 'AI Split',
      badgeVariant: 'secondary',
      category: 'AI RECONCILIATION',
    },
    {
      to: '/partial-matching',
      label: 'Partial Matching',
      icon: Percent,
      badge: 'Tranche',
      badgeVariant: 'default',
      category: 'AI RECONCILIATION',
    },
    {
      to: '/search',
      label: 'Search',
      icon: Search,
      badge: 'Agent',
      badgeVariant: 'default',
      category: 'AI RECONCILIATION',
    },
    {
      to: '/duplicates',
      label: 'Duplicate Review',
      icon: ShieldAlert,
      badge: 'Audit',
      badgeVariant: 'outline',
      category: 'AI RECONCILIATION',
    },
    {
      to: '/fraud-detection',
      label: 'Fraud Detection',
      icon: ShieldCheck,
      badge: 'Shield',
      badgeVariant: 'default',
      category: 'AI RECONCILIATION',
    },
    {
      to: '/alerts',
      label: 'Alert Center',
      icon: AlertTriangle,
      badge: '48h',
      badgeVariant: 'default',
      category: 'ALERTS & REMINDERS',
    },
    {
      to: '/reminders',
      label: 'Reminders',
      icon: Bell,
      badge: 'Email',
      badgeVariant: 'secondary',
      category: 'ALERTS & REMINDERS',
    },
    { to: '/merge', label: 'Merge Files', icon: Files, category: 'TOOLS & AUDIT' },
    { to: '/history', label: 'Audit History', icon: History, category: 'TOOLS & AUDIT' },
    {
      to: '/billing',
      label: 'Subscription & Plans',
      icon: CreditCard,
      badge: 'Plans',
      badgeVariant: 'outline',
      category: 'TOOLS & AUDIT',
    },
    {
      to: '/docs',
      label: 'Documentation',
      icon: BookOpen,
      badge: 'Guide',
      badgeVariant: 'outline',
      category: 'TOOLS & AUDIT',
      target: '_blank',
      rel: 'noopener noreferrer',
    },
    {
      to: '/support',
      label: 'Support & Helpdesk',
      icon: LifeBuoy,
      badge: '24-48h',
      badgeVariant: 'default',
      category: 'TOOLS & AUDIT',
    },
    {
      to: '/settings/companies',
      label: 'Legal Entities',
      icon: Building2,
      badge: '10 Max',
      badgeVariant: 'outline',
      category: 'ORGANIZATION & RBAC',
    },
    {
      to: '/settings/team',
      label: 'Team & Seats',
      icon: Users,
      badge: '20 Seats',
      badgeVariant: 'outline',
      category: 'ORGANIZATION & RBAC',
    },
    {
      to: '/settings/roles',
      label: 'Roles & RBAC',
      icon: ShieldCheck,
      badge: 'RBAC',
      badgeVariant: 'secondary',
      category: 'ORGANIZATION & RBAC',
    },
    {
      to: '/settings/audit-logs',
      label: 'Security Audit',
      icon: History,
      badge: 'Audit',
      badgeVariant: 'outline',
      category: 'ORGANIZATION & RBAC',
    },
    {
      to: '/settings/api',
      label: 'API & Webhooks',
      icon: Key,
      badge: 'API',
      badgeVariant: 'outline',
      category: 'ORGANIZATION & RBAC',
    },
  ]

  // Plan and role based navbar filtering per specifications:
  // - $15 (Starter) & $49 (Pro) users have role 'individual' and default org 'Organization'.
  //   They DO NOT show 'ORGANIZATION & RBAC' navbar section.
  // - $199 (Enterprise) creators have role 'admin', single org, and up to 10 members.
  //   They CAN view 'ORGANIZATION & RBAC'.
  // - $300 (Business) creators have role 'owner', up to 10 companies, 10 members per company.
  //   They CAN view 'ORGANIZATION & RBAC'.
  // - Members of $199 and $300 plans (role 'member') DO NOT show 'ORGANIZATION & RBAC'.
  const userRole = (user?.role || '').toLowerCase()
  const userPlan = (user?.current_plan_id || '').toLowerCase()

  const isEligibleOrgPlan =
    userPlan === 'enterprise' || userPlan === 'business' || userPlan === '199' || userPlan === '300'
  const isOrgAdminOrOwner = userRole === 'admin' || userRole === 'owner' || userRole === 'cfo_admin'
  const isNonOrgRole = userRole === 'member' || userRole === 'individual'
  const showOrgAndRbac = isEligibleOrgPlan && isOrgAdminOrOwner && !isNonOrgRole

  // Multi-company legal entity switcher is only available on $300 Business plan for owner/admin
  const showCompanySwitcher =
    (userPlan === 'business' || userPlan === '300') && isOrgAdminOrOwner && !isNonOrgRole

  const visibleNavItems = navItems.filter((item) => {
    if (item.category === 'ORGANIZATION & RBAC') {
      return showOrgAndRbac
    }
    return true
  })

  // Primary mobile bottom navigation items (4 primary + 1 More = 5 ergonomic slots)
  const mobilePrimaryNav = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/invoices', label: 'Invoices', icon: FileText },
    { to: '/ledger', label: 'Ledger', icon: Landmark },
    { to: '/search', label: 'Search', icon: Search },
  ]

  return (
    <>
      {/* ========================================================================= */}
      {/* 1. DESKTOP COLLAPSIBLE SIDEBAR                                           */}
      {/* ========================================================================= */}
      <aside
        className={cn(
          'hidden md:flex flex-col fixed inset-y-0 left-0 z-40 bg-card border-r border-border transition-all duration-300 ease-in-out shadow-xs select-none',
          collapsed ? 'w-[72px]' : 'w-64'
        )}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-3.5 border-b border-border/80">
          <NavLink
            to="/"
            className={cn(
              'flex items-center gap-3 overflow-hidden transition-opacity hover:opacity-90',
              collapsed && 'justify-center w-full'
            )}
            title="SynaptiFi Command Center"
          >
            <div className="h-9 w-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-indigo-500/20">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold tracking-tight text-foreground truncate">
                    SynaptiFi
                  </span>
                  <Badge variant="outline" className="text-[9px] px-1 py-0 uppercase tracking-wider font-semibold">
                    CFO
                  </Badge>
                </div>
                <p className="text-[10.5px] text-muted-foreground truncate">
                  Autonomous Finance Operations
                </p>
              </div>
            )}
          </NavLink>

          {!collapsed && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={onToggleCollapse}
                    className="h-8 w-8 text-muted-foreground hover:text-foreground shrink-0"
                    aria-label="Collapse sidebar"
                  >
                    <PanelLeftClose className="h-4 w-4" />
                  </Button>
                }
              />
              <TooltipContent side="right">Collapse sidebar</TooltipContent>
            </Tooltip>
          )}
        </div>

        {/* Collapsed Toggle Expand Button (Centered below header in collapsed mode) */}
        {collapsed && (
          <div className="pt-2 flex justify-center">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={onToggleCollapse}
                    className="h-8 w-8 text-muted-foreground hover:text-foreground"
                    aria-label="Expand sidebar"
                  >
                    <PanelLeftOpen className="h-4 w-4" />
                  </Button>
                }
              />
              <TooltipContent side="right">Expand sidebar</TooltipContent>
            </Tooltip>
          </div>
        )}

        {/* Active Company Entity Context Switcher (Only for $300 Business plan admin/owner) */}
        {showCompanySwitcher && (
          <div className="border-b border-border/60 pb-1">
            <CompanySwitcher collapsed={collapsed} />
          </div>
        )}

        {/* Navigation Link List */}
        <div className="flex-1 overflow-y-auto px-2.5 py-4 space-y-4">
          {/* Navigation Items */}
          <nav className="space-y-1">
            {visibleNavItems.map((item, idx) => {
              const Icon = item.icon
              const prevItem = visibleNavItems[idx - 1]
              const showCategory = !collapsed && (!prevItem || prevItem.category !== item.category)

              const linkContent = (
                <NavLink
                  to={item.to}
                  end={item.to === '/'}
                  target={item.target}
                  rel={item.rel}
                  className={({ isActive }) =>
                    cn(
                      'group flex items-center rounded-xl text-xs font-medium transition-all duration-150',
                      collapsed
                        ? 'justify-center h-10 w-10 mx-auto'
                        : 'px-3 py-2.5 gap-3 w-full',
                      isActive
                        ? 'bg-indigo-600 text-white shadow-xs shadow-indigo-600/30 font-semibold'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/70'
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0 transition-transform group-hover:scale-105" />
                  {!collapsed && (
                    <>
                      <span className="truncate flex-1 text-left">{item.label}</span>
                      {item.badge && (
                        <Badge
                          variant={item.badgeVariant || 'outline'}
                          className="text-[10px] px-1.5 py-0 font-medium"
                        >
                          {item.badge}
                        </Badge>
                      )}
                    </>
                  )}
                </NavLink>
              )

              return (
                <div key={item.to}>
                  {showCategory && (
                    <div className="px-3 pt-3 pb-1 text-[10px] font-bold tracking-wider text-muted-foreground/70 uppercase">
                      {item.category}
                    </div>
                  )}

                  {collapsed ? (
                    <Tooltip>
                      <TooltipTrigger render={linkContent} />
                      <TooltipContent side="right" sideOffset={10}>
                        <div className="flex items-center gap-1.5">
                          <span>{item.label}</span>
                          {item.badge && (
                            <span className="text-[10px] opacity-75 font-mono">({item.badge})</span>
                          )}
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  ) : (
                    linkContent
                  )}
                </div>
              )
            })}
          </nav>
        </div>

        {/* Sidebar Footer: System Status & Profile */}
        <div className="p-3 border-t border-border/80 space-y-2 bg-muted/20">
          {/* User Profile & Sign Off */}
          <div
            className={cn(
              'flex items-center pt-2 border-t border-border/50',
              collapsed ? 'justify-center' : 'justify-between px-1'
            )}
          >
            {collapsed ? (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      onClick={logout}
                      aria-label="User profile and sign out"
                      className="relative flex items-center justify-center h-8 w-8 rounded-full bg-gradient-to-tr from-indigo-600 to-cyan-500 text-white font-bold text-xs shadow-xs hover:opacity-90 transition group cursor-pointer"
                    >
                      {user?.avatar_url ? (
                        <img
                          src={user.avatar_url}
                          alt={user.full_name}
                          className="h-full w-full rounded-full object-cover"
                        />
                      ) : (
                        <span>{user?.full_name ? user.full_name.substring(0, 2).toUpperCase() : 'CF'}</span>
                      )}
                      <div className="absolute inset-0 rounded-full bg-rose-600/85 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <LogOut className="h-3.5 w-3.5" />
                      </div>
                    </button>
                  }
                />
                <TooltipContent side="right" className="space-y-1">
                  <p className="font-semibold text-xs">{user?.full_name || 'Chief Financial Officer'}</p>
                  <p className="text-[10px] text-muted-foreground">{user?.email || 'cfo@synaptifi.com'}</p>
                  <p className="text-[10px] text-cyan-400">🌐 {user?.country || 'United States'}</p>
                  <p className="text-[9px] text-rose-400 font-medium pt-1">Click to Sign Off Account</p>
                </TooltipContent>
              </Tooltip>
            ) : (
              <>
                <div className="flex items-center gap-2.5 overflow-hidden max-w-[170px]">
                  <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-indigo-600 to-cyan-500 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                    {user?.avatar_url ? (
                      <img
                        src={user.avatar_url}
                        alt={user.full_name}
                        className="h-full w-full rounded-full object-cover"
                      />
                    ) : (
                      <span>{user?.full_name ? user.full_name.substring(0, 2).toUpperCase() : 'CF'}</span>
                    )}
                  </div>
                  <div className="truncate text-left">
                    <p className="text-xs font-semibold text-foreground truncate">
                      {user?.full_name || 'Chief Financial Officer'}
                    </p>
                    <p className="text-[10px] text-muted-foreground truncate flex items-center gap-1">
                      <span>{user?.country || 'United States'}</span>
                    </p>
                  </div>
                </div>

                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        onClick={logout}
                        title="Sign Off Account"
                        aria-label="Sign Off Account"
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0 cursor-pointer"
                      >
                        <LogOut className="h-4 w-4" />
                      </button>
                    }
                  />
                  <TooltipContent side="top">
                    <span className="text-xs">Sign Off Account</span>
                  </TooltipContent>
                </Tooltip>
              </>
            )}
          </div>
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* ========================================================================= */}
      {/* 2. UNIFIED MOBILE FLOATING BOTTOM DOCK NAVIGATION                         */}
      {/* ========================================================================= */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 right-3 z-50 bg-card/95 backdrop-blur-xl border border-border shadow-2xl rounded-2xl p-1.5 ring-1 ring-border/50 flex items-center justify-between touch-manipulation"
      >
        {mobilePrimaryNav.map((item) => {
          const Icon = item.icon
          const isActive =
            item.to === '/'
              ? location.pathname === '/'
              : location.pathname.startsWith(item.to)

          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={cn(
                'flex-1 flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium transition-all duration-150 relative select-none',
                isActive
                  ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
                  : 'text-muted-foreground hover:text-foreground active:scale-95'
              )}
            >
              <div
                className={cn(
                  'p-1.5 rounded-lg transition-colors',
                  isActive && 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
              </div>
              <span className="leading-tight mt-0.5 tracking-tight truncate max-w-full px-1">{item.label}</span>
              {isActive && (
                <span className="absolute bottom-0 w-1 h-1 rounded-full bg-indigo-600 dark:bg-indigo-400" />
              )}
            </NavLink>
          )
        })}

        {/* Mobile 'More' Trigger with integrated live connection status indicator */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className={cn(
            'flex-1 flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium transition-all duration-150 select-none active:scale-95 cursor-pointer relative',
            mobileMenuOpen
              ? 'text-indigo-600 font-semibold'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <div className="p-1.5 rounded-lg relative">
            <MoreHorizontal className="h-4 w-4 shrink-0" />
            <span
              className={cn(
                'absolute top-1 right-1 w-1.5 h-1.5 rounded-full',
                backendOnline === true
                  ? 'bg-emerald-500 animate-pulse'
                  : backendOnline === false
                  ? 'bg-rose-500'
                  : 'bg-amber-500'
              )}
            />
          </div>
          <span className="leading-tight mt-0.5 tracking-tight">More</span>
        </button>
      </nav>

      {/* 3. MOBILE 'MORE' SLIDE-OVER / MODAL DIALOG */}
      <Dialog open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <DialogContent className="w-[calc(100vw-2rem)] max-w-sm max-h-[90vh] overflow-y-auto rounded-2xl p-5 border-border bg-card">
          <DialogHeader className="border-b pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                  <FileSpreadsheet className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <DialogTitle className="text-base font-bold">SynaptiFi</DialogTitle>
                    <Badge variant="outline" className="text-[9px] px-1 py-0 uppercase font-semibold">CFO</Badge>
                  </div>
                  <DialogDescription className="text-xs text-muted-foreground">
                    Autonomous Finance Operations
                  </DialogDescription>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-indigo-600 to-cyan-500 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                  {user?.avatar_url ? (
                    <img
                      src={user.avatar_url}
                      alt={user.full_name}
                      className="h-full w-full rounded-full object-cover"
                    />
                  ) : (
                    <span>{user?.full_name ? user.full_name.substring(0, 2).toUpperCase() : 'CF'}</span>
                  )}
                </div>
              </div>
            </div>
          </DialogHeader>

          {/* Mobile Active Company Switcher (Visible only on $300 Business plan) */}
          {showCompanySwitcher && (
            <div className="py-2 border-b border-border/60">
              <CompanySwitcher />
            </div>
          )}

          <div className="space-y-1.5 py-1">
            {visibleNavItems.map((item) => {
              const Icon = item.icon
              const isActive =
                item.to === '/'
                  ? location.pathname === '/'
                  : location.pathname.startsWith(item.to)

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  target={item.target}
                  rel={item.rel}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    'flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition',
                    isActive
                      ? 'bg-indigo-600 text-white font-semibold'
                      : 'hover:bg-muted text-foreground'
                  )}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.badge && (
                      <Badge
                        variant={isActive ? 'secondary' : 'outline'}
                        className="text-[10px] py-0 px-1.5"
                      >
                        {item.badge}
                      </Badge>
                    )}
                    <ChevronRight className="h-3.5 w-3.5 opacity-50" />
                  </div>
                </NavLink>
              )
            })}
          </div>

          {/* Mobile User Profile & Sign Off Footer */}
          <div className="border-t pt-3 space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <div className="truncate">
                <p className="text-xs font-semibold text-foreground truncate">
                  {user?.full_name || 'Chief Financial Officer'}
                </p>
                <p className="text-[10px] text-muted-foreground truncate">
                  {user?.email || 'cfo@synaptifi.com'} • 🌐 {user?.country || 'United States'}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setMobileMenuOpen(false)
                  logout()
                }}
                className="text-rose-500 border-rose-500/20 hover:bg-rose-500/10 hover:text-rose-600 text-xs h-7 px-2.5 gap-1.5 shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Off</span>
              </Button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t border-border/40">
              <div className="flex items-center gap-1.5">
                <CircleDot
                  className={cn(
                    'h-3 w-3',
                    backendOnline ? 'text-emerald-500 animate-pulse' : 'text-rose-500'
                  )}
                />
                <span>{backendOnline ? 'Reconciliation Active' : 'System Offline'}</span>
              </div>
              <span className="font-medium">Autonomous Mode</span>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
