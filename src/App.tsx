import { useState, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import LoginPage from './LoginPage'
import Dashboard from './Dashboard'
import { checkAuth } from './api'

type AuthState = 'checking' | 'authenticated' | 'unauthenticated'

export default function App() {
  const [authState, setAuthState] = useState<AuthState>('checking')

  useEffect(() => {
    checkAuth().then(ok => {
      setAuthState(ok ? 'authenticated' : 'unauthenticated')
    })
  }, [])

  if (authState === 'checking') {
    return (
      <div style={splashStyle}>
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
          style={spinnerWrapStyle}
        >
          <div style={spinnerStyle} />
        </motion.div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    )
  }

  return (
    <AnimatePresence mode="wait">
      {authState === 'unauthenticated' ? (
        <motion.div key="login" style={{ height: '100%' }}>
          <LoginPage onLogin={() => setAuthState('authenticated')} />
        </motion.div>
      ) : (
        <motion.div
          key="dashboard"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          style={{ minHeight: '100%' }}
        >
          <Dashboard />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

const splashStyle: React.CSSProperties = {
  minHeight: '100vh',
  background: '#0a0a0f',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
}

const spinnerWrapStyle: React.CSSProperties = {
  width: '48px',
  height: '48px',
  borderRadius: '50%',
  background: 'linear-gradient(135deg, rgba(108,99,255,0.2), rgba(167,139,250,0.1))',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
}

const spinnerStyle: React.CSSProperties = {
  width: '28px',
  height: '28px',
  border: '2px solid rgba(108,99,255,0.2)',
  borderTopColor: '#6c63ff',
  borderRadius: '50%',
  animation: 'spin 0.8s linear infinite',
}
