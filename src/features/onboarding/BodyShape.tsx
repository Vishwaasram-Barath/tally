// A torso for each body fat range. The male figures are cropped from MacroFactor screenshots (personal use
// only); there was no female screenshot, so female-*.svg are Nibbledger's own drawings in the same style.
const PICTURES = import.meta.glob<string>('./bodyfat/*.{webp,svg}', { eager: true, query: '?inline', import: 'default' })
export const FAT_LEVELS: [label: string, middle: number][] = [
  ['3-4%', 3.5], ['5-7%', 6], ['8-12%', 10], ['13-17%', 15], ['18-23%', 20.5], ['24-29%', 26.5], ['30-34%', 32], ['35-39%', 37], ['40%+', 43],
]

/** The range a stored value stands for. */
export const fatRange = (value: number) => FAT_LEVELS.reduce((best, level) => (Math.abs(level[1] - value) < Math.abs(best[1] - value) ? level : best))[0]

export function BodyShape({ level, female }: { level: number; female?: boolean }) {
  return <img src={PICTURES[female ? `./bodyfat/female-${level}.svg` : `./bodyfat/${level}.webp`]} width="240" height="205" alt="" />
}
