import { describe, expect, it } from 'vitest'
import { checkinIsDue, isTime, localNow } from '../supabase/functions/remind/due'
import { checkinDue, checkinSettings } from '../src/lib/checkin'
import { addDays } from '../src/lib/nutrition/dates'

describe('reminders', () => {
  it('reads the clock where the device is', () => {
    const now = new Date('2027-01-01T20:10:00Z')
    expect(localNow('Asia/Kolkata', now)).toEqual({ date: '2027-01-02', minutes: 100 })
    expect(localNow('Europe/London', now)).toEqual({ date: '2027-01-01', minutes: 1210 })
  })

  it('sends once a day, from the chosen time for two hours', () => {
    const at = (minutes: number, last?: string) => isTime('08:00', minutes, last, '2027-01-02')
    expect([at(479), at(480), at(599), at(600), at(480, '2027-01-02'), at(480, '2027-01-01')]).toEqual([false, true, true, false, false, true])
    expect(isTime(null, 480, undefined, '2027-01-02')).toBe(false)
  })

  it('agrees with the app about when a check-in is waiting', () => {
    const programs = [{ effective_date: '2027-01-01' }] as Parameters<typeof checkinDue>[1]
    for (let day = 0; day < 7; day++) {
      for (const last of [undefined, '2027-01-04', '2027-01-11']) {
        for (let today = '2027-01-01'; today < '2027-01-20'; today = addDays(today, 1)) {
          const app = checkinDue({ ...checkinSettings({ preferences: [] }), day, last }, programs, today).due
          expect(checkinIsDue(day, last, '2027-01-01', today), `${day} ${last} ${today}`).toBe(app)
        }
      }
    }
  })
})
