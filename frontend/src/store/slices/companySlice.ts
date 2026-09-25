import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { Company } from '../../types'

interface CompanyState {
  activeCompany: Company | null
  companies: Company[]
  maxCompanies: number
  loading: boolean
}

const getStoredActiveCompanyId = (): string | null => {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('synaptifi_active_company_id')
  }
  return null
}

const initialState: CompanyState = {
  activeCompany: null,
  companies: [],
  maxCompanies: 10,
  loading: false,
}

export const companySlice = createSlice({
  name: 'company',
  initialState,
  reducers: {
    setActiveCompany: (state, action: PayloadAction<Company | null>) => {
      state.activeCompany = action.payload
      if (typeof window !== 'undefined' && action.payload) {
        localStorage.setItem('synaptifi_active_company_id', String(action.payload.id))
      }
    },
    setCompanies: (
      state,
      action: PayloadAction<{ items: Company[]; maxCompanies?: number }>
    ) => {
      state.companies = action.payload.items
      if (action.payload.maxCompanies !== undefined) {
        state.maxCompanies = action.payload.maxCompanies
      }
      const storedId = getStoredActiveCompanyId()
      let matched = action.payload.items.find((c) => String(c.id) === storedId)
      if (!matched && action.payload.items.length > 0) {
        matched = action.payload.items.find((c) => c.is_default) || action.payload.items[0]
      }
      if (matched) {
        state.activeCompany = matched
        if (typeof window !== 'undefined') {
          localStorage.setItem('synaptifi_active_company_id', String(matched.id))
        }
      }
    },
    setCompanyLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload
    },
  },
})

export const { setActiveCompany, setCompanies, setCompanyLoading } = companySlice.actions
export default companySlice.reducer
