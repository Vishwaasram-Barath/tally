// When a reminder is due. No imports, so that the app's tests can check it too.

/** The date and the minutes since midnight on a clock in this time zone. */
export function localNow(timezone: string, now: Date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map((p) => [p.type, p.value]))
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) }
}

/** From the chosen time for two hours, once a day. A late server does not wake anyone at night. */
export function isTime(at: string | null, minutes: number, lastSent: string | undefined, today: string) {
  if (!at || lastSent === today) return false
  const from = Number(at.slice(0, 2)) * 60 + Number(at.slice(3))
  return minutes >= from && minutes < from + 120
}

/** The same rule as the app's checkinDue. `day` is 0 for Monday. */
export function checkinIsDue(day: number, last: string | undefined, firstProgram: string | undefined, today: string) {
  const date = new Date(`${today}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() - (((date.getUTCDay() + 6) % 7 - day + 7) % 7))
  const lastDay = date.toISOString().slice(0, 10)
  return !!firstProgram && firstProgram < lastDay && (last ?? '') < lastDay
}
