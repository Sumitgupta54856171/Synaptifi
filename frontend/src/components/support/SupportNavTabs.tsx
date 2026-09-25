import React from 'react'
import { Bot, Paperclip, Clock } from 'lucide-react'

interface SupportNavTabsProps {
  activeTab: 'chat' | 'ticket' | 'history'
  onTabChange: (tab: 'chat' | 'ticket' | 'history') => void
  totalTicketsCount?: number
}

export const SupportNavTabs: React.FC<SupportNavTabsProps> = ({
  activeTab,
  onTabChange,
  totalTicketsCount,
}) => {
  return (
    <div className="flex overflow-x-auto border-b border-border bg-card rounded-xl p-1 shadow-xs">
      <button
        type="button"
        onClick={() => onTabChange('chat')}
        className={`min-w-max flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-medium text-xs sm:text-sm transition-all cursor-pointer ${
          activeTab === 'chat'
            ? 'bg-indigo-600 text-white shadow-sm'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
        }`}
      >
        <Bot className="w-4 h-4" />
        AI Support Specialist
        <span className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/30 text-white font-mono">
          Strict Scope
        </span>
      </button>

      <button
        type="button"
        onClick={() => onTabChange('ticket')}
        className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-medium text-xs sm:text-sm transition-all cursor-pointer ${
          activeTab === 'ticket'
            ? 'bg-indigo-600 text-white shadow-sm'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
        }`}
      >
        <Paperclip className="w-4 h-4" />
        Submit Ticket
        <span className="hidden sm:inline text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-700 font-semibold font-mono">
          24-48h SLA
        </span>
      </button>

      <button
        type="button"
        onClick={() => onTabChange('history')}
        className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg font-medium text-xs sm:text-sm transition-all cursor-pointer ${
          activeTab === 'history'
            ? 'bg-indigo-600 text-white shadow-sm'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
        }`}
      >
        <Clock className="w-4 h-4" />
        Ticket Tracker
        {totalTicketsCount !== undefined && totalTicketsCount > 0 && (
          <span className="ml-1 px-1.5 py-0.5 text-[11px] rounded-full bg-slate-200 text-slate-700">
            {totalTicketsCount}
          </span>
        )}
      </button>
    </div>
  )
}
