import React, { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { toast } from 'sonner'

interface CreatedKeyTokenModalProps {
  token: string | null
  onClose: () => void
}

export const CreatedKeyTokenModal: React.FC<CreatedKeyTokenModalProps> = ({
  token,
  onClose,
}) => {
  const [copiedToken, setCopiedToken] = useState(false)

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text)
    setCopiedToken(true)
    toast.success('Copied to clipboard')
    setTimeout(() => setCopiedToken(false), 2500)
  }

  return (
    <Dialog open={!!token} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-emerald-600">
            <Check className="h-5 w-5" />
            API Key Generated
          </DialogTitle>
          <DialogDescription>
            Copy this key immediately. For security reasons, it will not be displayed again.
          </DialogDescription>
        </DialogHeader>

        {token && (
          <div className="space-y-3 py-2">
            <div className="flex items-center gap-2">
              <Input
                readOnly
                value={token}
                className="text-xs font-mono bg-muted select-all"
              />
              <Button
                size="icon"
                variant="outline"
                onClick={() => handleCopy(token)}
                className="shrink-0 h-9 w-9"
                title="Copy Key"
              >
                {copiedToken ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>

            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-700 dark:text-amber-300 text-xs">
              Keep this key confidential. Anyone possessing this token can interact with your organization's financial records.
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                size="sm"
                onClick={onClose}
                className="bg-indigo-600 text-white"
              >
                I have saved this key
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
