export const COUNTRY_OPTIONS = [
  { code: 'US', name: 'United States', flag: '🇺🇸' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪' },
  { code: 'IN', name: 'India', flag: '🇮🇳' },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺' },
  { code: 'FR', name: 'France', flag: '🇫🇷' },
  { code: 'JP', name: 'Japan', flag: '🇯🇵' },
  { code: 'CH', name: 'Switzerland', flag: '🇨🇭' },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱' },
  { code: 'AE', name: 'United Arab Emirates', flag: '🇦🇪' },
  { code: 'BR', name: 'Brazil', flag: '🇧🇷' },
  { code: 'IT', name: 'Italy', flag: '🇮🇹' },
  { code: 'ES', name: 'Spain', flag: '🇪🇸' },
  { code: 'MX', name: 'Mexico', flag: '🇲🇽' },
  { code: 'SE', name: 'Sweden', flag: '🇸🇪' },
  { code: 'ZA', name: 'South Africa', flag: '🇿🇦' },
  { code: 'KR', name: 'South Korea', flag: '🇰🇷' },
  { code: 'IE', name: 'Ireland', flag: '🇮🇪' },
  { code: 'NZ', name: 'New Zealand', flag: '🇳🇿' },
  { code: 'SA', name: 'Saudi Arabia', flag: '🇸🇦' },
]

export interface PlanOption {
  id: 'starter' | 'pro' | 'enterprise' | 'business'
  price: string
  period: string
  name: string
  role: 'Individual' | 'Admin' | 'Owner'
  roleBadge: string
  description: string
  seats: string
  badge?: string
}

export const REGISTRATION_PLANS: PlanOption[] = [
  {
    id: 'starter',
    price: '$15',
    period: '/mo',
    name: 'Starter',
    role: 'Individual',
    roleBadge: 'Role: Individual',
    description: 'Essential autonomous reconciliation for individuals and sole operators.',
    seats: '1 Seat • Default "Organization"',
  },
  {
    id: 'pro',
    price: '$49',
    period: '/mo',
    name: 'Pro',
    role: 'Individual',
    roleBadge: 'Role: Individual',
    description: 'Advanced AI split matching, 5-layer shortfall protocol, and duplicate review.',
    seats: '1 Seat • Default "Organization"',
    badge: 'Popular',
  },
  {
    id: 'enterprise',
    price: '$199',
    period: '/mo',
    name: 'Enterprise',
    role: 'Admin',
    roleBadge: 'Role: Admin',
    description: 'Single dedicated organization with up to 10 member seats and full RBAC controls.',
    seats: 'Single Org • Up to 10 Members',
    badge: 'Team RBAC',
  },
  {
    id: 'business',
    price: '$300',
    period: '/mo',
    name: 'Business',
    role: 'Owner',
    roleBadge: 'Role: Owner',
    description: 'Multi-entity corporate treasury: up to 10 legal entities and 10 members per company.',
    seats: '10 Companies • 10 Seats/Co',
    badge: 'Multi-Entity',
  },
]
