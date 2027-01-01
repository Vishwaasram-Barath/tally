import { useState, type ReactNode } from 'react'
import { useStore } from '../../lib/sync/store'
import { Customise } from '../dashboard/Customise'
import { LogSettingsSheet } from '../diary/LogSettingsSheet'
import { Sheet } from '../Field'
import { Icon, type IconName } from '../nav/Icon'
import { Recipes } from '../recipes/Recipes'
import { RemindersPage } from '../settings/Reminders'
import { DataManager } from '../settings/DataManager'
import { CoachingPage, IntegrationsPage, ShortcutsPage, ThemePicker, UnitsPage } from '../settings/Preferences'
import { Account, DataExport } from '../settings/Settings'
import { ExpenditureSheet } from '../strategy/ExpenditureSheet'

type Page = 'account' | 'integrations' | 'units' | 'dashboard' | 'log' | 'shortcuts' | 'expenditure' | 'strategy' | 'recipes' | 'export' | 'data' | 'reminders'

export function More({ onSetup, email }: { onSetup: () => void; email?: string }) {
  const { rejected } = useStore()
  const [page, setPage] = useState<Page | null>(null)
  const close = () => setPage(null)
  const row = (icon: IconName, label: string, open: () => void) => (
    <button className="menurow" key={label} onClick={open}><Icon name={icon} /><span>{label}</span><Icon name="next" /></button>
  )
  const group = (title: string, rows: ReactNode) => (
    <section className="stack" aria-label={title}><h2>{title}</h2><div className="card list">{rows}</div></section>
  )
  const full = (title: string, body: ReactNode) => <Sheet title={title} onClose={close} full>{body}</Sheet>
  const name = email?.split('@')[0] ?? 'This device'

  return (
    <>
      <h1>More</h1>
      <div className="profile"><span className="avatar">{name.slice(0, 2).toUpperCase()}</span><div><b>{name}</b><p className="muted small">{email ?? 'Local-only mode'}</p></div></div>
      {rejected.length > 0 && <button className="error" onClick={() => setPage('export')}>{rejected.length} change(s) not accepted by the server. Tap for details.</button>}
      {group('General', <>
        {row('account', 'Account', () => setPage('account'))}
        {row('share', 'Integrations', () => setPage('integrations'))}
        {row('metrics', 'Units', () => setPage('units'))}
        {row('check', 'Reminders', () => setPage('reminders'))}
      </>)}
      {group('Feature Settings', <>
        {row('dashboard', 'Dashboard', () => setPage('dashboard'))}
        {row('log', 'Food Log', () => setPage('log'))}
        {row('plus', 'Shortcuts', () => setPage('shortcuts'))}
        {row('quick', 'Expenditure', () => setPage('expenditure'))}
        {row('strategy', 'Strategy', () => setPage('strategy'))}
        {row('recipes', 'Recipes and saved meals', () => setPage('recipes'))}
      </>)}
      <section className="stack"><h2>Theme</h2><ThemePicker /></section>
      {group('Data Management', <>
        {row('doc', 'Data Export', () => setPage('export'))}
        {row('data', 'Nutrition Data Manager', () => setPage('data'))}
      </>)}
      {group('Other', row('check', 'Run setup again', onSetup))}

      {page === 'account' && full('Account', <Account />)}
      {page === 'integrations' && full('Integrations', <IntegrationsPage />)}
      {page === 'reminders' && full('Reminders', <RemindersPage />)}
      {page === 'units' && full('Units', <UnitsPage />)}
      {page === 'dashboard' && <Customise onClose={close} />}
      {page === 'log' && <LogSettingsSheet onClose={close} />}
      {page === 'shortcuts' && full('Shortcuts', <ShortcutsPage />)}
      {page === 'expenditure' && <ExpenditureSheet onClose={close} />}
      {page === 'strategy' && full('Strategy', <CoachingPage />)}
      {page === 'recipes' && <Sheet title="Recipes and saved meals" onClose={close}><Recipes /></Sheet>}
      {page === 'export' && full('Data Export', <DataExport />)}
      {page === 'data' && full('Nutrition data manager', <DataManager />)}
    </>
  )
}
