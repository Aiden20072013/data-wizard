import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { apiRequest, errorMessage } from './api'
import { useAuth } from './auth-context'
import { Brand, Notice } from './ui'

type Mode = 'login' | 'register' | 'forgot' | 'reset'
type Session = { accessToken: string }

export default function AuthPage({ mode }: { mode: Mode }) {
  const { status, setSession } = useAuth()
  const { hash, state } = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [challengeId, setChallengeId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const resetToken = new URLSearchParams(hash.slice(1)).get('token')
  const returnTo = typeof state?.from === 'string' && state.from.startsWith('/datasets') ? state.from : '/datasets'

  if (status === 'signed-in' && mode !== 'reset') return <Navigate to={returnTo} replace />

  const title = challengeId ? 'Verify your email' : {
    login: 'Sign in', register: 'Create your account', forgot: 'Reset your password', reset: 'Choose a new password',
  }[mode]
  const action = challengeId ? 'Verify email' : {
    login: 'Sign in', register: 'Create account', forgot: 'Send reset link', reset: 'Save password',
  }[mode]

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (challengeId || mode === 'login') {
        const body = challengeId ? { challengeId, code } : { email, password }
        const result = await apiRequest<Session>(challengeId ? '/auth/verify-code' : '/auth/login', {
          method: 'POST', body: JSON.stringify(body),
        })
        setSession(result.accessToken)
        navigate(returnTo, { replace: true })
      } else if (mode === 'register') {
        const result = await apiRequest<{ challengeId: string }>('/auth/register', {
          method: 'POST', body: JSON.stringify({ email, password }),
        })
        setChallengeId(result.challengeId)
        setPassword('')
      } else if (mode === 'forgot') {
        await apiRequest('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) })
        setSent(true)
      } else {
        await apiRequest('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token: resetToken, password }) })
        navigate('/login', { replace: true, state: { passwordReset: true } })
      }
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-layout">
      <section className="auth-side">
        <Brand />
        <div className="auth-intro">
          <h2>From raw data<br />to a clearer view.</h2>
          <p>Import a spreadsheet or start from scratch. Edit rows and see your data as a chart.</p>
          <div className="auth-graphic" aria-hidden="true">
            <div className="graphic-dots"><i /><i /><i /></div>
            <div className="graphic-grid"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
          </div>
        </div>
      </section>
      <section className="auth-main">
        <div className="auth-form">
          <div className="auth-mobile-brand"><Brand /></div>
          <h1 className="page-title">{title}</h1>
          {challengeId && <p className="muted mt-2">Enter the six-digit code sent to <strong>{email}</strong>.</p>}
          {mode === 'login' && state?.passwordReset && <p className="mt-3" role="status">Password updated. Sign in with your new password.</p>}
          {mode === 'forgot' && !sent && <p className="muted mt-2">Enter your email to get a password reset link.</p>}
          {sent ? <p role="status" className="mt-5">If an account exists for {email}, a reset link will arrive shortly.</p>
            : mode === 'reset' && !resetToken ? <div className="mt-5"><Notice>This reset link is incomplete.</Notice><Link className="text-link" to="/forgot-password">Request a new link</Link></div>
              : <form className="grid gap-4 mt-6" onSubmit={submit}>
                {challengeId ? <label>Verification code<input name="code" value={code} onChange={event => setCode(event.target.value)} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus /></label>
                  : <>
                    {mode !== 'reset' && <label>Email address<input name="email" type="email" value={email} autoComplete="email" onChange={event => setEmail(event.target.value)} required /></label>}
                    {mode !== 'forgot' && <label>Password<input name="password" type="password" value={password} minLength={8} maxLength={mode === 'login' ? 1024 : 64} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} onChange={event => setPassword(event.target.value)} required /></label>}
                  </>}
                {mode === 'login' && <Link className="text-link justify-self-end" to="/forgot-password">Forgot password?</Link>}
                {error && <Notice>{error}</Notice>}
                <button type="submit" className="button primary w-full" disabled={busy}>{busy ? 'Please wait…' : action}</button>
              </form>}
          <p className="muted mt-6 text-sm">
            {mode === 'login' ? <>New to Datawizard? <Link className="text-link" to="/register">Create an account</Link></>
              : challengeId ? <button className="text-link" disabled={busy} onClick={() => { setChallengeId(''); setCode(''); setError('') }}>Use another email</button>
                : <Link className="text-link" to="/login">Back to sign in</Link>}
          </p>
        </div>
      </section>
    </main>
  )
}
