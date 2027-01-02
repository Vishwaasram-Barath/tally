import { put, needsDbUpdate, sync } from './lib/sync/store'
import { readPrefs } from './lib/prefs'
import { Arrange } from './features/Arrange'
import type { Session } from '@supabase/supabase-js'
import { lazy, Suspense, useEffect, useState } from 'react'
import { DbUpdate } from './features/settings/DbUpdate'
import { Login } from './features/auth/Login'
import { visible } from './lib/layout'
import { DEFAULT_TOOLBAR, SHORTCUTS, type ShortcutId, type Toolbar } from './lib/shortcuts'
import { Metrics } from './features/body/Metrics'
import { Photos } from './features/body/Photos'
import { uploadPendingPhotos } from './lib/photos'
import { Dashboard } from './features/dashboard/Dashboard'
import { Diary } from './features/diary/Diary'
import { Sheet } from './features/Field'
import { Logger, type Mode } from './features/log/Logger'
import { firstScreen } from './lib/onboarding'
import { checkinDue, checkinSettings } from './lib/checkin'
import { Icon, type IconName } from './features/nav/Icon'
import { Recipes } from './features/recipes/Recipes'
import { WeightCard } from './features/weight/WeightCard'
import { listenTabs } from './lib/nav/back'
import { localDate } from './lib/nutrition/dates'
import { setOwner, useStore } from './lib/sync/store'
import { supabase } from './lib/supabase'
import { timeNow } from './lib/time'

// Screens that are not needed to open the app and log food load when first used.
const Consent = lazy(() => import('./features/auth/Consent').then((m) => ({ default: m.Consent })))
const ChartScreen = lazy(() => import('./features/charts/ChartScreen').then((m) => ({ default: m.ChartScreen })))
const Strategy = lazy(() => import('./features/coach/Strategy').then((m) => ({ default: m.Strategy })))
const Onboarding = lazy(() => import('./features/onboarding/Onboarding').then((m) => ({ default: m.Onboarding })))
const More = lazy(() => import('./features/more/More').then((m) => ({ default: m.More })))

const TABS = { dashboard: 'Dashboard', log: 'Food Log', strategy: 'Strategy', more: 'More' } as const
type Tab = keyof typeof TABS
type Open = { sheet: 'add' | 'weight' | 'recipes' | 'metrics' | 'photos' } | { sheet: 'food'; mode: Mode; date: string; time: string } | null

export function App() {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)
  const [tab, setTab] = useState<Tab>('dashboard')
  const [today, setToday] = useState(() => localDate())
  const [date, setDate] = useState(today)
  const [seen, setSeen] = useState(today)
  // The app can stay open past midnight. A log left on today moves to the new day.
  if (seen !== today) {
    setSeen(today)
    if (date === seen) setDate(today)
  }
  useEffect(() => {
    const check = () => setToday(localDate())
    const timer = setInterval(check, 30_000)
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check) }
  }, [])
  const [open, setOpen] = useState<Open>(null)
  const { ready, owner, syncing, outbox, rejected, data, pulled, behind, unreachable, unsaved } = useStore()
  const [setup, setSetup] = useState(false)
  const [chart, setChart] = useState<string | null>(null)
  const [arranging, setArranging] = useState(false)
  const theme = (data.preferences[0]?.data?.theme as string | undefined) ?? 'auto'
  const toolbar: Toolbar = { ...DEFAULT_TOOLBAR, ...(data.preferences[0]?.data?.toolbar as object | undefined) }
  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])

  useEffect(() => {
    if (!supabase) return
    void supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => listenTabs((t) => setTab(t && t in TABS ? (t as Tab) : 'dashboard')), [])

  const userId = session?.user.id
  useEffect(() => { if (ready && userId) { setOwner(userId); void uploadPendingPhotos() } }, [ready, userId])

  if (!ready || session === undefined) return <p className="narrow muted">Loading…</p>
  // Offline with an expired session: keep showing this device's data and queue changes.
  const signedIn = !supabase || session || (owner && !navigator.onLine)
  if (!signedIn) return <Login />
  if (location.pathname === '/oauth/consent') return <Suspense fallback={null}><Consent /></Suspense>

  // Only a brand new account is taken through setup; with sync, only after the server has been read.
  const first = firstScreen(data, !!supabase, pulled)
  if (first === 'loading') return (
    <main className="narrow stack">
      <p className="muted" role="status">{unreachable ? 'Your data could not be loaded. Check the connection.' : 'Loading your data…'}</p>
      {unreachable && <button className="primary" onClick={() => void sync()}>Try again</button>}
    </main>
  )
  if (setup || first === 'setup') return <Suspense fallback={null}><Onboarding onDone={() => setSetup(false)} /></Suspense>

  function go(next: Tab) {
    if (next === tab) return
    history.pushState({ tab: next }, '')
    setTab(next)
    window.scrollTo(0, 0)
  }
  const close = () => setOpen(null)
  const due = checkinDue(checkinSettings(data), data.programs, today).due
  const food = (mode: Mode, time = timeNow()) => setOpen({ sheet: 'food', mode, time, date: tab === 'log' ? date : today })

  const tabButton = (key: Tab, icon: IconName) => (
    <button key={key} aria-current={tab === key ? 'page' : undefined} onClick={() => go(key)}><Icon name={icon} />{toolbar.style === 'labels' ? TABS[key] : <span className="sr">{TABS[key]}</span>}{key === 'strategy' && due && <em className="badge" aria-label="check-in due">!</em>}</button>
  )
  const actions: Record<ShortcutId, [IconName, () => void]> = {
    search: ['search', () => food('search')], barcode: ['barcode', () => food('scan')], ai: ['ai', () => food('ai')],
    weight: ['weight', () => setOpen({ sheet: 'weight' })], recipes: ['recipes', () => setOpen({ sheet: 'recipes' })],
    quick: ['quick', () => food('quick')], photos: ['photos', () => setOpen({ sheet: 'photos' })], metrics: ['metrics', () => setOpen({ sheet: 'metrics' })],
  }
  const order = visible(SHORTCUTS.map((s) => s.id), toolbar.layout) as ShortcutId[]
  const shortcut = (id: ShortcutId) => {
    const [icon, run] = actions[id]
    return <button className="tile" key={id} data-shortcut={id} onClick={run}><span><Icon name={icon} /></span>{SHORTCUTS.find((s) => s.id === id)!.title}</button>
  }
  const menuShortcut = (id: ShortcutId) => {
    const [icon, run] = actions[id]
    return <button className="menurow" key={id} data-shortcut={id} onClick={run}><Icon name={icon} /><span>{SHORTCUTS.find((s) => s.id === id)!.title}</span><Icon name="next" /></button>
  }
  const searchBar = tab === 'dashboard' || tab === 'log'

  return (
    <>
      <main className={searchBar ? 'with-search' : undefined}>
        {unsaved && <p className="card error" role="alert">This device could not save your last change. Free up some space and do it again before closing Nibbledger.</p>}
        {needsDbUpdate({ behind, rejected }) && <DbUpdate />}
        {rejected.length > 0 && (
          <button className="error" onClick={() => go('more')}>{rejected.length} change(s) not accepted by the server. Tap for details.</button>
        )}
        {supabase && (syncing || outbox.length > 0) && <p className="muted small">{syncing ? 'Syncing…' : `${outbox.length} change(s) waiting to sync`}</p>}
        {tab === 'dashboard' && <Dashboard onOpen={setChart} onMetrics={() => setOpen({ sheet: 'metrics' })} />}
        {tab === 'log' && <Diary date={date} setDate={setDate} onAdd={(time) => food('search', time)} />}
        <Suspense fallback={<p className="muted">Loading…</p>}>
          {tab === 'strategy' && <Strategy />}
          {tab === 'more' && <More onSetup={() => setSetup(true)} email={session?.user.email} />}
        </Suspense>
      </main>

      <div className="bottom">
        {searchBar && (
          <div className="searchbar">
            <button className="field" onClick={() => food('search')}><Icon name="search" />Search for a food</button>
            <button aria-label="Scan barcode" onClick={() => food('scan')}><Icon name="barcode" /></button>
            <button aria-label="AI logging" onClick={() => food('ai')}><Icon name="ai" /></button>
          </div>
        )}
        <nav>
          {tabButton('dashboard', 'dashboard')}
          {tabButton('log', 'log')}
          <button className={`plus ${toolbar.colour}`} aria-label="Add" onClick={() => setOpen({ sheet: 'add' })}><span><Icon name="plus" /></span></button>
          {tabButton('strategy', 'strategy')}
          {tabButton('more', 'more')}
        </nav>
      </div>

      {open?.sheet === 'add' && (
        <Sheet title="Shortcuts" onClose={close} action={<button className="round" aria-label="Order shortcuts" onClick={() => setArranging(true)}><Icon name="gear" /></button>}>
          <div className="tiles">{order.slice(0, 4).map(shortcut)}</div>
          <div>{order.slice(4).map(menuShortcut)}</div>
        </Sheet>
      )}
      {arranging && <Arrange title="Shortcuts" items={[...SHORTCUTS]} layout={toolbar.layout} onChange={(layout) => put('preferences', { data: { ...readPrefs(), toolbar: { ...toolbar, layout } } })} onClose={() => setArranging(false)} />}
      {open?.sheet === 'food' && <Logger date={open.date} time={open.time} initialMode={open.mode} onClose={close} />}
      {open?.sheet === 'weight' && <Sheet title="Weight" onClose={close}><WeightCard /></Sheet>}
      {open?.sheet === 'photos' && <Sheet title="Progress photos" onClose={close} full><Photos /></Sheet>}
      {open?.sheet === 'metrics' && <Sheet title="Body metrics" onClose={close} full><Metrics onChart={setChart} /></Sheet>}
      {chart && <Suspense fallback={null}><ChartScreen id={chart} onClose={() => setChart(null)} /></Suspense>}
      {open?.sheet === 'recipes' && <Sheet title="Recipes and saved meals" onClose={close}><Recipes /></Sheet>}
    </>
  )
}
