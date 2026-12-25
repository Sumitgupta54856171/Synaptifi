import { Briefcase, Check } from 'lucide-react'
import { Badge } from '../ui/badge'
import { cn } from '../../lib/utils'
import { REGISTRATION_PLANS } from './authConstants'

interface PlanSelectorProps {
  selectedPlan: 'starter' | 'pro' | 'enterprise' | 'business'
  onSelectPlan: (plan: 'starter' | 'pro' | 'enterprise' | 'business') => void
}

export function PlanSelector({ selectedPlan, onSelectPlan }: PlanSelectorProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-foreground flex flex-wrap items-center gap-1.5">
          <Briefcase className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          Choose your plan
        </label>
        <span className="text-[10px] text-muted-foreground">Select one option</span>
      </div>

      <div className="grid min-[350px]:grid-cols-2 gap-2.5">
        {REGISTRATION_PLANS.map((p) => {
          const isSelected = selectedPlan === p.id
          return (
            <button
              type="button" aria-pressed={isSelected}
              key={p.id}
              onClick={() => onSelectPlan(p.id)}
              className={cn(
                'relative text-left rounded-xl border p-2 sm:p-3 cursor-pointer transition-all duration-150 select-none flex flex-col justify-between',
                isSelected
                  ? 'border-indigo-600 bg-indigo-50/60 dark:bg-indigo-950/40 ring-1 ring-indigo-600'
                  : 'border-border bg-background hover:bg-muted/50'
              )}
            >
              <div className="flex items-start justify-between gap-1.5">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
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
                  <span className="text-muted-foreground">Role</span>
                  <span className="font-semibold text-foreground">{p.role}</span>
                </div>
                <p className="text-muted-foreground/90 leading-snug">{p.seats}</p>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
