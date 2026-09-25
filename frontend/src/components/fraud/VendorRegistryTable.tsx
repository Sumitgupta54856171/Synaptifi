import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { Vendor } from '../../types'

interface VendorRegistryTableProps {
  vendors: Vendor[]
  formatCurrency: (val: number) => string
}

export function VendorRegistryTable({ vendors, formatCurrency }: VendorRegistryTableProps) {
  return (
    <Card className="border border-border/70 shadow-sm overflow-hidden">
      <CardHeader className="bg-muted/30 border-b border-border/50 py-3.5 px-4">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-sm font-semibold">Trusted Vendor Verification Directory</CardTitle>
            <CardDescription className="text-xs">
              Ground-truth registry used by FastAPI backend to verify bank accounts, routing numbers, and official domains.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/40 border-b border-border/60 text-muted-foreground uppercase tracking-wider font-semibold">
              <tr>
                <th className="py-2.5 px-4">Vendor Name</th>
                <th className="py-2.5 px-4 hidden sm:table-cell">Official Domain</th>
                <th className="py-2.5 px-4 hidden md:table-cell">Verified Bank Account</th>
                <th className="py-2.5 px-4 hidden lg:table-cell">Routing / IFSC</th>
                <th className="py-2.5 px-4 hidden xl:table-cell">Tax ID (EIN/GST)</th>
                <th className="py-2.5 px-4 hidden xl:table-cell">Physical Address</th>
                <th className="py-2.5 px-4 text-right">6M Avg Ticket</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {vendors.map((v) => (
                <tr key={v.id} className="hover:bg-muted/20 transition-colors">
                  <td className="py-3 px-4 font-semibold text-foreground">
                    <div className="flex items-center gap-1.5">
                      <span>{v.name}</span>
                      {v.is_trusted && (
                        <Badge variant="outline" className="text-[10px] py-0 px-1 border-emerald-500/40 text-emerald-600 bg-emerald-50/50">
                          Verified
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-muted-foreground hidden sm:table-cell">{v.official_domain || '—'}</td>
                  <td className="py-3 px-4 font-mono font-medium text-foreground hidden md:table-cell">
                    {v.bank_account_number ? `****${v.bank_account_number.slice(-4)} (${v.bank_account_number})` : '—'}
                  </td>
                  <td className="py-3 px-4 font-mono text-muted-foreground hidden lg:table-cell">{v.bank_routing_number || '—'}</td>
                  <td className="py-3 px-4 font-mono text-muted-foreground hidden xl:table-cell">{v.tax_id || '—'}</td>
                  <td className="py-3 px-4 text-muted-foreground max-w-xs truncate hidden xl:table-cell">{v.physical_address || '—'}</td>
                  <td className="py-3 px-4 text-right font-medium text-foreground">{formatCurrency(v.historical_avg_amount)}</td>
                </tr>
              ))}
              {vendors.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-muted-foreground">
                    No registered vendors yet. Auto-seeding default enterprise vendors...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  )
}
