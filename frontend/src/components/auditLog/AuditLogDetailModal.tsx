import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { FileCode } from 'lucide-react'
import type { AuditLogItem } from '../../types'

interface AuditLogDetailModalProps {
  selectedLog: AuditLogItem | null
  onClose: () => void
}

export function AuditLogDetailModal({
  selectedLog,
  onClose,
}: AuditLogDetailModalProps) {
  if (!selectedLog) return null

  return (
    <Dialog open={!!selectedLog} onOpenChange={() => onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-mono text-sm">
            <FileCode className="h-4 w-4 text-indigo-600" />
            Event Payload: {selectedLog.action}
          </DialogTitle>
          <DialogDescription>
            Recorded on {new Date(selectedLog.created_at).toLocaleString()}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          <div className="grid grid-cols-2 gap-2 text-xs border-b border-border pb-3">
            <div>
              <span className="text-muted-foreground">Actor:</span>{' '}
              <span className="font-medium text-foreground">{selectedLog.user_email}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Resource:</span>{' '}
              <span className="font-mono text-foreground">{selectedLog.resource_type}</span>
            </div>
            <div>
              <span className="text-muted-foreground">IP Address:</span>{' '}
              <span className="font-mono text-foreground">{selectedLog.ip_address || 'N/A'}</span>
            </div>
            <div>
              <span className="text-muted-foreground">Resource ID:</span>{' '}
              <span className="font-mono text-foreground">{selectedLog.resource_id || 'N/A'}</span>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-foreground block mb-1">
              Metadata &amp; Parameters:
            </label>
            <pre className="p-3 bg-muted rounded-lg font-mono text-[11px] overflow-x-auto max-h-60 text-foreground">
              {(() => {
                try {
                  return JSON.stringify(JSON.parse(selectedLog.details || '{}'), null, 2)
                } catch {
                  return selectedLog.details || '{}'
                }
              })()}
            </pre>
          </div>

          <div className="pt-2 flex justify-end">
            <Button size="sm" onClick={onClose} className="text-xs cursor-pointer">
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
