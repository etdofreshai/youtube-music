import { useState } from 'react'
import { api } from '../api'

export default function Login({ onLogin }: { onLogin: (user: any, token: string) => void }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const requestToken = async () => {
    setLoading(true); setError('')
    try {
      const res = await api.requestToken(email)
      if (res.success) setStep('code')
      else setError(res.error || 'Failed to send token')
    } catch { setError('Network error') }
    setLoading(false)
  }

  const verifyToken = async () => {
    setLoading(true); setError('')
    try {
      const res = await api.verifyToken(email, code)
      if (res.success) onLogin(res.user, res.token)
      else setError(res.error || 'Invalid code')
    } catch { setError('Network error') }
    setLoading(false)
  }

  const resend = async () => {
    setError('')
    await api.resendToken(email)
    setError('Code re-sent!')
  }

  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      minHeight: '100vh', background: 'var(--bg-primary)',
    }}>
      <div style={{
        background: 'var(--bg-secondary)', padding: 48, borderRadius: 12,
        width: 400, maxWidth: '90vw',
      }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{ fontSize: 40, marginBottom: 8 }}>🎵</div>
          <h1 style={{ fontSize: 28, fontWeight: 700 }}>YouTube Music</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: 8 }}>
            {step === 'email' ? 'Sign in with your email' : 'Enter the code sent to your email'}
          </p>
        </div>

        {error && (
          <div style={{
            background: error.includes('re-sent') ? 'rgba(29,185,84,0.15)' : 'rgba(244,67,54,0.15)',
            color: error.includes('re-sent') ? 'var(--accent)' : 'var(--error)',
            padding: '10px 16px', borderRadius: 8, marginBottom: 16, fontSize: 14,
          }}>{error}</div>
        )}

        {step === 'email' ? (
          <>
            <input
              type="email" placeholder="Email address" value={email}
              onChange={e => setEmail(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && requestToken()}
              style={{
                width: '100%', padding: '14px 16px', borderRadius: 8,
                background: 'var(--bg-elevated)', color: 'var(--text-primary)',
                fontSize: 16, marginBottom: 16,
              }}
            />
            <button
              onClick={requestToken} disabled={loading || !email}
              style={{
                width: '100%', padding: 14, borderRadius: 24,
                background: 'var(--accent)', color: '#000', fontSize: 16,
                fontWeight: 700, opacity: loading || !email ? 0.5 : 1,
              }}
            >{loading ? 'Sending...' : 'Continue'}</button>
          </>
        ) : (
          <>
            <input
              type="text" placeholder="6-digit code" value={code}
              onChange={e => setCode(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && verifyToken()}
              style={{
                width: '100%', padding: '14px 16px', borderRadius: 8,
                background: 'var(--bg-elevated)', color: 'var(--text-primary)',
                fontSize: 24, textAlign: 'center', letterSpacing: 8, marginBottom: 16,
              }}
              maxLength={6}
            />
            <button
              onClick={verifyToken} disabled={loading || code.length !== 6}
              style={{
                width: '100%', padding: 14, borderRadius: 24,
                background: 'var(--accent)', color: '#000', fontSize: 16,
                fontWeight: 700, opacity: loading || code.length !== 6 ? 0.5 : 1,
              }}
            >{loading ? 'Verifying...' : 'Sign In'}</button>
            <div style={{ textAlign: 'center', marginTop: 16 }}>
              <button onClick={resend} style={{
                background: 'none', color: 'var(--text-secondary)', fontSize: 14,
                textDecoration: 'underline',
              }}>Resend code</button>
              <span style={{ margin: '0 8px', color: 'var(--text-secondary)' }}>•</span>
              <button onClick={() => { setStep('email'); setCode(''); setError('') }} style={{
                background: 'none', color: 'var(--text-secondary)', fontSize: 14,
                textDecoration: 'underline',
              }}>Use different email</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
