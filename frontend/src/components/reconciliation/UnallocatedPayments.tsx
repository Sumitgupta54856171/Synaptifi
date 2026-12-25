import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Wallet } from 'lucide-react'
import { fetchUnallocated } from '@/services/api'
import { useAppSelector } from '@/store/hooks'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'

export function UnallocatedPayments() {
  const [offset, setOffset] = useState(0)
  const company = useAppSelector(s => s.company.activeCompany?.id)
  const user = useAppSelector(s => s.auth.user?.id)
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['reconciliation', 'unallocated', user, company, offset],
    queryFn: () => fetchUnallocated(offset),
  })
  return (
    <Card className="gap-3 px-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Wallet className="size-5 text-indigo-600" /> Unallocated payments
          {data && <span className="rounded-full bg-muted px-2 text-xs">{data.total}</span>}
        </h2>
        <Button variant="outline" size="sm" onClick={() => refetch()}>Refresh</Button>
      </div>
      <p className="text-xs text-muted-foreground">These receipts remain available for future reconciliation.</p>
      {isLoading && <p role="status">Loading payments…</p>}
      {isError && <p role="alert">Couldn’t load payments. Try refreshing.</p>}
      {data && !data.items.length && <p>{offset ? 'No more receipts on this page.' : 'No unallocated payments.'}</p>}
      {data?.items.map(item => (
        <div key={item.id} className="flex items-center justify-between gap-4 border-t pt-3">
          <div className="min-w-0 break-words">
            <div className="text-xs text-muted-foreground">{item.transaction_date} · {item.reference_id || '#' + item.id}</div>
            {item.description}
          </div>
          <strong className="tabular-nums">{item.received_amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' })}</strong>
        </div>
      ))}
      {data && (offset > 0 || data.total > 20) && (
        <div className="flex justify-between">
          <Button disabled={!offset} variant="outline" onClick={() => setOffset(offset - 20)}>Previous</Button>
          <Button disabled={offset + 20 >= data.total} variant="outline" onClick={() => setOffset(offset + 20)}>Next</Button>
        </div>
      )}
    </Card>
  )
}
