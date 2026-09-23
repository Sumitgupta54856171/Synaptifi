import React, { useState, useEffect } from 'react'
import {
  FileSpreadsheet,
  Lock,
  Mail,
  User as UserIcon,
  Globe,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Building2,
  Users,
  Briefcase,
  Check,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Badge } from '../components/ui/badge'
import { API_BASE_URL } from '../services/api'
import { cn } from '../lib/utils'

const COUNTRY_OPTIONS = [
  { code: 'US', name: 'United States', flag: '🇺🇸' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪' },
  { code: 'IN', name: 'India', flag: '🇮🇳' },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺' },
  { code: 'FR', name: 'France', flag: '🇫🇷' },
  { code: 'JP', name: 'Japan', flag: '🇯🇵' },
  { code: 'CH', name: 'Switzerland', flag: '🇨🇭' },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱' },
  { code: 'AE', name: 'United Arab Emirates', flag: '🇦🇪' },
  { code: 'BR', name: 'Brazil', flag: '🇧🇷' },
  { code: 'IT', name: 'Italy', flag: '🇮🇹' },
  { code: 'ES', name: 'Spain', flag: '🇪🇸' },
  { code: 'MX', name: 'Mexico', flag: '🇲🇽' },
  { code: 'SE', name: 'Sweden', flag: '🇸🇪' },
  { code: 'ZA', name: 'South Africa', flag: '🇿🇦' },
  { code: 'KR', name: 'South Korea', flag: '🇰🇷' },
  { code: 'IE', name: 'Ireland', flag: '🇮🇪' },
  { code: 'NZ', name: 'New Zealand', flag: '🇳🇿' },
  { code: 'SA', name: 'Saudi Arabia', flag: '🇸🇦' },
]

interface PlanOption {
  id: 'starter' | 'pro' | 'enterprise' | 'business'
  price: string
  period: string
  name: string
  role: 'Individual' | 'Admin' | 'Owner'
  roleBadge: string
  description: string
  seats: string
  badge?: string
}

const REGISTRATION_PLANS: PlanOption[] = [
  {
    id: 'starter',
    price: '$15',
    period: '/mo',
    name: 'Starter',
    role: 'Individual',
    roleBadge: 'Role: Individual',
    description: 'Essential autonomous reconciliation for individuals and sole operators.',
    seats: '1 Seat • Default "Organization"',
  },
  {
    id: 'pro',
    price: '$49',
    period: '/mo',
    name: 'Pro',
    role: 'Individual',
    roleBadge: 'Role: Individual',
    description: 'Advanced AI split matching, 5-layer shortfall protocol, and duplicate review.',
    seats: '1 Seat • Default "Organization"',
    badge: 'Popular',
  },
  {
    id: 'enterprise',
    price: '$199',
    period: '/mo',
    name: 'Enterprise',
    role: 'Admin',
    roleBadge: 'Role: Admin',
    description: 'Single dedicated organization with up to 10 member seats and full RBAC controls.',
    seats: 'Single Org • Up to 10 Members',
    badge: 'Team RBAC',
  },
  {
    id: 'business',
    price: '$300',
    period: '/mo',
    name: 'Business',
    role: 'Owner',
    roleBadge: 'Role: Owner',
    description: 'Multi-entity corporate treasury: up to 10 legal entities and 10 members per company.',
    seats: '10 Companies • 10 Seats/Co',
    badge: 'Multi-Entity',
  },
]

export const AuthPage: React.FC = () => {
  const { login, memberLogin, register, demoLogin } = useAuth()
  const [mode, setMode] = useState<'login' | 'register' | 'member'>('login')

  // Common credentials
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  // Registration fields
  const [fullName, setFullName] = useState('')
  const [country, setCountry] = useState('United States')
  const [selectedPlan, setSelectedPlan] = useState<'starter' | 'pro' | 'enterprise' | 'business'>('starter')
  const [organizationName, setOrganizationName] = useState('')

  // Member login specific
  const [memberOrgId, setMemberOrgId] = useState('')

  // Loading & error states
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  // Detect URL parameters for route modes and OAuth error callbacks
  useEffect(() => {
    if (typeof window !== 'undefined') {
      if (window.location.pathname === '/member-login') {
        setMode('member')
      }
      const params = new URLSearchParams(window.location.search)
      const qMode = params.get('mode')
      if (qMode === 'member' || qMode === 'org') {
        setMode('member')
      } else if (qMode === 'register' || qMode === 'signup') {
        setMode('register')
      }

      const orgParam = params.get('org') || params.get('organization_id')
      if (orgParam) {
        setMemberOrgId(orgParam)
      }

      const planParam = params.get('plan')
      if (planParam && ['starter', 'pro', 'enterprise', 'business'].includes(planParam.toLowerCase())) {
        setSelectedPlan(planParam.toLowerCase() as any)
      }

      const err = params.get('error')
      if (err) {
        const friendlyMap: Record<string, string> = {
          access_denied: 'Sign-in cancelled by user.',
          google_token_exchange_failed: 'Google sign-in token exchange failed. Please verify credentials.',
          github_token_exchange_failed: 'GitHub sign-in token exchange failed. Please verify credentials.',
          no_authorization_code: 'No authorization code received from identity provider.',
        }
        setErrorMsg(friendlyMap[err] || `Authentication failed: ${err.replace(/_/g, ' ')}`)
        window.history.replaceState({}, document.title, window.location.pathname)
      }
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)

    // 1. Organization Member Sign In
    if (mode === 'member') {
      if (!memberOrgId.trim()) {
        setErrorMsg('Please provide your Organization ID, Code, or Name.')
        return
      }
      if (!email.trim() || !password) {
        setErrorMsg('Please enter your work email address and password.')
        return
      }

      setIsSubmitting(true)
      try {
        await memberLogin({
          organization_id: memberOrgId.trim(),
          email: email.trim(),
          password,
        })
        setSuccessMsg('Authenticated successfully! Entering organization workspace...')
      } catch (err: any) {
        setErrorMsg(err.message || 'Organization member sign-in failed. Please verify your credentials.')
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    // 2. Standard Sign In
    if (mode === 'login') {
      if (!email.trim() || !password) {
        setErrorMsg('Please enter both your email address and password.')
        return
      }

      setIsSubmitting(true)
      try {
        await login({ email: email.trim(), password })
      } catch (err: any) {
        setErrorMsg(err.message || 'Authentication failed. Please check your credentials.')
      } finally {
        setIsSubmitting(false)
      }
      return
    }

    // 3. User Registration with Plan Selection
    if (mode === 'register') {
      if (!email.trim() || !password) {
        setErrorMsg('Please enter your email address and password.')
        return
      }
      if (!fullName.trim()) {
        setErrorMsg('Please enter your full legal or professional name.')
        return
      }
      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters long.')
        return
      }

      if ((selectedPlan === 'enterprise' || selectedPlan === 'business') && !organizationName.trim()) {
        setErrorMsg(
          `Please provide an Organization Name for the ${selectedPlan === 'enterprise' ? '$199 Enterprise' : '$300 Business'} plan.`
        )
        return
      }

      setIsSubmitting(true)
      try {
        await register({
          email: email.trim(),
          password,
          full_name: fullName.trim(),
          country: country || 'United States',
          plan_id: selectedPlan,
          organization_name:
            selectedPlan === 'enterprise' || selectedPlan === 'business'
              ? organizationName.trim()
              : 'Organization',
        })
        setSuccessMsg('Account created successfully! Launching your workspace...')
      } catch (err: any) {
        setErrorMsg(err.message || 'Failed to create account. Please try again.')
      } finally {
        setIsSubmitting(false)
      }
      return
    }
  }

  const handleDemoAccess = async () => {
    setErrorMsg(null)
    setIsSubmitting(true)
    try {
      await demoLogin()
    } catch (err: any) {
      setErrorMsg(err.message || 'Demo sign-in failed. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleGoogleOAuth = () => {
    setIsSubmitting(true)
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173'
    window.location.href = `${API_BASE_URL}/api/auth/google/login?redirect_to=${encodeURIComponent(origin)}`
  }

  const handleGithubOAuth = () => {
    setIsSubmitting(true)
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173'
    window.location.href = `${API_BASE_URL}/api/auth/github/login?redirect_to=${encodeURIComponent(origin)}`
  }

  return (
    <div className="min-h-screen bg-slate-50/70 dark:bg-zinc-950 font-sans antialiased text-foreground flex items-center justify-center p-4 selection:bg-indigo-500 selection:text-white relative overflow-hidden">
      {/* Subtle brand ambient lighting */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-indigo-500/10 dark:bg-indigo-500/15 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-purple-500/10 dark:bg-purple-500/15 rounded-full blur-3xl" />
      </div>

      <div className={cn('relative w-full z-10 transition-all duration-300', mode === 'register' ? 'max-w-xl' : 'max-w-md')}>
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-indigo-600 text-white shadow-xl shadow-indigo-600/25 mb-3">
            <FileSpreadsheet className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
            SynaptiFi CFO
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Autonomous Finance Operations • Financial Reconciliation & Audit
          </p>
          <div className="flex items-center justify-center gap-2 mt-2.5">
            <Badge
              variant="outline"
              className="bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 text-[10px] py-0.5 px-2.5"
            >
              <ShieldCheck className="w-3 h-3 mr-1" />
              Enterprise Authentication & Tenancy
            </Badge>
          </div>
        </div>

        {/* Card Container */}
        <div className="bg-card text-card-foreground border border-border shadow-xl rounded-2xl p-6 md:p-8 space-y-5">
          {/* Mode Switch Tabs (3 Modes: Sign In, Create Account, Org Member) */}
          <div className="flex rounded-xl bg-muted/80 p-1 border border-border/80 text-xs">
            <button
              type="button"
              onClick={() => {
                setMode('login')
                setErrorMsg(null)
                setSuccessMsg(null)
              }}
              className={cn(
                'flex-1 py-2 font-semibold rounded-lg transition-all cursor-pointer',
                mode === 'login'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register')
                setErrorMsg(null)
                setSuccessMsg(null)
              }}
              className={cn(
                'flex-1 py-2 font-semibold rounded-lg transition-all cursor-pointer',
                mode === 'register'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('member')
                setErrorMsg(null)
                setSuccessMsg(null)
              }}
              className={cn(
                'flex-1 py-2 font-semibold rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1',
                mode === 'member'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              <Users className="w-3 h-3" />
              <span>Org Member</span>
            </button>
          </div>

          {/* Error & Success Feedback */}
          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Mode 1: ORGANIZATION MEMBER LOGIN */}
          {mode === 'member' && (
            <div className="space-y-4 animate-in fade-in">
              <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/60 text-xs text-indigo-900 dark:text-indigo-200">
                <div className="flex items-center gap-2 font-semibold">
                  <Building2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  Organization Member Portal
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Invited team members of Enterprise ($199) and Business ($300) organizations sign in with their Organization ID and work email.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-3.5">
                {/* Organization ID or Code */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    Organization ID / Code
                  </label>
                  <Input
                    type="text"
                    placeholder="e.g. 1 or acme-corp"
                    value={memberOrgId}
                    onChange={(e) => setMemberOrgId(e.target.value)}
                    className="bg-background border-input focus:border-indigo-500 text-xs py-2 text-foreground"
                    required
                  />
                  <p className="text-[10px] text-muted-foreground">
                    Provided in your team member invitation or by your company administrator.
                  </p>
                </div>

                {/* Work Email */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    Invited Work Email
                  </label>
                  <Input
                    type="email"
                    placeholder="colleague@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="bg-background border-input focus:border-indigo-500 text-xs py-2 text-foreground"
                    required
                  />
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      Password
                    </span>
                  </label>
                  <div className="relative">
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="bg-background border-input focus:border-indigo-500 text-xs py-2 pr-9 text-foreground"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2 text-xs shadow-md shadow-indigo-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Authenticating Member...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In to Organization</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </Button>
              </form>
            </div>
          )}

          {/* Mode 2: STANDARD SIGN IN */}
          {mode === 'login' && (
            <div className="space-y-4 animate-in fade-in">
              {/* Social OAuth Options */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleGoogleOAuth}
                    disabled={isSubmitting}
                    className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-border bg-background hover:bg-muted text-xs font-medium text-foreground transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.14-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                      />
                    </svg>
                    <span>Google</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleGithubOAuth}
                    disabled={isSubmitting}
                    className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-border bg-background hover:bg-muted text-xs font-medium text-foreground transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                  >
                    <svg className="w-4 h-4 fill-current text-foreground" viewBox="0 0 24 24">
                      <path
                        fillRule="evenodd"
                        clipRule="evenodd"
                        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                      />
                    </svg>
                    <span>GitHub</span>
                  </button>
                </div>

                <div className="relative flex items-center justify-center my-3">
                  <div className="border-t border-border w-full" />
                  <span className="bg-card px-3 text-[10px] uppercase font-semibold tracking-wider text-muted-foreground absolute">
                    Or email sign in
                  </span>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    Work Email Address
                  </label>
                  <Input
                    type="email"
                    placeholder="executive@synaptifi.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="bg-background border-input focus:border-indigo-500 text-xs py-2 text-foreground"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      Password
                    </span>
                  </label>
                  <div className="relative">
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="bg-background border-input focus:border-indigo-500 text-xs py-2 pr-9 text-foreground"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2 text-xs shadow-md shadow-indigo-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing In...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In to Dashboard</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </Button>
              </form>

              {/* Demo Access Button */}
              <div className="pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={handleDemoAccess}
                  disabled={isSubmitting}
                  className="w-full py-2.5 px-3 rounded-xl border border-dashed border-indigo-300 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/30 hover:bg-indigo-100/70 dark:hover:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-xs font-semibold flex items-center justify-center gap-2 transition-all group cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 group-hover:rotate-12 transition-transform" />
                  <span>One-Click Instant Demo CFO Access</span>
                </button>
                <p className="text-[10px] text-center text-muted-foreground mt-1.5">
                  Instantly preview autonomous reconciliation without credentials
                </p>
              </div>
            </div>
          )}

          {/* Mode 3: CREATE ACCOUNT (WITH PLAN SELECTION & ROLE/ORG MAPPING) */}
          {mode === 'register' && (
            <form onSubmit={handleSubmit} className="space-y-4 animate-in fade-in">
              {/* 1. Step: Select Plan */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    Select Plan & Tenancy Tier
                  </label>
                  <span className="text-[10px] text-muted-foreground">Select one option</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {REGISTRATION_PLANS.map((p) => {
                    const isSelected = selectedPlan === p.id
                    return (
                      <div
                        key={p.id}
                        onClick={() => setSelectedPlan(p.id)}
                        className={cn(
                          'relative rounded-xl border p-3 cursor-pointer transition-all duration-150 select-none flex flex-col justify-between',
                          isSelected
                            ? 'border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/40 ring-1 ring-indigo-600'
                            : 'border-border bg-background hover:bg-muted/50'
                        )}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-foreground">{p.name}</span>
                              {p.badge && (
                                <Badge
                                  variant="secondary"
                                  className="text-[9px] px-1.5 py-0 font-medium bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300"
                                >
                                  {p.badge}
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-baseline gap-1 mt-0.5">
                              <span className="text-base font-extrabold text-foreground">{p.price}</span>
                              <span className="text-[10px] text-muted-foreground">{p.period}</span>
                            </div>
                          </div>
                          <div
                            className={cn(
                              'h-4 w-4 rounded-full border flex items-center justify-center shrink-0 mt-0.5',
                              isSelected
                                ? 'border-indigo-600 bg-indigo-600 text-white'
                                : 'border-muted-foreground/40'
                            )}
                          >
                            {isSelected && <Check className="w-2.5 h-2.5" />}
                          </div>
                        </div>

                        <div className="mt-2 pt-2 border-t border-border/50 text-[10.5px] space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">Schema Role:</span>
                            <span className="font-semibold text-foreground">{p.role}</span>
                          </div>
                          <p className="text-muted-foreground/90 leading-snug">{p.seats}</p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* 2. Organization Name input (Only shown for $199 Enterprise and $300 Business plans) */}
              {selectedPlan === 'enterprise' || selectedPlan === 'business' ? (
                <div className="space-y-1.5 animate-in fade-in">
                  <label className="text-xs font-medium text-foreground flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      Organization / Legal Firm Name
                    </span>
                    <Badge
                      variant="outline"
                      className="text-[9px] py-0 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300"
                    >
                      {selectedPlan === 'enterprise' ? 'Assigned: Admin Role' : 'Assigned: Owner Role'}
                    </Badge>
                  </label>
                  <Input
                    type="text"
                    placeholder="e.g. Apex Global Financial"
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    className="bg-background border-input focus:border-indigo-500 text-xs py-2 text-foreground"
                    required
                  />
                  <p className="text-[10px] text-muted-foreground">
                    {selectedPlan === 'enterprise'
                      ? 'Creates a single dedicated Organization with Admin permissions and up to 10 member seats.'
                      : 'Creates a corporate multi-entity Organization with Owner permissions, up to 10 legal entities, and 10 members per company.'}
                  </p>
                </div>
              ) : (
                /* Note for Starter & Pro: default org "Organization" */
                <div className="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/60 text-[11px] text-indigo-950 dark:text-indigo-200 flex items-start gap-2 animate-in fade-in">
                  <Building2 className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600 dark:text-indigo-400" />
                  <div>
                    <span className="font-semibold">Assigned Role: Individual</span>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Auto-provisions primary company under default organization &quot;Organization&quot;. Single-user workspace with no member invitations or RBAC section in navbar.
                    </p>
                  </div>
                </div>
              )}

              {/* Full Legal Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground flex items-center gap-1.5">
                  <UserIcon className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  Full Legal / Professional Name
                </label>
                <Input
                  type="text"
                  placeholder="e.g. Alex Vance"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="bg-background border-input focus:border-indigo-500 text-xs py-2 text-foreground"
                  required
                />
              </div>

              {/* Email Field */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  Work Email Address
                </label>
                <Input
                  type="email"
                  placeholder="executive@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="bg-background border-input focus:border-indigo-500 text-xs py-2 text-foreground"
                  required
                />
              </div>

              {/* Password Field */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    Password
                  </span>
                  <span className="text-[10px] text-muted-foreground">Min 6 characters</span>
                </label>
                <div className="relative">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="bg-background border-input focus:border-indigo-500 text-xs py-2 pr-9 text-foreground"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Country Selection */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-foreground flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    Country / Regional Headquarters
                  </span>
                  <Badge
                    variant="outline"
                    className="text-[9px] py-0 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300"
                  >
                    Required
                  </Badge>
                </label>
                <div className="relative">
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full bg-background border border-input focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 rounded-md text-xs py-2 px-3 text-foreground outline-none transition-colors appearance-none cursor-pointer"
                  >
                    {COUNTRY_OPTIONS.map((c) => (
                      <option key={c.code} value={c.name} className="bg-background text-foreground">
                        {c.flag} {c.name}
                      </option>
                    ))}
                    <option value="Other" className="bg-background text-foreground">
                      🌐 Other International Territory
                    </option>
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-muted-foreground">
                    ▼
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2 text-xs shadow-md shadow-indigo-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Provisioning Workspace...</span>
                  </>
                ) : (
                  <>
                    <span>Complete Registration & Launch</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
