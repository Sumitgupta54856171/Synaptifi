import React, { useState } from 'react'
import { Key } from 'lucide-react'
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

interface CreateApiKeyModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (data: { name: string; scopes: string }) => Promise<void>
  isLoading: boolean
}

export const CreateApiKeyModal: React.FC<CreateApiKeyModalProps> = ({
  open,
  onOpenChange,
  onSubmit,
  isLoading,
}) => {
  const [keyName, setKeyName] = useState('')
  const [keyScopes, setKeyScopes] = useState('read,write')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!keyName.trim()) {
      toast.error('Key name is required')
      return
    }

    await onSubmit({
      name: keyName.trim(),
      scopes: keyScopes,
    })

    setKeyName('')
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Key className="h-5 w-5 text-indigo-600" />
            Generate API Key
          </DialogTitle>
          <DialogDescription>
            Create a programmatic token with access to your financial organization.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-3.5 py-2">
          <div>
            <label className="text-xs font-medium text-foreground block mb-1">
              Key Label / Description *
            </label>
            <Input
              placeholder="e.g. ERP Integration Pipeline"
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              required
              className="text-xs"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-foreground block mb-1">
              Access Scopes
            </label>
            <select
              value={keyScopes}
              onChange={(e) => setKeyScopes(e.target.value)}
              className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="read,write">Read & Write (Full Automation)</option>
              <option value="read">Read Only (Analytics & Reporting)</option>
              <option value="invoices:write">Invoices Ingestion Only</option>
              <option value="reconciliation:execute">Reconciliation Engine Only</option>
            </select>
          </div>

          <DialogFooter className="pt-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={isLoading}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              {isLoading ? 'Generating...' : 'Create Key'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
