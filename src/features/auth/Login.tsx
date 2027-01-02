import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import { onBack } from '../../lib/nav/back'

export function Login() {
  const [creating, setCreating] = useState(false)
  const [message, setMessage] = useState('')
  const show = (create: boolean) => { setMessage(''); setCreating(create) }
  // The phone's back button returns from the new-account page to sign in.
  useEffect(() => (creating ? onBack(() => show(false)) : undefined), [creating])

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const creds = { email: String(form.get('email')), password: String(form.get('password')) }
    if (creating && creds.password !== form.get('confirm')) return setMessage('The two passwords do not match.')
    setMessage('Working…')
    const { data, error } = creating ? await supabase!.auth.signUp(creds) : await supabase!.auth.signInWithPassword(creds)
    setMessage(error ? error.message : data.session ? '' : 'Check your email to confirm the account, then sign in.')
  }

  return (
    <main className="narrow">
      <h1>{creating ? 'Create account' : 'Nibbledger'}</h1>
      {/* The key gives each page its own empty form. */}
      <form className="card stack" onSubmit={submit} key={creating ? 'create' : 'signin'}>
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Password<input name="password" type="password" autoComplete={creating ? 'new-password' : 'current-password'} minLength={8} required /></label>
        {creating && <label>Password again<input name="confirm" type="password" autoComplete="new-password" minLength={8} required /></label>}
        <button className="primary">{creating ? 'Create account' : 'Sign in'}</button>
        <button type="button" onClick={() => show(!creating)}>{creating ? 'Back to sign in' : 'Create account'}</button>
        {message && <p className="muted" role="status">{message}</p>}
      </form>
    </main>
  )
}
