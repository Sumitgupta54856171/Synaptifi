import React from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, AlertCircle, ArrowRight, X } from 'lucide-react'

export interface MergeNotificationState {
  type: 'success' | 'error' | 'info'
  message: string
  link?: { to: string; text: string }
}

interface FileMergeNotificationProps {
  notification: MergeNotificationState | null
  onDismiss: () => void
}

export const FileMergeNotification: React.FC<FileMergeNotificationProps> = ({
  notification,
  onDismiss,
}) => {
  if (!notification) return null

  return (
    <div
      className={`flex items-start justify-between p-4 rounded-xl border text-sm transition-all ${
        notification.type === 'success'
          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
          : notification.type === 'error'
          ? 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          : 'bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-300'
      }`}
    >
      <div className="flex items-center gap-3">
        {notification.type === 'success' ? (
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
        ) : (
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
        )}
        <div>
          <p className="font-medium">{notification.message}</p>
          {notification.link && (
            <Link
              to={notification.link.to}
              className="inline-flex items-center gap-1 font-semibold underline mt-1 hover:opacity-80"
            >
              {notification.link.text} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}
