import type { FormEvent } from 'react'
import {
  Building2,
  User as UserIcon,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  ArrowRight,
} from 'lucide-react'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Badge } from '../ui/badge'
import { PlanSelector } from './PlanSelector'
import { COUNTRY_OPTIONS } from './authConstants'

interface RegisterFormProps {
  selectedPlan: 'starter' | 'pro' | 'enterprise' | 'business'
  setSelectedPlan: (plan: 'starter' | 'pro' | 'enterprise' | 'business') => void
  organizationName: string
  setOrganizationName: (name: string) => void
  fullName: string
  setFullName: (name: string) => void
  email: string
  setEmail: (email: string) => void
  password: string
  setPassword: (password: string) => void
  showPassword: boolean
  setShowPassword: (show: boolean) => void
  country: string
  setCountry: (country: string) => void
  isSubmitting: boolean
  onSubmit: (e: FormEvent) => void
}

export function RegisterForm({
  selectedPlan,
  setSelectedPlan,
  organizationName,
  setOrganizationName,
  fullName,
  setFullName,
  email,
  setEmail,
  password,
  setPassword,
  showPassword,
  setShowPassword,
  country,
  setCountry,
  isSubmitting,
  onSubmit,
}: RegisterFormProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-4 animate-in fade-in">
      {/* 1. Step: Select Plan */}
      <PlanSelector selectedPlan={selectedPlan} onSelectPlan={setSelectedPlan} />

      {/* 2. Organization Name input (Only shown for $199 Enterprise and $300 Business plans) */}
      {selectedPlan === 'enterprise' || selectedPlan === 'business' ? (
        <div className="space-y-1.5 animate-in fade-in">
          <label htmlFor="field-0" className="text-xs font-medium text-foreground flex items-center justify-between">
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
          <Input id="field-0"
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
        <label htmlFor="field-1" className="text-xs font-medium text-foreground flex items-center gap-1.5">
          <UserIcon className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          Full Legal / Professional Name
        </label>
        <Input id="field-1"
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
        <label htmlFor="field-2" className="text-xs font-medium text-foreground flex items-center gap-1.5">
          <Mail className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          Work Email Address
        </label>
        <Input id="field-2"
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
        <label htmlFor="field-3" className="text-xs font-medium text-foreground flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            Password
          </span>
          <span className="text-[10px] text-muted-foreground">Min 6 characters</span>
        </label>
        <div className="relative">
          <Input id="field-3"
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

      {/* Country Selection */}
      <div className="space-y-1.5">
        <label htmlFor="field-4" className="text-xs font-medium text-foreground flex items-center justify-between">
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
          <select id="field-4"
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
  )
}
