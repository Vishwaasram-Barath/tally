import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { App } from './App'
import { load, sync } from './lib/sync/store'
import './styles.css'

registerSW({ immediate: true })
void load().then(sync)
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)

// A screen that cannot be loaded usually means a newer version replaced its file: start again, once.
window.addEventListener('vite:preloadError', (e) => {
  if (sessionStorage.getItem('reloaded')) return
  sessionStorage.setItem('reloaded', '1')
  e.preventDefault()
  location.reload()
})

// Asks the browser not to clear the diary when the device runs short of space.
void navigator.storage?.persist?.()
