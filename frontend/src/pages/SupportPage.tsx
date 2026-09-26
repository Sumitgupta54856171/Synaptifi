import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import type { SupportTicketItem, SupportChatResponse } from '../types'
import {
  useSupportTicketsQuery,
  useCreateSupportTicketMutation,
  useSendSupportChatMutation,
} from '../hooks/useSupport'
import {
  cleanSupportText,
  SupportHeaderBanner,
  SupportNavTabs,
  SupportChatTab,
  SubmitTicketTab,
  TicketTrackerTab,
  type ChatMessage,
} from '../components/support'

export function SupportPage() {
  const [activeTab, setActiveTab] = useState<'chat' | 'ticket' | 'history'>('chat')

  // Ensure window always starts at the top on mount
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [])

  // Chat State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      sender: 'agent',
      text: "Hello! I am your dedicated SynaptiFi AI Support Specialist.\n\nI can help you with questions regarding the SynaptiFi platform, our 5-layer fee reconciliation engine, duplicate review, bank ledgers, and subscription billing.\n\nPlease note: I am strictly guardrailed to answer queries solely within the SynaptiFi application domain.",
      inScope: true,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      suggestedFollowups: [
        'How does the 5-layer fee protocol work?',
        'What is the difference between Starter and Pro?',
        'When will my support ticket be answered?',
        'What is the capital of France? (Test Scope Rejection)',
      ],
    },
  ])
  const [chatInput, setChatInput] = useState('')

  // Ticket Form State
  const [subject, setSubject] = useState('')
  const [category, setCategory] = useState('reconciliation')
  const [priority, setPriority] = useState<'high' | 'medium' | 'critical' | 'low'>('medium')
  const [message, setMessage] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [lastSubmittedTicket, setLastSubmittedTicket] = useState<SupportTicketItem | null>(null)

  // React Query hooks
  const { data: ticketsData, isLoading: ticketsLoading, refetch: refetchTickets } = useSupportTicketsQuery()
  const createTicketMutation = useCreateSupportTicketMutation()
  const sendChatMutation = useSendSupportChatMutation()

  // Handle Chat Submission
  const handleSendChat = async (queryText?: string) => {
    const textToSend = (queryText || chatInput).trim()
    if (!textToSend || sendChatMutation.isPending) return

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    }

    setChatMessages((prev) => [...prev, userMsg])
    if (!queryText) setChatInput('')

    try {
      const res: SupportChatResponse = await sendChatMutation.mutateAsync(textToSend)
      const agentMsg: ChatMessage = {
        id: `agent-${Date.now()}`,
        sender: 'agent',
        text: cleanSupportText(res.answer),
        inScope: res.in_scope,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        suggestedFollowups: res.suggested_followups,
        referenceDocs: res.reference_docs,
      }
      setChatMessages((prev) => [...prev, agentMsg])
    } catch (err: unknown) {
      const errText = err instanceof Error ? err.message : 'Error processing request'
      const errorMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        sender: 'agent',
        text: `Sorry, an error occurred while connecting to the support specialist: ${errText}`,
        inScope: false,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }
      setChatMessages((prev) => [...prev, errorMsg])
    }
  }

  // Handle Ticket Submission
  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!subject.trim()) {
      toast.error('Missing Subject', { description: 'Please provide a brief subject for your ticket.' })
      return
    }
    if (!message.trim() || message.trim().length < 10) {
      toast.error('Incomplete Description', { description: 'Please describe your inquiry in at least 10 characters.' })
      return
    }

    try {
      const formData = new FormData()
      formData.append('subject', subject.trim())
      formData.append('category', category)
      formData.append('priority', priority)
      formData.append('message', message.trim())
      if (selectedFile) {
        formData.append('file', selectedFile)
      }

      const created = await createTicketMutation.mutateAsync(formData)
      setLastSubmittedTicket(created)

      // Reset form
      setSubject('')
      setMessage('')
      setSelectedFile(null)
    } catch {
      // Mutation onError handles error toast
    }
  }

  return (
    <div className="workspace-page support-page space-y-6 max-w-6xl mx-auto pb-12">
      <SupportHeaderBanner />

      <SupportNavTabs
        activeTab={activeTab}
        onTabChange={setActiveTab}
        totalTicketsCount={ticketsData?.total_count}
      />

      {activeTab === 'chat' && (
        <SupportChatTab
          chatMessages={chatMessages}
          chatInput={chatInput}
          onChatInputChange={setChatInput}
          onSendChat={handleSendChat}
          chatLoading={sendChatMutation.isPending}
          onSwitchToTicket={() => setActiveTab('ticket')}
        />
      )}

      {activeTab === 'ticket' && (
        <SubmitTicketTab
          subject={subject}
          onSubjectChange={setSubject}
          category={category}
          onCategoryChange={setCategory}
          priority={priority}
          onPriorityChange={setPriority}
          message={message}
          onMessageChange={setMessage}
          selectedFile={selectedFile}
          onFileSelect={setSelectedFile}
          onSubmitTicket={handleSubmitTicket}
          submittingTicket={createTicketMutation.isPending}
          lastSubmittedTicket={lastSubmittedTicket}
          onSwitchToHistory={() => setActiveTab('history')}
        />
      )}

      {activeTab === 'history' && (
        <TicketTrackerTab
          ticketsData={ticketsData}
          ticketsLoading={ticketsLoading}
          onRefresh={() => refetchTickets()}
          onSwitchToTicket={() => setActiveTab('ticket')}
        />
      )}
    </div>
  )
}
export default SupportPage
