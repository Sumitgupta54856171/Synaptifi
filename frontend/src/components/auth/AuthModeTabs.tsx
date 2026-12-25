const modes = { login: 'Sign in', register: 'Create account', member: 'Org member' }
type Mode = keyof typeof modes

interface AuthModeTabsProps {
  mode: Mode
  onSelectMode: (mode: Mode) => void
}

export function AuthModeTabs({ mode, onSelectMode }: AuthModeTabsProps) {
  return (
    <div className="access-tabs" role="group" aria-label="Account access">
      {(Object.keys(modes) as Mode[]).map(key => (
        <button key={key} type="button" aria-pressed={mode === key} onClick={() => onSelectMode(key)}>
          {modes[key]}
        </button>
      ))}
    </div>
  )
}
