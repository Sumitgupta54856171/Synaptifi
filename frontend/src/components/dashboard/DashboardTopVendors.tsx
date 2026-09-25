import React from 'react'
import { Link } from 'react-router-dom'
import { Building2 } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'

interface VendorVolumeItem {
  name: string
  fullName: string
  amount: number
  count: number
}

interface DashboardTopVendorsProps {
  topVendorsData: VendorVolumeItem[]
}

export const DashboardTopVendors: React.FC<DashboardTopVendorsProps> = ({
  topVendorsData,
}) => {
  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(val)

  return (
    <Card className="shadow-xs border-border/80 bg-card text-card-foreground">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            <Building2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Top Vendor Exposure
          </CardTitle>
          <Link to="/invoices" className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
            View All
          </Link>
        </div>
        <CardDescription className="text-xs">
          Largest vendor accounts by total invoiced volume
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-1">
        <div className="space-y-3">
          {topVendorsData.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-8">No vendor invoices available</p>
          ) : (
            topVendorsData.map((v) => {
              const maxAmount = topVendorsData[0]?.amount || 1
              const pct = Math.min(100, Math.round((v.amount / maxAmount) * 100))
              return (
                <div key={v.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground truncate max-w-[160px]">{v.fullName}</span>
                    <span className="font-mono text-muted-foreground">{formatCurrency(v.amount)}</span>
                  </div>
                  <div className="h-2 w-full bg-muted rounded-full overflow-hidden flex">
                    <div
                      className="h-full bg-indigo-600 rounded-full transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })
          )}
        </div>
      </CardContent>
    </Card>
  )
}
