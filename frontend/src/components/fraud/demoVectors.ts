export const DEMO_TEST_SCENARIOS = [
  {
    vendor_name: 'Cloudflare, Inc.',
    amount: 3200.0,
    invoice_number: 'INV-CF-SCAM-01',
    due_date: '2026-10-15',
    invoice_date: '2026-09-24',
    sender_email: 'billing@cloudflare.com',
    bank_name: 'Wells Fargo Bank (Attacker Account)',
    bank_account_number: '9998887776', // Mismatch vs registered 1234567890
    bank_routing_number: '121000358',
    tax_id: '27-0402128',
    physical_address: '101 Townsend St, San Francisco, CA 94107',
    description: 'Attack Vector 1: Vendor Impersonation (Bank Account Hijack)',
  },
  {
    vendor_name: 'Cloudflare, Inc.',
    amount: 2850.0,
    invoice_number: 'INV-CF-SPOOF-02',
    due_date: '2026-10-18',
    invoice_date: '2026-09-24',
    sender_email: 'billing@cloudfIare-support.com', // Typosquatting homoglyph 'I' + '-support'
    bank_name: 'Silicon Valley Bank / First Citizens',
    bank_account_number: '1234567890',
    bank_routing_number: '121000358',
    tax_id: '27-0402128',
    physical_address: '101 Townsend St, San Francisco, CA 94107',
    description: 'Attack Vector 2: Domain & Email Spoofing (Lookalike Domain)',
  },
  {
    vendor_name: 'Apex Shell Logistics LLC',
    amount: 495.0, // Sub-$500 auto-approval circumvention
    invoice_number: 'INV-SHELL-495',
    due_date: '2026-09-30',
    invoice_date: '2026-09-24',
    sender_email: 'invoicing@apex-supplies-pmb.com',
    bank_name: 'Metropolitan Commercial Bank',
    bank_account_number: '4488220011',
    bank_routing_number: '026009593',
    tax_id: 'PENDING', // Missing/invalid Tax ID
    physical_address: 'P.O. Box 884 Suite PMB, Dover, DE 19901', // PO Box
    description: 'Attack Vector 3: Ghost Vendor (Fake Shell Company)',
  },
  {
    vendor_name: 'Amazon Web Services, Inc.',
    amount: 38500.0, // Historical average is $4,850 (+690% spike)
    invoice_number: 'INV-AWS-SPIKE-04',
    due_date: '2026-10-05',
    invoice_date: '2026-09-24',
    sender_email: 'no-reply-aws@amazon.com',
    bank_name: 'JPMorgan Chase Bank, N.A.',
    bank_account_number: '4490182736',
    bank_routing_number: '021000021',
    tax_id: '47-0849298',
    physical_address: '410 Terry Avenue North, Seattle, WA 98109',
    description: 'Attack Vector 4: Historical Spike & Velocity Anomaly',
  },
  {
    vendor_name: 'Cloudflare, Inc.',
    amount: 3200.0,
    invoice_number: 'INV-CF-CLEAN-05',
    due_date: '2026-10-15',
    invoice_date: '2026-09-24',
    sender_email: 'billing@cloudflare.com',
    bank_name: 'Silicon Valley Bank / First Citizens',
    bank_account_number: '1234567890', // Exact match
    bank_routing_number: '121000358',
    tax_id: '27-0402128', // Valid EIN
    physical_address: '101 Townsend St, San Francisco, CA 94107',
    description: 'Legitimate Correct Invoice: Verified Clean & Safe',
  },
]
