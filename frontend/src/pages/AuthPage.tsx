import { useState, useEffect, type FormEvent } from 'react'
import { AlertCircle, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { API_BASE_URL } from '../services/api'
import { cn } from '../lib/utils'
import {
  AuthHeader,
  AuthModeTabs,
  LoginForm,
  MemberLoginForm,
  RegisterForm,
} from '../components/auth'

export function AuthPage() {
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

  const handleSubmit = async (e: FormEvent) => {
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
        <AuthHeader />

        {/* Card Container */}
        <div className="bg-card text-card-foreground border border-border shadow-xl rounded-2xl p-6 md:p-8 space-y-5">
          {/* Mode Switch Tabs (3 Modes: Sign In, Create Account, Org Member) */}
          <AuthModeTabs
            mode={mode}
            onSelectMode={(m) => {
              setMode(m)
              setErrorMsg(null)
              setSuccessMsg(null)
            }}
          />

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
            <MemberLoginForm
              memberOrgId={memberOrgId}
              setMemberOrgId={setMemberOrgId}
              email={email}
              setEmail={setEmail}
              password={password}
              setPassword={setPassword}
              showPassword={showPassword}
              setShowPassword={setShowPassword}
              isSubmitting={isSubmitting}
              onSubmit={handleSubmit}
            />
          )}

          {/* Mode 2: STANDARD SIGN IN */}
          {mode === 'login' && (
            <LoginForm
              email={email}
              setEmail={setEmail}
              password={password}
              setPassword={setPassword}
              showPassword={showPassword}
              setShowPassword={setShowPassword}
              isSubmitting={isSubmitting}
              onSubmit={handleSubmit}
              onDemoAccess={handleDemoAccess}
              onGoogleOAuth={handleGoogleOAuth}
              onGithubOAuth={handleGithubOAuth}
            />
          )}

          {/* Mode 3: CREATE ACCOUNT */}
          {mode === 'register' && (
            <RegisterForm
              selectedPlan={selectedPlan}
              setSelectedPlan={setSelectedPlan}
              organizationName={organizationName}
              setOrganizationName={setOrganizationName}
              fullName={fullName}
              setFullName={setFullName}
              email={email}
              setEmail={setEmail}
              password={password}
              setPassword={setPassword}
              showPassword={showPassword}
              setShowPassword={setShowPassword}
              country={country}
              setCountry={setCountry}
              isSubmitting={isSubmitting}
              onSubmit={handleSubmit}
            />
          )}
        </div>
      </div>
    </div>
  )
}
