// A torso for each body fat range. The male figures are cropped from MacroFactor screenshots (personal use
// only); there was no female screenshot, so those are Tally's own drawings.
const PICTURES = import.meta.glob<string>('./bodyfat/*.webp', { eager: true, query: '?inline', import: 'default' })
export const FAT_LEVELS: [label: string, middle: number][] = [
  ['3-4%', 3.5], ['5-7%', 6], ['8-12%', 10], ['13-17%', 15], ['18-23%', 20.5], ['24-29%', 26.5], ['30-34%', 32], ['35-39%', 37], ['40%+', 43],
]

/** The range a stored value stands for. */
export const fatRange = (value: number) => FAT_LEVELS.reduce((best, level) => (Math.abs(level[1] - value) < Math.abs(best[1] - value) ? level : best))[0]

/** How strongly a line shows: fully up to `from`, gone by `to`. */
const fade = (level: number, from: number, to: number) => Math.min(1, Math.max(0, (to - level) / (to - from)))

export function BodyShape({ level, female }: { level: number; female?: boolean }) {
  if (!female) return <img src={PICTURES[`./bodyfat/${level}.webp`]} width="240" height="205" alt="" />
  const f = level / (FAT_LEVELS.length - 1)
  // Half widths, measured out from the middle.
  const shoulder = 27 + f * 5
  const chest = 18 + f * 9
  const waist = 12 + f * 21
  const hip = 21 + f * 15
  const arm = 7.5 + f * 5
  /** One side of the body, mirrored by `s`. */
  const torso = (s: 1 | -1) => {
    const x = (n: number) => 50 + s * n
    return {
      arm: `M${x(shoulder - 9)} 20 C${x(shoulder + 3)} 20 ${x(shoulder + 4)} 30 ${x(shoulder + 3)} 40 L${x(Math.max(shoulder, waist) + 7)} 100 L${x(Math.max(shoulder, waist) + 7 - arm)} 100 L${x(shoulder - arm + 1)} 46 Z`,
      side: `C${x(chest + 1)} 42 ${x(chest)} 48 ${x(chest - 1)} 54 C${x(waist - 2 + f * 5)} 64 ${x(waist + f * 3)} 70 ${x(waist)} 76 C${x(waist + f * 2)} 84 ${x(hip)} 84 ${x(hip)} 90`,
    }
  }
  const right = torso(1), left = torso(-1)
  const body = `M43 12 C43 18 ${50 - shoulder + 10} 18 ${50 - shoulder + 5} 22 C${50 - shoulder - 1} 27 ${50 - chest - 3} 34 ${50 - chest} 40 ${left.side} L${50 - hip} 100 H${50 + hip} L${50 + hip} 90`
    + ` C${50 + hip} 84 ${50 + waist + f * 2} 84 ${50 + waist} 76 C${50 + waist + f * 3} 70 ${50 + waist - 2 + f * 5} 64 ${50 + chest - 1} 54 C${50 + chest} 48 ${50 + chest + 1} 42 ${50 + chest} 40 C${50 + chest + 3} 34 ${50 + shoulder + 1} 27 ${50 + shoulder - 5} 22 C${50 + shoulder - 10} 18 57 18 57 12`
  const abs = fade(level, 0, 3.5)
  return (
    <svg viewBox="0 0 100 100" width="72" height="72" aria-hidden="true" fill="currentColor">
      <ellipse cx="50" cy="7" rx="7.5" ry="9" />
      <path d={left.arm} />
      <path d={right.arm} />
      <path d={body} stroke="var(--bg)" strokeWidth="1.2" />
      <g fill="none" stroke="var(--bg)" strokeWidth="1.3" strokeLinecap="round">
        {/* Collarbones. */}
        <path d="M45 23 Q40 25 34 23 M55 23 Q60 25 66 23" opacity={fade(level, 2, 6)} />
        {/* Abdominal muscles. */}
        <path d="M50 49 V72 M43 53 Q46.5 51.5 50 53 Q53.5 51.5 57 53 M43 60 Q46.5 58.5 50 60 Q53.5 58.5 57 60 M43.5 67 Q46.5 65.5 50 67 Q53.5 65.5 56.5 67" opacity={abs} />
        <path d="M43 50 Q40.5 61 43.5 73 M57 50 Q59.5 61 56.5 73" opacity={abs * 0.8} />
        {/* Ribs show only when very lean. */}
        <path d={`M${50 - chest + 2} 48 l5 3 M${50 - chest + 3} 53 l5 3 M${50 + chest - 2} 48 l-5 3 M${50 + chest - 3} 53 l-5 3`} opacity={fade(level, 0, 2)} />
        {/* Hip lines. */}
        <path d={`M${50 - waist + 3} 78 Q44 84 46 89 M${50 + waist - 3} 78 Q56 84 54 89`} opacity={fade(level, 1, 4.5)} />
        {/* Folds at the sides, then under the belly. */}
        <path d={`M${50 - waist} 73 q7 5 13 3 M${50 + waist} 73 q-7 5 -13 3`} opacity={1 - fade(level, 3, 6)} />
        <path d={`M${50 - waist * 0.7} 80 Q50 ${84 + f * 7} ${50 + waist * 0.7} 80`} opacity={1 - fade(level, 4, 7)} />
        <ellipse cx="50" cy={75 + f * 3} rx={0.8 + f * 1.4} ry={1.6 - f * 0.6} />
      </g>
      <path fill="var(--muted)" d={`M${50 - chest - 1} 34 L40 22 H44 Q50 40 56 22 H60 L${50 + chest + 1} 34 L${50 + chest - 1} 50 Q50 54 ${50 - chest + 1} 50 Z`} />
      <path fill="var(--muted)" d={`M${50 - hip} 88 Q50 94 ${50 + hip} 88 V100 H${50 - hip} Z`} />
    </svg>
  )
}
