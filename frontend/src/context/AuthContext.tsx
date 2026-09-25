import React, { createContext, useContext, useEffect, useState } from 'react'
import type { AuthResponse, AuthUser, LoginPayload, MemberLoginPayload, OAuthPayload, RegisterPayload } from '../types'
import {
  fetchCurrentUser,
  loginApi,
  memberLoginApi,
  oauthLoginApi,
  registerApi,
  setAuthTokenGetter,
} from '../services/api'
import { store } from '../store'
import {
  setCredentials as reduxSetCredentials,
  setUser as reduxSetUser,
  logout as reduxLogout,
} from '../store/slices/authSlice'

interface AuthContextType {
  user: AuthUser | null
  token: string | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (payload: LoginPayload) => Promise<void>
  memberLogin: (payload: MemberLoginPayload) => Promise<void>
  register: (payload: RegisterPayload) => Promise<void>
  oauthLogin: (payload: OAuthPayload) => Promise<void>
  demoLogin: () => Promise<void>
  logout: () => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

const TOKEN_KEY = 'synaptifi_auth_token'
const LEGACY_TOKEN_KEY = 'autocfo_auth_token'
const USER_KEY = 'synaptifi_user'
const LEGACY_USER_KEY = 'autocfo_user'

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search)
      const urlToken = urlParams.get('token')
      if (urlToken) {
        localStorage.setItem(TOKEN_KEY, urlToken)
        window.history.replaceState({}, document.title, window.location.pathname)
        return urlToken
      }
      return localStorage.getItem(TOKEN_KEY) || localStorage.getItem(LEGACY_TOKEN_KEY)
    }
    return null
  })

  const [user, setUser] = useState<AuthUser | null>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(USER_KEY) || localStorage.getItem(LEGACY_USER_KEY)
      if (stored) {
        try {
          return JSON.parse(stored) as AuthUser
        } catch {
          return null
        }
      }
    }
    return null
  })

  const [isLoading, setIsLoading] = useState<boolean>(true)

  // Configure global API token getter
  useEffect(() => {
    setAuthTokenGetter(() => token)
  }, [token])

  // Initial token validation & user profile fetch
  useEffect(() => {
    async function verifyExistingAuth() {
      let activeToken = token
      if (typeof window !== 'undefined') {
        const urlParams = new URLSearchParams(window.location.search)
        const urlToken = urlParams.get('token')
        if (urlToken) {
          activeToken = urlToken
          localStorage.setItem(TOKEN_KEY, urlToken)
          setToken(urlToken)
          window.history.replaceState({}, document.title, window.location.pathname)
        }
      }

      if (!activeToken) {
        activeToken = localStorage.getItem(TOKEN_KEY)
      }

      if (!activeToken) {
        setIsLoading(false)
        return
      }

      try {
        setAuthTokenGetter(() => activeToken)
        const profile = await fetchCurrentUser()
        setUser(profile)
        setToken(activeToken)
        localStorage.setItem(USER_KEY, JSON.stringify(profile))
        store.dispatch(reduxSetCredentials({ user: profile, token: activeToken }))
      } catch {
        // If stored token expired or invalid, reset
        localStorage.removeItem(TOKEN_KEY)
        localStorage.removeItem(USER_KEY)
        setToken(null)
        setUser(null)
        store.dispatch(reduxLogout())
      } finally {
        setIsLoading(false)
      }
    }

    verifyExistingAuth()
  }, [])

  const handleAuthSuccess = (res: AuthResponse) => {
    setToken(res.access_token)
    setUser(res.user)
    localStorage.setItem(TOKEN_KEY, res.access_token)
    localStorage.setItem(USER_KEY, JSON.stringify(res.user))
    store.dispatch(reduxSetCredentials({ user: res.user, token: res.access_token }))
  }

  const login = async (payload: LoginPayload) => {
    const res = await loginApi(payload)
    handleAuthSuccess(res)
  }

  const memberLogin = async (payload: MemberLoginPayload) => {
    const res = await memberLoginApi(payload)
    handleAuthSuccess(res)
  }

  const register = async (payload: RegisterPayload) => {
    const res = await registerApi(payload)
    handleAuthSuccess(res)
  }

  const oauthLogin = async (payload: OAuthPayload) => {
    const res = await oauthLoginApi(payload)
    handleAuthSuccess(res)
  }

  const demoLogin = async () => {
    // Quick CFO bypass login for seamless one-click testing
    const res = await oauthLoginApi({
      provider: 'google',
      email: 'cfo@synaptifi.com',
      full_name: 'Chief Financial Officer',
      country: 'United States',
      avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    })
    handleAuthSuccess(res)
  }

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(LEGACY_TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    localStorage.removeItem(LEGACY_USER_KEY)
    setToken(null)
    setUser(null)
    store.dispatch(reduxLogout())
  }

  const refreshUser = async () => {
    try {
      const profile = await fetchCurrentUser()
      setUser(profile)
      localStorage.setItem(USER_KEY, JSON.stringify(profile))
      store.dispatch(reduxSetUser(profile))
    } catch {
      logout()
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: !!token && !!user,
        login,
        memberLogin,
        register,
        oauthLogin,
        demoLogin,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
