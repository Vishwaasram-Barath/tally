// One-time setup for reminders. Run it yourself: node scripts/setup-reminders.mjs https://your-app.pages.dev
// It makes the push keys and the scheduler's secret, gives them to Supabase, and writes the SQL that
// schedules the sender. Private values are never printed.
import { spawnSync } from 'node:child_process'
import { createECDH, randomBytes } from 'node:crypto'
import { appendFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const site = process.argv[2]
if (!/^https:\/\/./.test(site ?? '')) throw new Error('Give your app address: node scripts/setup-reminders.mjs https://your-app.pages.dev')

const settings = readFileSync('.env.local', 'utf8')
const url = /^VITE_SUPABASE_URL=\s*["']?(https:\/\/[^\s"']+?)\/?["']?\s*$/m.exec(settings)?.[1]
if (!url) throw new Error('.env.local has no VITE_SUPABASE_URL')
if (/^VITE_VAPID_PUBLIC_KEY=\S/m.test(settings) && !process.argv.includes('--new-keys'))
  throw new Error('Reminders are already set up. Add --new-keys to replace the keys; every device then has to turn reminders on again.')

const pair = createECDH('prime256v1')
pair.generateKeys()
const publicKey = pair.getPublicKey('base64url')
const cronSecret = randomBytes(32).toString('hex')

mkdirSync('supabase/.temp', { recursive: true })
const secrets = 'supabase/.temp/reminder-secrets.env'
writeFileSync(secrets, `VAPID_PUBLIC_KEY=${publicKey}\nVAPID_PRIVATE_KEY=${pair.getPrivateKey('base64url')}\nVAPID_SUBJECT=${site}\nCRON_SECRET=${cronSecret}\n`)
let result
try {
  result = spawnSync(`npx supabase secrets set --env-file ${secrets}`, { stdio: 'inherit', shell: true })
} finally {
  rmSync(secrets)
}
if (result.status !== 0) throw new Error('Supabase did not accept the secrets. Nothing else was changed.')

appendFileSync('.env.local', `\nVITE_VAPID_PUBLIC_KEY=${publicKey}\n`)
writeFileSync('supabase/.temp/reminders-cron.sql', `-- Paste into the Supabase SQL editor and run once. It holds a secret: do not share or commit it.
create extension if not exists pg_cron;
create extension if not exists pg_net;
-- Drop any earlier schedule for this function, so only one job sends reminders.
select cron.unschedule(jobid) from cron.job where command like '%/functions/v1/remind%';
select cron.schedule('nibbledger-reminders', '*/15 * * * *', $job$
  select net.http_post(
    url := '${url}/functions/v1/remind',
    headers := jsonb_build_object('x-cron-secret', '${cronSecret}'),
    timeout_milliseconds := 20000
  );
$job$);
`)
console.log('\nDone. Now paste supabase/.temp/reminders-cron.sql into the Supabase SQL editor and run it.')
