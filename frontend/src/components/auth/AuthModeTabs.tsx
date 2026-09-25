import { Users } from 'lucide-react'
import { cn } from '../../lib/utils'

interface AuthModeTabsProps {
  mode: 'login' | 'register' | 'member'
  onSelectMode: (mode: 'login' | 'register' | 'member') => void
}

export function AuthModeTabs({ mode, onSelectMode }: AuthModeTabsProps) {
  return (
    <div className="flex rounded-xl bg-muted/80 p-1 border border-border/80 text-xs">
      <button
        type="button"
        onClick={() => onSelectMode('login')}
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
        onClick={() => onSelectMode('register')}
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
        onClick={() => onSelectMode('member')}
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
  )
}
