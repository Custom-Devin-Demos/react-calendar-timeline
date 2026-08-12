import { SUPPORTED_TIMEZONES, formatTimeInZone, shiftDurationHours, weeklyHoursByEmployee } from '../hours'
import type { Employee, Shift } from '../types'

const NY = 'America/New_York'
const TOKYO = 'Asia/Tokyo'

// Fixed epoch timestamps (no Date.now, no randomness).
const NY_MON_JUN15_0000 = 1781496000000 // 2026-06-15T04:00Z, Monday 00:00 EDT
const NY_JUN15_0900 = 1781528400000 // 2026-06-15T13:00Z
const NY_JUN15_1700 = 1781557200000 // 2026-06-15T21:00Z
const NY_JUN15_2300 = 1781578800000 // 2026-06-16T03:00Z (still Jun 15 in NY, Jun 16 in UTC)
const NY_JUN16_0100 = 1781586000000 // 2026-06-16T05:00Z

// DST spring forward: 2026-03-08 (2nd Sunday of March), 02:00 EST -> 03:00 EDT
const NY_MON_MAR2_0000 = 1772427600000 // 2026-03-02T05:00Z, week start
const NY_MAR8_0100_EST = 1772949600000 // 2026-03-08T06:00Z, wall clock 01:00
const NY_MAR8_0500_EDT = 1772960400000 // 2026-03-08T09:00Z, wall clock 05:00

// DST fall back: 2026-11-01, 02:00 EDT -> 01:00 EST
const NY_MON_OCT26_0000 = 1792987200000 // 2026-10-26T04:00Z, week start
const NY_NOV1_0000_EDT = 1793505600000 // 2026-11-01T04:00Z, wall clock 00:00
const NY_NOV1_0300_EST = 1793520000000 // 2026-11-01T08:00Z, wall clock 03:00

const TOKYO_MON_JUN15_0000 = 1781449200000 // 2026-06-14T15:00Z, Monday 00:00 JST
const TOKYO_JUN15_0900 = 1781481600000 // 2026-06-15T00:00Z
const TOKYO_JUN15_1700 = 1781510400000 // 2026-06-15T08:00Z

const employee = (id: string, maxWeeklyHours = 40): Employee => ({
  id,
  title: id,
  name: id,
  role: 'server',
  maxWeeklyHours,
})

const shift = (id: string, group: string, start: number, end: number): Shift => ({
  id,
  group,
  title: `${group} ${id}`,
  start_time: start,
  end_time: end,
  role: 'server',
})

const hoursFor = (employeeId: string, result: ReturnType<typeof weeklyHoursByEmployee>) => {
  const found = result.find((row) => row.employeeId === employeeId)
  if (!found) throw new Error(`no weekly hours for ${employeeId}`)
  return found
}

// Implementations may pre-seed every day of the week with 0; compare only days with hours.
const workedDays = (hoursByDay: Record<string, number>): Record<string, number> =>
  Object.fromEntries(Object.entries(hoursByDay).filter(([, hours]) => hours !== 0))

describe('SUPPORTED_TIMEZONES', () => {
  it('exposes usable IANA timezone ids', () => {
    expect(SUPPORTED_TIMEZONES.length).toBeGreaterThan(0)
    expect(SUPPORTED_TIMEZONES).toContain(NY)
    expect(SUPPORTED_TIMEZONES).toContain('UTC')
    for (const timezone of SUPPORTED_TIMEZONES) {
      expect(() => new Intl.DateTimeFormat('en-US', { timeZone: timezone })).not.toThrow()
    }
  })
})

describe('shiftDurationHours', () => {
  it('computes simple duration math', () => {
    expect(shiftDurationHours(shift('a', 'emp-1', NY_JUN15_0900, NY_JUN15_1700), NY)).toBe(8)
  })

  it('supports fractional durations', () => {
    expect(shiftDurationHours(shift('a', 'emp-1', NY_JUN15_0900, NY_JUN15_0900 + 5400000), NY)).toBe(1.5)
  })

  it('is zero for a zero-length shift', () => {
    expect(shiftDurationHours(shift('a', 'emp-1', NY_JUN15_0900, NY_JUN15_0900), NY)).toBe(0)
  })

  it('handles a shift spanning midnight in the selected timezone', () => {
    expect(shiftDurationHours(shift('a', 'emp-1', NY_JUN15_2300, NY_JUN16_0100), NY)).toBe(2)
  })

  it('is one hour shorter than wall clock across spring forward', () => {
    // 01:00 -> 05:00 wall clock in New York, but only 3 real hours elapse.
    expect(shiftDurationHours(shift('a', 'emp-1', NY_MAR8_0100_EST, NY_MAR8_0500_EDT), NY)).toBe(3)
  })

  it('is one hour longer than wall clock across fall back', () => {
    // 00:00 -> 03:00 wall clock in New York, but 4 real hours elapse.
    expect(shiftDurationHours(shift('a', 'emp-1', NY_NOV1_0000_EDT, NY_NOV1_0300_EST), NY)).toBe(4)
  })

  it('is timezone independent because it measures real elapsed time', () => {
    const dstShift = shift('a', 'emp-1', NY_MAR8_0100_EST, NY_MAR8_0500_EDT)
    expect(shiftDurationHours(dstShift, 'UTC')).toBe(shiftDurationHours(dstShift, NY))
    expect(shiftDurationHours(dstShift, TOKYO)).toBe(3)
  })
})

describe('weeklyHoursByEmployee', () => {
  it('returns a zeroed row per employee for no shifts', () => {
    const result = weeklyHoursByEmployee([], [employee('emp-1'), employee('emp-2')], NY_MON_JUN15_0000, NY)

    expect(result.map((row) => row.employeeId).sort()).toEqual(['emp-1', 'emp-2'])
    expect(hoursFor('emp-1', result)).toMatchObject({ totalHours: 0, overtimeHours: 0 })
    expect(workedDays(hoursFor('emp-1', result).hoursByDay)).toEqual({})
  })

  it('sums hours per employee and never mixes employees', () => {
    const employees = [employee('emp-1'), employee('emp-2')]
    const shifts = [
      shift('a', 'emp-1', NY_JUN15_0900, NY_JUN15_1700), // 8h
      shift('b', 'emp-1', NY_JUN15_0900 + 86400000, NY_JUN15_1700 + 86400000), // 8h next day
      shift('c', 'emp-2', NY_JUN15_0900, NY_JUN15_0900 + 4 * 3600000), // 4h
    ]

    const result = weeklyHoursByEmployee(shifts, employees, NY_MON_JUN15_0000, NY)

    expect(hoursFor('emp-1', result).totalHours).toBe(16)
    expect(hoursFor('emp-2', result).totalHours).toBe(4)
  })

  it('reports overtime only above maxWeeklyHours', () => {
    const employees = [employee('emp-1', 40), employee('emp-2', 20)]
    const dayMs = 86400000
    const shifts = [0, 1, 2, 3, 4, 5].map((day) =>
      shift(`s-${day}`, 'emp-1', NY_JUN15_0900 + day * dayMs, NY_JUN15_1700 + day * dayMs),
    ) // 6 x 8h = 48h
    shifts.push(shift('t-0', 'emp-2', NY_JUN15_0900, NY_JUN15_1700)) // 8h

    const result = weeklyHoursByEmployee(shifts, employees, NY_MON_JUN15_0000, NY)

    expect(hoursFor('emp-1', result).totalHours).toBe(48)
    expect(hoursFor('emp-1', result).overtimeHours).toBe(8)
    expect(hoursFor('emp-2', result).overtimeHours).toBe(0)
  })

  it('buckets shifts by wall-clock day in the selected timezone, splitting at midnight', () => {
    const employees = [employee('emp-1')]
    // 23:00 New York on Jun 15 is already 03:00 Jun 16 in UTC.
    const shifts = [shift('late', 'emp-1', NY_JUN15_2300, NY_JUN16_0100)]

    // In New York the shift straddles midnight, so each hour lands on the day it was worked.
    const inNewYork = hoursFor('emp-1', weeklyHoursByEmployee(shifts, employees, NY_MON_JUN15_0000, NY))
    expect(workedDays(inNewYork.hoursByDay)).toEqual({ '2026-06-15': 1, '2026-06-16': 1 })
    expect(inNewYork.totalHours).toBe(2)

    // In UTC the same instants are 03:00-05:00 on Jun 16, so both hours land on one day.
    const inUtc = hoursFor('emp-1', weeklyHoursByEmployee(shifts, employees, NY_MON_JUN15_0000, 'UTC'))
    expect(workedDays(inUtc.hoursByDay)).toEqual({ '2026-06-16': 2 })
    expect(inUtc.totalHours).toBe(2)
  })

  it('accumulates multiple shifts on the same wall-clock day', () => {
    const employees = [employee('emp-1')]
    const shifts = [
      shift('am', 'emp-1', NY_JUN15_0900, NY_JUN15_0900 + 3 * 3600000),
      shift('pm', 'emp-1', NY_JUN15_1700, NY_JUN15_1700 + 4 * 3600000),
    ]

    const result = hoursFor('emp-1', weeklyHoursByEmployee(shifts, employees, NY_MON_JUN15_0000, NY))
    expect(workedDays(result.hoursByDay)).toEqual({ '2026-06-15': 7 })
    expect(result.totalHours).toBe(7)
  })

  it('counts real elapsed hours across the spring-forward boundary', () => {
    const employees = [employee('emp-1')]
    const shifts = [shift('dst', 'emp-1', NY_MAR8_0100_EST, NY_MAR8_0500_EDT)]

    const result = hoursFor('emp-1', weeklyHoursByEmployee(shifts, employees, NY_MON_MAR2_0000, NY))
    expect(result.totalHours).toBe(3)
    expect(workedDays(result.hoursByDay)).toEqual({ '2026-03-08': 3 })
  })

  it('counts real elapsed hours across the fall-back boundary', () => {
    const employees = [employee('emp-1')]
    const shifts = [shift('dst', 'emp-1', NY_NOV1_0000_EDT, NY_NOV1_0300_EST)]

    const result = hoursFor('emp-1', weeklyHoursByEmployee(shifts, employees, NY_MON_OCT26_0000, NY))
    expect(result.totalHours).toBe(4)
    expect(workedDays(result.hoursByDay)).toEqual({ '2026-11-01': 4 })
  })

  it('excludes shifts outside the selected week', () => {
    const employees = [employee('emp-1')]
    const weekMs = 7 * 86400000
    const shifts = [
      shift('before', 'emp-1', NY_JUN15_0900 - weekMs, NY_JUN15_1700 - weekMs),
      shift('inside', 'emp-1', NY_JUN15_0900, NY_JUN15_1700),
      shift('after', 'emp-1', NY_JUN15_0900 + weekMs, NY_JUN15_1700 + weekMs),
    ]

    const result = hoursFor('emp-1', weeklyHoursByEmployee(shifts, employees, NY_MON_JUN15_0000, NY))
    expect(result.totalHours).toBe(8)
    expect(workedDays(result.hoursByDay)).toEqual({ '2026-06-15': 8 })
  })

  it('works in a non-US timezone', () => {
    const employees = [employee('emp-1')]
    const shifts = [shift('tokyo', 'emp-1', TOKYO_JUN15_0900, TOKYO_JUN15_1700)]

    const result = hoursFor('emp-1', weeklyHoursByEmployee(shifts, employees, TOKYO_MON_JUN15_0000, TOKYO))
    expect(result.totalHours).toBe(8)
    expect(workedDays(result.hoursByDay)).toEqual({ '2026-06-15': 8 })
  })
})

describe('formatTimeInZone', () => {
  it('formats the same instant differently per timezone', () => {
    const opts: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }

    expect(formatTimeInZone(NY_JUN15_0900, NY, opts)).toBe('09:00')
    expect(formatTimeInZone(NY_JUN15_0900, 'UTC', opts)).toBe('13:00')
    expect(formatTimeInZone(NY_JUN15_0900, TOKYO, opts)).toBe('22:00')
  })

  it('uses the timezone offset in effect at that instant (EST vs EDT)', () => {
    const opts: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }

    expect(formatTimeInZone(NY_MAR8_0100_EST, NY, opts)).toBe('01:00')
    expect(formatTimeInZone(NY_MAR8_0500_EDT, NY, opts)).toBe('05:00')
    expect(formatTimeInZone(NY_NOV1_0000_EDT, NY, opts)).toBe('00:00')
    expect(formatTimeInZone(NY_NOV1_0300_EST, NY, opts)).toBe('03:00')
  })

  it('returns a non-empty string with default options', () => {
    expect(formatTimeInZone(NY_JUN15_0900, NY)).toEqual(expect.stringMatching(/\d/))
  })
})
