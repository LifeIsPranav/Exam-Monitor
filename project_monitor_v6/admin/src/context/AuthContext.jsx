import { createContext, useContext, useState, useEffect } from 'react'
import { authAPI } from '../lib/api'
import { secureStorage, sanitizeInput } from '../lib/security'
import { getErrorMessage, isAccountLockedError, getRemainingAttempts } from '../utils/errorHandler'
import axios from 'axios'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    checkAuth()
  }, [])

  const checkAuth = async () => {
    const token = secureStorage.getItem('token')
    
    // Only verify if we have a token (cookie will be sent automatically if exists)
    if (!token) {
      setLoading(false)
      return
    }
    
    try {
      // Verify will check both cookie and Authorization header
      const response = await authAPI.verify()
      if (response.data.valid) {
        setUser(response.data.user)
      } else {
        // Clear any stored token if verification fails
        secureStorage.removeItem('token')
      }
    } catch (error) {
      // Clear any stored token on error
      secureStorage.removeItem('token')
    } finally {
      setLoading(false)
    }
  }

  const login = async (username, password) => {
    try {
      // Sanitize inputs
      const cleanUsername = sanitizeInput(username)
      const cleanPassword = password // Don't sanitize password as it might contain special chars
      
      const response = await authAPI.login(cleanUsername, cleanPassword)
      // Store token in secure storage
      if (response.data.token) {
        secureStorage.setItem('token', response.data.token)
      }
      setUser(response.data.user)
      return { success: true }
    } catch (error) {
      const errorData = {
        success: false,
        error: getErrorMessage(error, 'Login failed'),
        locked: isAccountLockedError(error),
        remainingAttempts: getRemainingAttempts(error)
      }
      return errorData
    }
  }

  const logout = async () => {
    try {
      // Call logout endpoint - this will clear the server-side cookie
      await axios.post('/api/auth/logout', {}, {
        withCredentials: true,
        headers: { 
          Authorization: `Bearer ${secureStorage.getItem('token')}` 
        }
      }).catch(err => {
        console.error('Logout request failed:', err)
      })
    } catch (error) {
      console.error('Logout error:', error)
    } finally {
      // Always clear local state regardless of server response
      secureStorage.removeItem('token')
      setUser(null)
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
