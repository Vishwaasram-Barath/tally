// The drum and ruler pickers, option cards and step pages used by setup, goals, programs and recipes.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Sheet } from './Field'
import { Icon, type IconName } from './nav/Icon'

/**
 * Turns a scroll position into a choice. Only scrolling the user started counts, so that merely showing a
 * picker never fills in a value for them.
 */
function useScrollPick(settle: (el: HTMLDivElement) => void) {
  const touched = useRef(false)
  const timer = useRef<number>(undefined)
  const latest = useRef(settle)
  latest.current = settle
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const touch = () => { touched.current = true }
  return {
    onPointerDown: touch, onWheel: touch, onTouchStart: touch,
    onScroll: (e: { currentTarget: HTMLDivElement }) => {
      const el = e.currentTarget
      if (!touched.current) return
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => latest.current(el), 100)
    },
  }
}

const STEP_KEYS: Record<string, number> = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1, PageUp: -5, PageDown: 5, Home: -1e9, End: 1e9 }
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

const ROW = 40
/** A drum of choices. `value` may be unset; `start` is then shown in the middle without being chosen. */
export function Wheel<T extends string | number>({ label, options, value, start, onChange }: {
  label: string; options: [T, string][]; value: T | undefined; start: T; onChange: (v: T) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const index = Math.max(0, options.findIndex(([v]) => v === (value ?? start)))
  useLayoutEffect(() => {
    if (box.current && Math.round(box.current.scrollTop / ROW) !== index) box.current.scrollTop = index * ROW
  }, [index])
  const pick = (i: number) => onChange(options[clamp(i, 0, options.length - 1)][0])
  const scroll = useScrollPick((el) => pick(Math.round(el.scrollTop / ROW)))
  // A mouse notch scrolls about 100px, which skips several rows: move one row per notch instead.
  // Trackpads send many small deltas, so those add up to a row first.
  useEffect(() => {
    const el = box.current!
    let travelled = 0
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      travelled += e.deltaMode ? e.deltaY * ROW : e.deltaY
      if (Math.abs(travelled) < ROW) return
      el.scrollTop += Math.sign(travelled) * ROW
      travelled = 0
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [])
  const key = (e: KeyboardEvent) => {
    // Up shows the item above, so left and right follow the same direction.
    if (e.key in STEP_KEYS) { e.preventDefault(); pick(index + STEP_KEYS[e.key]) }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(index) }
  }
  const id = `wheel-${label.replace(/\W+/g, '-')}`
  return (
    <div ref={box} className={value === undefined ? 'wheel unset' : 'wheel'} role="listbox" tabIndex={0} aria-label={label} aria-activedescendant={`${id}-${index}`} onKeyDown={key} {...scroll}>
      {options.map(([v, text], i) => (
        <div key={v} id={`${id}-${i}`} role="option" aria-selected={v === value} className={i === index ? 'on' : ''} onClick={() => pick(i)}>{text}</div>
      ))}
    </div>
  )
}

const GAP = 8
/** A sliding ruler marked in tenths. */
export function Ruler({ label, value, start, min, max, onChange }: {
  label: string; value: number | undefined; start: number; min: number; max: number; onChange: (v: number) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const low = Math.ceil(min), high = Math.floor(max)
  const shown = clamp(value || start, low, high)
  const at = Math.round((shown - low) * 10)
  useLayoutEffect(() => {
    if (box.current && Math.round(box.current.scrollLeft / GAP) !== at) box.current.scrollLeft = at * GAP
  }, [at])
  const pick = (tenths: number) => onChange(Math.round(low * 10 + clamp(tenths, 0, (high - low) * 10)) / 10)
  const scroll = useScrollPick((el) => pick(Math.round(el.scrollLeft / GAP)))
  // A mouse has no swipe: dragging and the wheel move the ruler too.
  useEffect(() => {
    const el = box.current!
    const wheel = (e: WheelEvent) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); el.scrollLeft += Math.sign(e.deltaY) * GAP } }
    const drag = (e: PointerEvent) => { if (e.pointerType === 'mouse' && e.buttons === 1) { el.setPointerCapture(e.pointerId); el.scrollLeft -= e.movementX } }
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('pointermove', drag)
    return () => { el.removeEventListener('wheel', wheel); el.removeEventListener('pointermove', drag) }
  }, [])
  const key = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1
      : e.key === 'PageUp' ? 10 : e.key === 'PageDown' ? -10 : e.key === 'Home' ? -1e9 : e.key === 'End' ? 1e9 : 0
    if (by) { e.preventDefault(); pick(at + by) }
  }
  return (
    <div className="rulerbox">
      <div ref={box} className="ruler" role="slider" tabIndex={0} aria-label={label} aria-valuemin={low} aria-valuemax={high} aria-valuenow={shown} onKeyDown={key} {...scroll}>
        <div className="scale" style={{ width: (high - low) * 10 * GAP }}>
          {Array.from({ length: high - low + 1 }, (_, i) => <span key={i} style={{ left: i * 10 * GAP }}>{low + i}</span>)}
        </div>
      </div>
    </div>
  )
}

export type Option<T extends string = string> = [value: T, label: string, text?: string, icon?: IconName]

export function Options<T extends string>({ value, options, onPick }: { value: T | undefined; options: Option<T>[]; onPick: (v: T) => void }) {
  return (
    <div className="stack">
      {options.map(([v, label, text, icon]) => (
        <button type="button" key={v} className={`option${value === v ? ' active' : ''}`} aria-pressed={value === v} onClick={() => onPick(v)}>
          {icon && <Icon name={icon} />}
          <span className="what"><b>{label}</b>{text && <span className="muted small">{text}</span>}</span>
          <span className="radio" />
        </button>
      ))}
    </div>
  )
}

/** The numbered list shown before a stage starts. */
export function Stages({ names, about, current }: { names: string[]; about: string; current: number }) {
  return (
    <ol className="stages">
      {names.map((s, i) => (
        <li key={s} className={i === current ? 'on' : ''} aria-current={i === current ? 'step' : undefined}>
          <span className="dot">{i < current ? '✓' : i + 1}</span>
          <span><b>{s}</b>{i === current && <span className="muted small">{about}</span>}</span>
        </li>
      ))}
    </ol>
  )
}

/** The question of a step page. It takes focus when the step changes, so that keyboard and screen reader users start at the top. */
export function Question({ children, hint }: { children: string; hint?: string }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [children])
  return (
    <>
      <h2 className="question" tabIndex={-1} ref={heading}>{children}</h2>
      {hint && <p className="muted">{hint}</p>}
    </>
  )
}

export const Progress = ({ at, of }: { at: number; of: number }) => (
  <div className="track thin" role="progressbar" aria-label="Progress" aria-valuenow={at} aria-valuemax={of}><div className="fill" style={{ width: `${(at / of) * 100}%` }} /></div>
)

export interface Step { title: string; hint?: string; done?: boolean; body: ReactNode }

/** One question a page, with Back going to the page before. */
export function StepSheet({ title, steps, finish, onFinish, also, onClose }: {
  title: string; steps: Step[]; finish: string; onFinish: () => void; also?: [label: string, run: () => void]; onClose: () => unknown
}) {
  const [index, setIndex] = useState(0)
  const at = Math.min(index, steps.length - 1)
  const step = steps[at]
  const last = at === steps.length - 1
  return (
    <Sheet title={title} full onClose={() => { if (!at) return onClose(); setIndex(at - 1); return false }}>
      <Progress at={at + 1} of={steps.length} />
      <div className="stack grow">
        <Question hint={step.hint}>{step.title}</Question>
        {step.body}
        {last && also && <button type="button" className="also" onClick={also[1]}>{also[0]}</button>}
        <button type="button" className="primary next" disabled={step.done === false} onClick={() => (last ? onFinish() : setIndex(at + 1))}>{last ? finish : 'Next'}</button>
      </div>
    </Sheet>
  )
}
