/** Shown when the database is older than the app. */
export function DbUpdate() {
  return (
    <section className="card error" role="alert">
      <b>Your database needs updating</b>
      <p>On your computer, in the project folder, run:</p>
      <p><code>npx supabase db push --remote</code></p>
      <p>Then close and reopen Nibbledger. Until then, new changes stay on this device and are sent afterwards. Do not discard them or sign out.</p>
    </section>
  )
}
