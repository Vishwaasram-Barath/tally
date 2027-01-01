import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

/** Supabase sends Claude's sign-in request here (/oauth/consent?authorization_id=...). */
export function Consent() {
  const id = new URLSearchParams(location.search).get('authorization_id')
  const [details, setDetails] = useState<{ client: string; redirect: string } | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabase || !id) return setError('This page only works when opened by a connector sign-in.')
    supabase.auth.oauth.getAuthorizationDetails(id).then(({ data, error }) => {
      if (error || !data) return setError(error?.message ?? 'Request not found or expired.')
      // Already approved earlier: go straight back.
      if (!('authorization_id' in data)) return location.assign(data.redirect_url)
      setDetails({ client: data.client.name, redirect: data.redirect_uri })
    })
  }, [id])

  async function decide(approve: boolean) {
    const oauth = supabase!.auth.oauth
    const { data, error } = approve ? await oauth.approveAuthorization(id!) : await oauth.denyAuthorization(id!)
    if (error || !data) return setError(error?.message ?? 'Could not complete the request.')
    location.assign(data.redirect_url)
  }

  return (
    <main className="narrow">
      <h1>Connect an app</h1>
      {error && <p className="error">{error}</p>}
      {!error && !details && <p>Loading…</p>}
      {details && (
        <div className="card">
          <p><b>{details.client}</b> wants to read and change your food diary, foods, weights and targets.</p>
          <p className="muted">It will send you back to {new URL(details.redirect).host}. Approve only if you just started this from Claude.</p>
          <div className="row">
            <button onClick={() => decide(false)}>Deny</button>
            <button className="primary" onClick={() => decide(true)}>Approve</button>
          </div>
        </div>
      )}
    </main>
  )
}
