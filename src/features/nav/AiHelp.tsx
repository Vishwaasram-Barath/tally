import { useState } from 'react'
import { supabase } from '../../lib/supabase'

const PROMPT = 'Log this in Nibbledger. Estimate each item, then tell me what you assumed: '

export function AiHelp() {
  const [message, setMessage] = useState('')
  const copy = () => navigator.clipboard.writeText(PROMPT)
    .then(() => setMessage('Copied. Paste it into Claude with your photo or description.'), () => setMessage('Could not copy. Select the text above.'))
  return (
    <div className="stack">
      <p>AI logging happens in the Claude app, through your Nibbledger connector. {!supabase && 'The connector needs sync to be set up.'}</p>
      <p className="card">{PROMPT}</p>
      <button className="primary" onClick={copy}>Copy prompt</button>
      {message && <p className="muted">{message}</p>}
    </div>
  )
}
