import type { FormEvent } from 'react'
import { Mail, Lock, Eye, EyeOff, Loader2, ArrowRight, Play } from 'lucide-react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { SocialLoginButtons } from './SocialLoginButtons'

interface LoginFormProps {
  email: string
  setEmail: (email: string) => void
  password: string
  setPassword: (password: string) => void
  showPassword: boolean
  setShowPassword: (show: boolean) => void
  isSubmitting: boolean
  onSubmit: (e: FormEvent) => void
  onDemoAccess: () => void
  onGoogleOAuth: () => void
  onGithubOAuth: () => void
}

export function LoginForm({
  email,
  setEmail,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  isSubmitting,
  onSubmit,
  onDemoAccess,
  onGoogleOAuth,
  onGithubOAuth,
}: LoginFormProps) {
  return (
    <div className="login-stack">
      {/* Social OAuth Options */}
      <SocialLoginButtons
        onGoogleOAuth={onGoogleOAuth}
        onGithubOAuth={onGithubOAuth}
        disabled={isSubmitting}
      />

      <form onSubmit={onSubmit} className="space-y-4">
        <div className="login-field">
          <label htmlFor="field-0" className="text-xs font-medium text-foreground flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            Work email
          </label>
          <Input id="field-0"
            type="email"
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="bg-background border-input focus:border-indigo-500 text-xs py-2 text-foreground"
            required
          />
        </div>

        <div className="login-field">
          <label htmlFor="field-1" className="text-xs font-medium text-foreground flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              Password
            </span>
          </label>
          <div className="relative">
            <Input id="field-1"
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="bg-background border-input focus:border-indigo-500 text-xs py-2 pr-9 text-foreground"
              required
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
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
              <span>Sign in</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </Button>
      </form>

      {/* Demo Access Button */}
      <div className="demo-access">
        <button
          type="button"
          onClick={onDemoAccess}
          disabled={isSubmitting}
          className="w-full py-2.5 px-3 rounded-xl border border-dashed border-indigo-300 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/30 hover:bg-indigo-100/70 dark:hover:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 text-xs font-semibold flex items-center justify-center gap-2 transition-all group cursor-pointer"
        >
          <Play className="w-4 h-4 text-indigo-600 dark:text-indigo-400 group-hover:rotate-12 transition-transform" />
          <span>Explore demo workspace</span>
        </button>
      </div>
    </div>
  )
}
