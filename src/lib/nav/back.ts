// Makes Android's back button close the top sheet, then return to the previous tab.
const open: (() => void)[] = []
let pushed = 0 // history entries that stand for open sheets
let skip = 0 // popstate events caused by our own history.go
let scheduled = false

// Runs after React has finished, so swapping one sheet for another leaves history alone.
function reconcile() {
  scheduled = false
  while (pushed < open.length) history.pushState({ ...history.state, sheet: ++pushed }, '')
  if (pushed > open.length) {
    const extra = pushed - open.length
    pushed = open.length
    skip++
    history.go(-extra)
  }
}
const schedule = () => { if (!scheduled) { scheduled = true; setTimeout(reconcile) } }

/** Registers an open sheet. Returns the function to call when it closes. */
export function onBack(close: () => void) {
  open.push(close)
  schedule()
  return () => {
    const i = open.lastIndexOf(close)
    if (i >= 0) open.splice(i, 1)
    schedule()
  }
}

/** Calls `show` with the tab to display when back or forward moves between tabs. */
export function listenTabs(show: (tab: string | undefined) => void) {
  const pop = (e: PopStateEvent) => {
    if (skip) skip--
    else if (pushed) { pushed--; open.pop()?.() }
    else show(e.state?.tab)
  }
  window.addEventListener('popstate', pop)
  return () => window.removeEventListener('popstate', pop)
}
