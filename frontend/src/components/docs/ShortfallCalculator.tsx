import { useState } from 'react'
import { Sliders } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'

export function ShortfallCalculator() {
  const [calcInvoiceAmount, setCalcInvoiceAmount] = useState<number>(6550)
  const [calcBankAmount, setCalcBankAmount] = useState<number>(6400)
  const [calcMaxFee, setCalcMaxFee] = useState<number>(100)
  const [calcMaxFeePct, setCalcMaxFeePct] = useState<number>(5.0)

  // Live 5-Layer Calculator computations
  const shortfallAmount = Math.max(0, calcInvoiceAmount - calcBankAmount)
  const shortfallPct = calcInvoiceAmount > 0 ? (shortfallAmount / calcInvoiceAmount) * 100 : 0
  const isPctExceeded = shortfallPct > calcMaxFeePct
  const isCeilingExceeded = shortfallAmount > calcMaxFee
  const isEscrow = isPctExceeded || isCeilingExceeded

  return (
    <Card className="border-border shadow-xs">
      <CardHeader className="p-5 sm:p-6 border-b">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Sliders className="h-4 w-4 text-indigo-600" />
              <span>Interactive 5-Layer Fee Shortfall Simulator</span>
            </CardTitle>
            <CardDescription className="text-xs mt-1">
              Test the mathematical decision boundary for payment gateway interchange fees and wire deductions.
            </CardDescription>
          </div>
          <Badge variant={isEscrow ? 'destructive' : 'secondary'} className="text-xs font-mono font-bold">
            {isEscrow ? 'ACTION: HUMAN ESCROW' : 'ACTION: AUTO-ABSORB & SETTLE'}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-5 sm:p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div>
            <label className="font-medium text-foreground block mb-1">Invoice Amount ($)</label>
            <Input
              type="number"
              value={calcInvoiceAmount}
              onChange={(e) => setCalcInvoiceAmount(Number(e.target.value))}
              className="font-mono text-xs"
            />
          </div>
          <div>
            <label className="font-medium text-foreground block mb-1">Bank Payment Received ($)</label>
            <Input
              type="number"
              value={calcBankAmount}
              onChange={(e) => setCalcBankAmount(Number(e.target.value))}
              className="font-mono text-xs"
            />
          </div>
          <div>
            <label className="font-medium text-foreground block mb-1">Max Shortfall % Limit</label>
            <Input
              type="number"
              value={calcMaxFeePct}
              onChange={(e) => setCalcMaxFeePct(Number(e.target.value))}
              className="font-mono text-xs"
            />
          </div>
          <div>
            <label className="font-medium text-foreground block mb-1">Max Dollar Ceiling ($)</label>
            <Input
              type="number"
              value={calcMaxFee}
              onChange={(e) => setCalcMaxFee(Number(e.target.value))}
              className="font-mono text-xs"
            />
          </div>
        </div>

        {/* Breakdown Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 rounded-xl border border-border bg-card">
            <p className="text-[10px] font-mono text-muted-foreground">LAYER 1: SHORTFALL %</p>
            <p className="text-base font-bold text-foreground mt-1">{shortfallPct.toFixed(2)}%</p>
            <p className={`text-[11px] mt-1 ${isPctExceeded ? 'text-destructive font-semibold' : 'text-emerald-600'}`}>
              {isPctExceeded ? `> ${calcMaxFeePct}% (Exceeds limit -> Escrow)` : `<= ${calcMaxFeePct}% (Passes to Layer 2)`}
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border bg-card">
            <p className="text-[10px] font-mono text-muted-foreground">LAYER 2: ABSOLUTE CEILING</p>
            <p className="text-base font-bold text-foreground mt-1">${shortfallAmount.toFixed(2)}</p>
            <p className={`text-[11px] mt-1 ${isCeilingExceeded ? 'text-destructive font-semibold' : 'text-emerald-600'}`}>
              {isCeilingExceeded ? `> $${calcMaxFee} limit (Exceeds ceiling -> Escrow)` : `<= $${calcMaxFee} limit (Passes to Layer 3)`}
            </p>
          </div>

          <div className="p-3.5 rounded-xl border border-border bg-card">
            <p className="text-[10px] font-mono text-muted-foreground">LAYER 3 & 4: ABSORPTION</p>
            <p className="text-base font-bold text-foreground mt-1">
              {isEscrow ? 'Escrow Review' : 'Journal Write-off'}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">
              {isEscrow ? 'Drafts Vendor Discrepancy Inquiry' : 'Auto-credited to Bank Fee Expense'}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
