/** Dates are local calendar days as YYYY-MM-DD; arithmetic is done in UTC so DST cannot shift them. */
export function localDate(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
const ms = (date: string) => Date.parse(`${date}T00:00:00Z`)
export const dayNumber = (date: string) => Math.round(ms(date) / 86_400_000)
export const addDays = (date: string, n: number) => new Date(ms(date) + n * 86_400_000).toISOString().slice(0, 10)
