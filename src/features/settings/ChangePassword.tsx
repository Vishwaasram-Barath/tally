import { useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'

/** For a signed-in user, including one who was given a temporary password. */
export function ChangePassword() {
  const [message, setMessage] = useState('')

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const element = e.currentTarget
    const form = new FormData(element)
    const password = String(form.get('password'))
    if (password !== form.get('confirm')) return setMessage('The two passwords do not match.')
    setMessage('Working…')
    const { error } = await supabase!.auth.updateUser({ password })
    if (error) return setMessage(error.message)
    element.reset()
    setMessage('Password changed.')
  }

  return (
    <form className="card stack" onSubmit={submit}>
      <h2>Change password</h2>
      <label>New password<input name="password" type="password" autoComplete="new-password" minLength={8} required /></label>
      <label>New password again<input name="confirm" type="password" autoComplete="new-password" minLength={8} required /></label>
      <button>Change password</button>
      {message && <p className="muted" role="status">{message}</p>}
    </form>
  )
}
