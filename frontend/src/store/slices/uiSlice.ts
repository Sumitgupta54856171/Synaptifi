import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

interface UIState {
  sidebarCollapsed: boolean
  activeModal: string | null
}

const getInitialSidebarState = (): boolean => {
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem('synaptifi_sidebar_collapsed') ?? localStorage.getItem('autocfo_sidebar_collapsed')
      return stored === 'true'
    } catch {
      return false
    }
  }
  return false
}

const initialState: UIState = {
  sidebarCollapsed: getInitialSidebarState(),
  activeModal: null,
}

export const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleSidebar: (state) => {
      state.sidebarCollapsed = !state.sidebarCollapsed
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('synaptifi_sidebar_collapsed', String(state.sidebarCollapsed))
        } catch {}
      }
    },
    setSidebarCollapsed: (state, action: PayloadAction<boolean>) => {
      state.sidebarCollapsed = action.payload
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('synaptifi_sidebar_collapsed', String(action.payload))
        } catch {}
      }
    },
    openModal: (state, action: PayloadAction<string>) => {
      state.activeModal = action.payload
    },
    closeModal: (state) => {
      state.activeModal = null
    },
  },
})

export const { toggleSidebar, setSidebarCollapsed, openModal, closeModal } = uiSlice.actions
export default uiSlice.reducer
