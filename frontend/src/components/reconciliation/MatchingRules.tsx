import type { MatchingSettings } from '@/types'

const rules = [
  ['preview', 'Preview only', 'Turn off to run again and save new decisions. AI results may vary.'],
  ['retry_exceptions', 'Retry unresolved invoices', 'Recheck automated exceptions with no linked payments. Keep human decisions intact.'],
  ['allow_many_to_one', 'One payment for multiple invoices', 'Require a unique exact total and matching references or dates.'],
  ['verify_relationships', 'Verify related companies', 'Use public ownership evidence and reuse verified relationships for 96 hours.'],
  ['match_by_value', 'Exact amount matching', 'Require one payment with a matching reference or a date within three days.'],
  ['complete_partials', 'Apply payments to open balances', 'Check existing partial invoices before recording new partial payments.'],
  ['detect_partials', 'Record new partial payments', 'Keep the outstanding balance open for future runs.'],
] as const

interface Props {
  settings: MatchingSettings
  onChange: (settings: MatchingSettings) => void
}

export function MatchingRules({ settings, onChange }: Props) {
  return (
    <fieldset className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <legend className="mb-2 text-sm font-semibold">Matching rules for this run</legend>
      <label className="rounded-xl border p-3 text-sm font-medium">
        Maximum group size
        <select className="mt-2 block w-full rounded-lg border bg-background p-2 text-sm"
          value={settings.combination_limit}
          onChange={event => onChange({ ...settings, combination_limit: Number(event.target.value) })}>
          {Array.from({ length: 10 }, (_, i) =>
            <option key={i} value={i + 1}>{i === 0 ? '1 · Single matches only' : i + 1}</option>)}
        </select>
        <span className="mt-1 block text-xs font-normal text-muted-foreground">Applies to payments and invoices per group.</span>
      </label>
      {rules.map(([key, title, info]) => {
        const disabled = key === 'allow_many_to_one' && settings.combination_limit === 1
        return (
          <label key={key} className="flex cursor-pointer items-start gap-3 rounded-xl border bg-background/60 p-3 transition-colors has-checked:border-indigo-200 has-checked:bg-indigo-50/50 has-disabled:opacity-60">
            <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-indigo-600"
              disabled={disabled} checked={!disabled && settings[key]}
              onChange={event => onChange({ ...settings, [key]: event.target.checked })} />
            <span className="text-sm font-medium">{title}
              <span className="mt-1 block text-xs font-normal leading-relaxed text-muted-foreground">{info}</span>
            </span>
          </label>
        )
      })}
    </fieldset>
  )
}
