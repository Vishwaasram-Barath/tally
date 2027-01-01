import { useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'

export function Login() {
  const [message, setMessage] = useState('')

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const creds = { email: String(form.get('email')), password: String(form.get('password')) }
    const signUp = (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'signup'
    setMessage('Working…')
    const { data, error } = signUp ? await supabase!.auth.signUp(creds) : await supabase!.auth.signInWithPassword(creds)
    setMessage(error ? error.message : data.session ? '' : 'Check your email to confirm the account, then sign in.')
  }

  return (
    <main className="narrow">
      <h1>Tally</h1>
      <form className="card stack" onSubmit={submit}>
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" minLength={8} required /></label>
        <button className="primary" value="signin">Sign in</button>
        <button value="signup">Create account</button>
        {message && <p className="muted">{message}</p>}
      </form>
    </main>
  )
}
