import { Icon } from './nav/Icon'
import { useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode, type KeyboardEvent } from 'react'
import { onBack } from '../lib/nav/back'

export const Num = ({ label, ...props }: { label: string } & InputHTMLAttributes<HTMLInputElement>) => (
  <label>{label}<input type="number" inputMode="decimal" step="any" min="0" max="1000000" {...props} /></label>
)

/** A number field bound to a converted value. While it has focus it shows exactly what was typed, so a
 * half-typed number is never rewritten. */
export function Typed({ value, onValue, ...props }: { value: number | string; onValue: (n: number) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value'>) {
  const [text, setText] = useState<string | null>(null)
  return (
    <input type="number" inputMode="decimal" {...props} value={text ?? value} onFocus={() => setText(String(value))} onBlur={() => setText(null)}
      onChange={(e) => { setText(e.target.value); onValue(Number(e.target.value)) }} />
  )
}

/** Pages side by side that swipe, with a dot for each; a dot can also be tapped. */
export function Pages({ label, children }: { label?: string; children: ReactNode[] }) {
  const strip = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(0)
  return (
    <div>
      <div className="pages" aria-label={label} ref={strip} onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>{children}</div>
      <div className="dots">
        {children.map((_, i) => <button type="button" key={i} className={i === page ? 'active' : ''} aria-label={`Page ${i + 1}`} aria-pressed={i === page}
          onClick={() => strip.current?.scrollTo({ left: i * strip.current.clientWidth, behavior: 'smooth' })} />)}
      </div>
    </div>
  )
}

/** onClose may return false to keep the sheet open, for example to ask first. */
export function Sheet({ title, onClose, children, full, action, head }: { title: string; onClose: () => unknown; children: ReactNode; full?: boolean; action?: ReactNode; head?: ReactNode }) {
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    let off: () => void
    const register = () => onBack(() => { if (close.current() === false) off = register() })
    off = register()
    return () => off()
  }, [])
  // Focus moves into the sheet when it opens and goes back where it was when it closes.
  const box = useRef<HTMLDivElement>(null)
  const [before] = useState(() => document.activeElement as HTMLElement | null)
  useEffect(() => {
    if (!box.current!.contains(document.activeElement)) box.current!.focus()
    return () => { if (before?.isConnected) before.focus() }
  }, [before])
  function keys(e: KeyboardEvent) {
    if (e.key !== 'Escape' && e.key !== 'Tab') return
    // The sheet on top deals with it; the ones beneath stay as they are.
    e.stopPropagation()
    if (e.key === 'Escape') return void onClose()
    const items = [...box.current!.querySelectorAll<HTMLElement>('button, input, select, textarea, summary, a[href], [tabindex="0"]')]
      .filter((el) => !(el as HTMLButtonElement).disabled && el.getClientRects().length > 0)
    const edge = e.shiftKey ? items[0] : items.at(-1)
    if (document.activeElement === edge || (e.shiftKey && document.activeElement === box.current)) {
      e.preventDefault()
      ;(e.shiftKey ? items.at(-1) : items[0])?.focus()
    }
  }
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className={full ? 'sheet full' : 'sheet'} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={box} onKeyDown={keys}>
        <div className={head ? 'sheethead custom' : 'sheethead'}>
          <button type="button" className="round" aria-label="Close" onClick={() => onClose()}><Icon name={full && !head ? 'back' : 'close'} /></button>
          {head ?? <><h2>{title}</h2><span>{action}</span></>}
        </div>
        {children}
      </div>
    </div>
  )
}

export function Confirm({ title, body, yes, no, onYes, onNo }: { title: string; body: string; yes: string; no: string; onYes: () => void; onNo: () => void }) {
  return (
    <Sheet title={title} onClose={onNo}>
      <p>{body}</p>
      <div className="row"><button onClick={onNo}>{no}</button><button className="primary" onClick={onYes}>{yes}</button></div>
    </Sheet>
  )
}

/** Reads the named inputs of a submitted form as numbers (empty means 0). */
export const numbers = <K extends string>(form: HTMLFormElement, ...names: K[]) =>
  Object.fromEntries(names.map((n) => [n, Number(new FormData(form).get(n)) || 0])) as Record<K, number>
