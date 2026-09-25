import { useState } from 'react'
import { PlusCircle, Loader2 } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from '@/components/ui/sonner'

interface RecordTransactionFormProps {
  submitting: boolean
  onSubmitTransaction: (payload: {
    transaction_date: string
    received_amount: number
    description: string
  }) => Promise<void>
}

export function RecordTransactionForm({
  submitting,
  onSubmitTransaction,
}: RecordTransactionFormProps) {
  const [transactionDate, setTransactionDate] = useState(
    new Date().toISOString().split('T')[0]
  )
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!transactionDate) {
      toast.error('Please choose a transaction date.')
      return
    }
    const numAmount = parseFloat(amount)
    if (isNaN(numAmount) || numAmount <= 0) {
      toast.error('Please enter a valid deposit amount greater than $0.00.')
      return
    }
    if (!description.trim()) {
      toast.error('Please enter a description or wire memo.')
      return
    }

    try {
      await onSubmitTransaction({
        transaction_date: transactionDate,
        received_amount: Math.round(numAmount * 100) / 100,
        description: description.trim(),
      })
      setAmount('')
      setDescription('')
    } catch {
      // Error handled by mutation
    }
  }

  return (
    <Card className="shadow-sm border-border">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-md bg-primary/10 text-primary">
            <PlusCircle className="h-4 w-4" />
          </div>
          <CardTitle className="text-base font-bold">Record Bank Transaction</CardTitle>
        </div>
        <CardDescription className="text-xs">
          Add wire transfers, ACH deposits, or checks. The AI reconciliation agent compares these records against pending invoices.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                Transaction Date <span className="text-rose-500">*</span>
              </label>
              <Input
                type="date"
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                disabled={submitting}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">
                Received Amount (USD) <span className="text-rose-500">*</span>
              </label>
              <Input
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                disabled={submitting}
                required
              />
            </div>

            <div className="space-y-1.5 sm:col-span-1">
              <label className="text-xs font-semibold text-foreground">
                Description / Wire Memo <span className="text-rose-500">*</span>
              </label>
              <Input
                type="text"
                placeholder="e.g. ACH DEP: Snowflake Inc INV-001"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={submitting}
                required
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={submitting}
              className="h-9 px-4 gap-2 text-xs font-semibold"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Recording...
                </>
              ) : (
                <>
                  <PlusCircle className="h-3.5 w-3.5" />
                  Add Transaction
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
