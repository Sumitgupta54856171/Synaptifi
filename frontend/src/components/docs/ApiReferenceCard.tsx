import { useState } from 'react'
import { Terminal, Copy, Check } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'

export function ApiReferenceCard() {
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null)

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text)
    setCopiedCodeId(id)
    toast.success('Snippet copied to clipboard')
    setTimeout(() => setCopiedCodeId(null), 2000)
  }

  return (
    <Card className="border-border shadow-xs">
      <CardHeader className="p-5 sm:p-6 border-b">
        <CardTitle className="text-base font-bold flex items-center gap-2">
          <Terminal className="h-4 w-4 text-indigo-600" />
          <span>REST API Code Reference</span>
        </CardTitle>
        <CardDescription className="text-xs mt-1">
          Programmatic endpoints for executing autonomous runs and auditing reconciliations.
        </CardDescription>
      </CardHeader>

      <CardContent className="p-5 sm:p-6 space-y-4">
        <div className="rounded-xl border border-border bg-slate-950 text-slate-100 p-4 font-mono text-xs space-y-2">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-emerald-500/20 text-emerald-400 border-emerald-500/40 text-[10px]">
                POST
              </Badge>
              <span className="text-slate-300">/api/reconcile/run</span>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                copyToClipboard(
                  `curl -X POST http://localhost:8000/api/reconcile/run \\\n  -H "Authorization: Bearer <YOUR_TOKEN>" \\\n  -H "Content-Type: application/json" \\\n  -d '{"allowed_bank_fee_percentage": 5.0, "max_allowed_bank_fee": 100.0}'`,
                  'api_run'
                )
              }
              className="h-7 text-xs text-slate-400 hover:text-white"
            >
              {copiedCodeId === 'api_run' ? <Check className="h-3.5 w-3.5 text-emerald-400 mr-1" /> : <Copy className="h-3.5 w-3.5 mr-1" />}
              <span>{copiedCodeId === 'api_run' ? 'Copied' : 'Copy'}</span>
            </Button>
          </div>
          <pre className="text-slate-300 overflow-x-auto">
{`curl -X POST http://localhost:8000/api/reconcile/run \\
  -H "Authorization: Bearer <YOUR_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "max_iterations": 15,
    "allowed_bank_fee_percentage": 5.0,
    "max_allowed_bank_fee": 100.0,
    "special_instructions": "Allow standard payment processor fees up to $50"
  }'`}
          </pre>
        </div>

        <div className="rounded-xl border border-border bg-slate-950 text-slate-100 p-4 font-mono text-xs space-y-2">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="bg-blue-500/20 text-blue-400 border-blue-500/40 text-[10px]">
                GET
              </Badge>
              <span className="text-slate-300">/api/reconciliation/audit</span>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                copyToClipboard(
                  `curl -X GET http://localhost:8000/api/reconciliation/audit \\\n  -H "Authorization: Bearer <YOUR_TOKEN>"`,
                  'api_audit'
                )
              }
              className="h-7 text-xs text-slate-400 hover:text-white"
            >
              {copiedCodeId === 'api_audit' ? <Check className="h-3.5 w-3.5 text-emerald-400 mr-1" /> : <Copy className="h-3.5 w-3.5 mr-1" />}
              <span>{copiedCodeId === 'api_audit' ? 'Copied' : 'Copy'}</span>
            </Button>
          </div>
          <pre className="text-slate-300 overflow-x-auto">
{`curl -X GET http://localhost:8000/api/reconciliation/audit \\
  -H "Authorization: Bearer <YOUR_TOKEN>"`}
          </pre>
        </div>
      </CardContent>
    </Card>
  )
}
