import { useState, useEffect } from 'react'
import Login from './components/Login'
import Player from './components/Player'

export default function App() {
  const [user, setUser] = useState<{ id: number; email: string } | null>(null)

  useEffect(() => {
    const stored = localStorage.getItem('ym_user')
    if (stored) setUser(JSON.parse(stored))
  }, [])

  const handleLogin = (userData: any, token: string) => {
    localStorage.setItem('ym_token', token)
    localStorage.setItem('ym_user', JSON.stringify(userData))
    setUser(userData)
  }

  const handleLogout = () => {
    localStorage.removeItem('ym_token')
    localStorage.removeItem('ym_user')
    setUser(null)
  }

  if (!user) return <Login onLogin={handleLogin} />
  return <Player user={user} onLogout={handleLogout} />
}
