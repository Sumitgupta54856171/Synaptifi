import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'SynaptiFi | Autonomous Finance Operations (SynaptiFi CFO)',
  description:
    'SynaptiFi Finance: High-performance autonomous finance operations and 3D financial OS. Multi-split reconciliation, neural invoice OCR, 48-hour automated escalation loops, and zero data leakage multi-tenant security.',
  keywords: [
    'SynaptiFi',
    'SynaptiFi Finance',
    'SynaptiFi CFO',
    'Autonomous Finance Operations',
    'AI Financial Reconciliation',
    'Autonomous CFO',
    '3D Financial OS',
    'Bank Ledger Reconciliation',
    'Multi-Tenant Accounting',
  ],
  authors: [{ name: 'SynaptiFi Technologies' }],
  icons: {
    icon: '/favicon.ico',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body className="min-h-screen bg-white text-slate-900 antialiased selection:bg-indigo-600 selection:text-white">
        {children}
      </body>
    </html>
  )
}
