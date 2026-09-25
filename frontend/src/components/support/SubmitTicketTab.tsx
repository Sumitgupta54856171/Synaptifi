import React, { useRef } from 'react'
import {
  FileText,
  UploadCloud,
  X,
  Clock,
  RefreshCw,
  Send,
  CheckCircle2,
  Bot,
  ShieldCheck,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { CleanTextDisplay } from './cleanSupportText'
import type { SupportTicketItem } from '../../types'

interface SubmitTicketTabProps {
  subject: string
  onSubjectChange: (val: string) => void
  category: string
  onCategoryChange: (val: string) => void
  priority: 'high' | 'medium' | 'critical' | 'low'
  onPriorityChange: (val: 'high' | 'medium' | 'critical' | 'low') => void
  message: string
  onMessageChange: (val: string) => void
  selectedFile: File | null
  onFileSelect: (file: File | null) => void
  onSubmitTicket: (e: React.FormEvent) => Promise<void>
  submittingTicket: boolean
  lastSubmittedTicket: SupportTicketItem | null
  onSwitchToHistory: () => void
}

export const SubmitTicketTab: React.FC<SubmitTicketTabProps> = ({
  subject,
  onSubjectChange,
  category,
  onCategoryChange,
  priority,
  onPriorityChange,
  message,
  onMessageChange,
  selectedFile,
  onFileSelect,
  onSubmitTicket,
  submittingTicket,
  lastSubmittedTicket,
  onSwitchToHistory,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0]
      onFileSelect(file)
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Form */}
      <div className="lg:col-span-2">
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-indigo-600" />
                  Create Support Ticket
                </CardTitle>
                <CardDescription className="text-xs">
                  Attach documents (PDF, CSV, screenshots) and receive a guaranteed answer within 24 to 48 hours.
                </CardDescription>
              </div>
              <Badge className="bg-indigo-100 text-indigo-800 border-indigo-200 font-mono text-xs">
                SLA: 24h - 48h
              </Badge>
            </div>
          </CardHeader>

          <CardContent>
            <form onSubmit={onSubmitTicket} className="space-y-4">
              {/* Subject */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Subject / Summary <span className="text-rose-500">*</span>
                </label>
                <Input
                  value={subject}
                  onChange={(e) => onSubjectChange(e.target.value)}
                  placeholder="e.g. Bank credit of $4,850 not auto-matching invoice #INV-8912"
                  required
                  className="text-xs sm:text-sm bg-slate-50 focus:bg-white"
                />
              </div>

              {/* Category & Priority Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => onCategoryChange(e.target.value)}
                    className="w-full text-xs rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="reconciliation">AI Reconciliation & 5-Layer Fee</option>
                    <option value="ocr_extraction">Invoice OCR Extraction / PDF Parsing</option>
                    <option value="ledger_matching">Bank Ledger & CSV Statements</option>
                    <option value="duplicate_review">Duplicate Invoice Review</option>
                    <option value="billing_subscription">Billing, Razorpay & Plan Limits</option>
                    <option value="general">General Support / Account</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center justify-between">
                    <span>Priority (Determines SLA)</span>
                    <span className="text-indigo-600 font-mono text-[11px]">
                      {priority === 'critical' || priority === 'high' ? '24 Hours SLA' : '48 Hours SLA'}
                    </span>
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => onPriorityChange(e.target.value as any)}
                    className="w-full text-xs rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="medium">Medium Priority (Expected resolution: 48 Hours)</option>
                    <option value="high">High Priority (Expected resolution: 24 Hours)</option>
                    <option value="critical">Critical / Blocking (Expected resolution: 24 Hours)</option>
                    <option value="low">Low Priority (Expected resolution: 48 Hours)</option>
                  </select>
                </div>
              </div>

              {/* Message */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Detailed Message <span className="text-rose-500">*</span>
                </label>
                <Textarea
                  value={message}
                  onChange={(e) => onMessageChange(e.target.value)}
                  placeholder="Please include relevant invoice IDs, transaction reference numbers, amounts, dates, or error messages..."
                  rows={5}
                  required
                  className="text-xs sm:text-sm bg-slate-50 focus:bg-white"
                />
              </div>

              {/* File Attachment Drag & Drop */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  File Attachment (Optional)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFileChange}
                  accept=".pdf,.csv,.tsv,.txt,.png,.jpg,.jpeg,.xlsx,.docx,.zip,.log"
                  className="hidden"
                />

                {!selectedFile ? (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-slate-200 hover:border-indigo-400 bg-slate-50/50 hover:bg-indigo-50/20 rounded-xl p-6 text-center cursor-pointer transition-colors"
                  >
                    <UploadCloud className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                    <div className="text-xs font-semibold text-slate-700">
                      Click or drag and drop to attach file
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Invoice PDF, Bank Statement CSV, error screenshot, or logs (Max 10 MB)
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center justify-between p-3 bg-indigo-50/60 border border-indigo-200 rounded-xl">
                    <div className="flex items-center gap-2.5 overflow-hidden">
                      <FileText className="w-5 h-5 text-indigo-600 shrink-0" />
                      <div className="truncate">
                        <div className="text-xs font-medium text-slate-800 truncate">
                          {selectedFile.name}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {(selectedFile.size / 1024).toFixed(1)} KB
                        </div>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        onFileSelect(null)
                        if (fileInputRef.current) fileInputRef.current.value = ''
                      }}
                      className="text-slate-400 hover:text-rose-600 h-8 w-8 p-0 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </div>

              {/* Guaranteed SLA Callout */}
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3">
                <Clock className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-950 space-y-1">
                  <div className="font-semibold flex items-center gap-1.5">
                    Guaranteed Answer in {priority === 'critical' || priority === 'high' ? '24' : '48'} Hours
                    <span className="text-[10px] bg-emerald-200 text-emerald-800 px-1.5 py-0.2 rounded font-mono">
                      SLA Bound
                    </span>
                  </div>
                  <p className="text-emerald-800/90 leading-relaxed text-[11px]">
                    Your ticket will be assigned directly to our finance engineering team. An automated preliminary AI assessment is also generated immediately upon submission.
                  </p>
                </div>
              </div>

              {/* Submit Button */}
              <Button
                type="submit"
                disabled={submittingTicket}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 text-xs sm:text-sm cursor-pointer"
              >
                {submittingTicket ? (
                  <span className="flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Logging Ticket & Computing SLA Deadline...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Send className="w-4 h-4" />
                    Submit Support Ticket (Guaranteed {priority === 'critical' || priority === 'high' ? '24h' : '48h'} SLA)
                  </span>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* SLA Policies & Confirmation Card */}
      <div className="space-y-4">
        {lastSubmittedTicket && (
          <Card className="border-emerald-200 bg-emerald-50/50 shadow-xs">
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                Ticket Successfully Created
              </div>
              <CardDescription className="text-xs text-emerald-700">
                Your SLA deadline is actively running.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              <div className="p-2.5 bg-white rounded-lg border border-emerald-200 space-y-1">
                <div className="text-[11px] text-slate-500">Ticket Number</div>
                <div className="font-mono font-bold text-slate-900 text-sm">
                  {lastSubmittedTicket.ticket_number}
                </div>
              </div>

              <div className="p-2.5 bg-white rounded-lg border border-emerald-200 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-slate-500">Expected SLA</div>
                  <div className="font-bold text-slate-900">
                    Within {lastSubmittedTicket.expected_sla_hours} Hours
                  </div>
                </div>
                <Badge className="bg-emerald-100 text-emerald-800 font-mono">
                  ~{lastSubmittedTicket.time_remaining_hours}h left
                </Badge>
              </div>

              {lastSubmittedTicket.ai_response && (
                <div className="p-3 bg-white rounded-lg border border-emerald-200 space-y-1.5">
                  <div className="font-semibold text-slate-800 flex items-center gap-1.5 text-[11px]">
                    <Bot className="w-3.5 h-3.5 text-indigo-600" />
                    Preliminary AI Assessment:
                  </div>
                  <div className="text-slate-600 text-[11px] leading-relaxed">
                    <CleanTextDisplay text={lastSubmittedTicket.ai_response} />
                  </div>
                </div>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={onSwitchToHistory}
                className="w-full border-emerald-300 text-emerald-800 hover:bg-emerald-100/60 text-xs font-semibold cursor-pointer"
              >
                View in Ticket Tracker
              </Button>
            </CardContent>
          </Card>
        )}

        <Card className="border-slate-200 shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold flex items-center gap-2 text-slate-900">
              <Clock className="w-4 h-4 text-indigo-600" />
              SLA Response Commitment
            </CardTitle>
            <CardDescription className="text-xs">
              How our engineering response SLA works:
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-slate-600">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
              <div className="font-semibold text-slate-900 flex items-center justify-between">
                <span>Critical & High Priority</span>
                <Badge variant="outline" className="text-rose-700 border-rose-200 bg-rose-50 font-mono">
                  &lt; 24 Hours
                </Badge>
              </div>
              <p className="text-[11px] text-slate-500">
                Payment reconciliation failures, ingestion blockage, or audit discrepancies.
              </p>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
              <div className="font-semibold text-slate-900 flex items-center justify-between">
                <span>Medium & Low Priority</span>
                <Badge variant="outline" className="text-amber-700 border-amber-200 bg-amber-50 font-mono">
                  &lt; 48 Hours
                </Badge>
              </div>
              <p className="text-[11px] text-slate-500">
                General questions, custom fee protocol adjustments, or feature inquiries.
              </p>
            </div>

            <div className="p-3 rounded-lg bg-indigo-50/50 border border-indigo-100 space-y-1">
              <div className="font-semibold text-indigo-950 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                Audit Trail Guarantee
              </div>
              <p className="text-[11px] text-indigo-900/80">
                Every ticket is cryptographically stamped with its submission timestamp and SLA deadline.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
