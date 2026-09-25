import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { AuthUser } from '../../types'

interface AuthState {
  user: AuthUser | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
}

const TOKEN_KEY = 'synaptifi_auth_token'
const USER_KEY = 'synaptifi_user'

const getInitialToken = (): string | null => {
  if (typeof window !== 'undefined') {
    return localStorage.getItem(TOKEN_KEY) || localStorage.getItem('autocfo_auth_token')
  }
  return null
}

const getInitialUser = (): AuthUser | null => {
  if (typeof window !== 'undefined') {
    const raw = localStorage.getItem(USER_KEY) || localStorage.getItem('autocfo_user')
    if (raw) {
      try {
        return JSON.parse(raw) as AuthUser
      } catch {
        return null
      }
    }
  }
  return null
}

const initialToken = getInitialToken()
const initialUser = getInitialUser()

const initialState: AuthState = {
  user: initialUser,
  token: initialToken,
  isAuthenticated: !!initialToken && !!initialUser,
  isLoading: false,
}

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (
      state,
      action: PayloadAction<{ user: AuthUser; token: string }>
    ) => {
      state.user = action.payload.user
      state.token = action.payload.token
      state.isAuthenticated = true
      state.isLoading = false
      if (typeof window !== 'undefined') {
        localStorage.setItem(TOKEN_KEY, action.payload.token)
        localStorage.setItem(USER_KEY, JSON.stringify(action.payload.user))
      }
    },
    setUser: (state, action: PayloadAction<AuthUser | null>) => {
      state.user = action.payload
      state.isAuthenticated = !!state.token && !!action.payload
      if (typeof window !== 'undefined') {
        if (action.payload) {
          localStorage.setItem(USER_KEY, JSON.stringify(action.payload))
        } else {
          localStorage.removeItem(USER_KEY)
        }
      }
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload
    },
    logout: (state) => {
      state.user = null
      state.token = null
      state.isAuthenticated = false
      state.isLoading = false
      if (typeof window !== 'undefined') {
        localStorage.removeItem(TOKEN_KEY)
        localStorage.removeItem('autocfo_auth_token')
        localStorage.removeItem(USER_KEY)
        localStorage.removeItem('autocfo_user')
      }
    },
  },
})

export const { setCredentials, setUser, setLoading, logout } = authSlice.actions
export default authSlice.reducer
