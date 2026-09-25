import { useRef } from 'react'
import { UploadCloud, Loader2 } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

interface FraudUploadZoneProps {
  onFileUpload: (file: File) => void
  uploading: boolean
}

export function FraudUploadZone({ onFileUpload, uploading }: FraudUploadZoneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  return (
    <Card className="border-dashed border-2 border-border/90 hover:border-indigo-500/60 transition-all bg-card/60">
      <CardContent className="p-6">
        <div
          className="flex flex-col items-center justify-center text-center cursor-pointer py-4"
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            accept=".pdf,.png,.jpg,.jpeg,.csv"
            onChange={(e) => {
              if (e.target.files && e.target.files[0]) {
                onFileUpload(e.target.files[0])
              }
            }}
          />
          <div className="p-3 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 mb-3 shadow-inner">
            {uploading ? (
              <Loader2 className="h-7 w-7 animate-spin" />
            ) : (
              <UploadCloud className="h-7 w-7" />
            )}
          </div>
          <h3 className="text-base font-semibold text-foreground">
            {uploading ? 'Extracting & Running 4-Tier Fraud Checks...' : 'Drop Invoice Document or CSV for Fraud Audit'}
          </h3>
          <p className="text-xs text-muted-foreground max-w-md mt-1">
            Supports PDF, PNG, JPG, or CSV batches up to 15MB. Qwen Vision extracts bank details, sender email, Tax ID, and addresses automatically.
          </p>
          <div className="flex items-center gap-2 mt-3">
            <Badge variant="outline" className="text-[10px] uppercase font-mono">PDF</Badge>
            <Badge variant="outline" className="text-[10px] uppercase font-mono">CSV</Badge>
            <Badge variant="outline" className="text-[10px] uppercase font-mono">PNG / JPG</Badge>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
