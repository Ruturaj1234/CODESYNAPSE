import React, { createContext, useContext, useEffect, useState } from 'react'
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithCustomToken,
  signOut,
  onAuthStateChanged,
  updateProfile as fbUpdateProfile,
} from 'firebase/auth'
import { auth } from '../services/firebase'
import { createUserProfile, getMyProfile, adminLogin as apiAdminLogin } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser)
      if (fbUser) {
        try {
          const p = await getMyProfile()
          setProfile(p)
        } catch {
          setProfile(null)
        }
      } else {
        setProfile(null)
      }
      setLoading(false)
    })
    return unsub
  }, [])

  // Regular student / instructor registration
  async function register(email, password, name, role = 'student') {
    const cred = await createUserWithEmailAndPassword(auth, email, password)
    await fbUpdateProfile(cred.user, { displayName: name })
    await createUserProfile(cred.user.uid, email, name, role)
    const p = await getMyProfile()
    setProfile(p)
    return cred.user
  }

  // Regular login
  async function login(email, password) {
    const cred = await signInWithEmailAndPassword(auth, email, password)
    const p = await getMyProfile()
    setProfile(p)
    return cred.user
  }

  // Admin login — backend validates creds, returns custom token
  async function adminLogin(email, password) {
    const data = await apiAdminLogin(email, password)
    // Exchange the custom token for a real session
    const cred = await signInWithCustomToken(auth, data.custom_token)
    const p = await getMyProfile()
    setProfile(p)
    return cred.user
  }

  async function logout() {
    await signOut(auth)
    setProfile(null)
  }

  async function refreshProfile() {
    if (auth.currentUser) {
      const p = await getMyProfile()
      setProfile(p)
    }
  }

  const role   = profile?.role   || 'student'
  const status = profile?.status || 'active'

  return (
    <AuthContext.Provider value={{
      user, profile, role, status, loading,
      register, login, adminLogin, logout, refreshProfile,
    }}>
      {!loading && children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
