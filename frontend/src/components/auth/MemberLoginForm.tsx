import type { FormEvent } from 'react'
import { Building2, Mail, Lock, Eye, EyeOff, Loader2, ArrowRight } from 'lucide-react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'

interface MemberLoginFormProps {
  memberOrgId: string
  setMemberOrgId: (id: string) => void
  email: string
  setEmail: (email: string) => void
  password: string
  setPassword: (password: string) => void
  showPassword: boolean
  setShowPassword: (show: boolean) => void
  isSubmitting: boolean
  onSubmit: (e: FormEvent) => void
}

export function MemberLoginForm({
  memberOrgId,
  setMemberOrgId,
  email,
  setEmail,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  isSubmitting,
  onSubmit,
}: MemberLoginFormProps) {
  return (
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

      <form onSubmit={onSubmit} className="space-y-3.5">
        {/* Organization ID or Code */}
        <div className="space-y-1.5">
          <label htmlFor="field-0" className="text-xs font-medium text-foreground flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            Organization ID / Code
          </label>
          <Input id="field-0"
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
          <label htmlFor="field-1" className="text-xs font-medium text-foreground flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            Invited Work Email
          </label>
          <Input id="field-1"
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
          <label htmlFor="field-2" className="text-xs font-medium text-foreground flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              Password
            </span>
          </label>
          <div className="relative">
            <Input id="field-2"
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
  )
}
