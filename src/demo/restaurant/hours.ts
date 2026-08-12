import { Temporal } from '@js-temporal/polyfill'
import type { Employee, Shift } from './types'

export const SUPPORTED_TIMEZONES: string[] = [
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'UTC',
  'Europe/London',
  'Asia/Tokyo',
]

export const DEFAULT_MAX_WEEKLY_HOURS = 40

const MS_PER_HOUR = 3600000

export interface WeeklyHours {
  employeeId: string
  totalHours: number
  overtimeHours: number
  hoursByDay: Record<string, number>
}

function zoned(epochMs: number, timezone: string): Temporal.ZonedDateTime {
  return Temporal.Instant.fromEpochMilliseconds(epochMs).toZonedDateTimeISO(timezone)
}

function round2(hours: number): number {
  return Math.round(hours * 100) / 100
}

/**
 * Real elapsed hours of a shift, measured from epoch milliseconds, so DST
 * transitions are handled: a 9am-5pm shift over spring-forward is 7h, over
 * fall-back is 9h.
 */
export function shiftDurationHours(shift: Shift, timezone: string): number {
  const start = zoned(shift.start_time, timezone)
  const end = zoned(shift.end_time, timezone)
  return round2(start.until(end, { largestUnit: 'hour' }).total({ unit: 'hour' }))
}

/** Monday 00:00 wall-clock in `timezone` for the week containing `weekStartMs`. */
function weekWindow(weekStartMs: number, timezone: string): { start: Temporal.ZonedDateTime; end: Temporal.ZonedDateTime } {
  const reference = zoned(weekStartMs, timezone).startOfDay()
  // Temporal dayOfWeek: 1 = Monday ... 7 = Sunday
  const start = reference.subtract({ days: reference.dayOfWeek - 1 }).startOfDay()
  const end = start.add({ days: 7 }).startOfDay()
  return { start, end }
}

/**
 * Per-employee scheduled hours for the Mon-Sun week containing `weekStartMs`.
 *
 * Shifts are clamped to the week window and split at wall-clock day boundaries
 * in `timezone`, so a shift crossing midnight (or the week boundary) has each
 * portion counted against the day it actually falls in. Hours per segment are
 * real elapsed time from epoch ms, so DST transitions are accounted for.
 * `overtimeHours` is hours above the employee's `maxWeeklyHours` (default 40).
 */
export function weeklyHoursByEmployee(
  shifts: Shift[],
  employees: Employee[],
  weekStartMs: number,
  timezone: string,
): WeeklyHours[] {
  const { start, end } = weekWindow(weekStartMs, timezone)
  const windowStartMs = start.epochMilliseconds
  const windowEndMs = end.epochMilliseconds

  const byEmployee = new Map<string, Record<string, number>>()
  for (const employee of employees) {
    byEmployee.set(employee.id, {})
  }

  for (const shift of shifts) {
    const hoursByDay = byEmployee.get(shift.group)
    if (!hoursByDay) continue

    let cursorMs = Math.max(shift.start_time, windowStartMs)
    const shiftEndMs = Math.min(shift.end_time, windowEndMs)

    while (cursorMs < shiftEndMs) {
      const dayStart = zoned(cursorMs, timezone).startOfDay()
      const nextDayStartMs = dayStart.add({ days: 1 }).startOfDay().epochMilliseconds
      const segmentEndMs = Math.min(shiftEndMs, nextDayStartMs)
      const dayKey = dayStart.toPlainDate().toString()
      hoursByDay[dayKey] = (hoursByDay[dayKey] ?? 0) + (segmentEndMs - cursorMs) / MS_PER_HOUR
      cursorMs = segmentEndMs
    }
  }

  return employees.map(employee => {
    const rawByDay = byEmployee.get(employee.id) ?? {}
    const hoursByDay: Record<string, number> = {}
    let totalHours = 0
    for (const [day, hours] of Object.entries(rawByDay)) {
      hoursByDay[day] = round2(hours)
      totalHours += hours
    }
    const maxWeeklyHours = employee.maxWeeklyHours ?? DEFAULT_MAX_WEEKLY_HOURS
    return {
      employeeId: employee.id,
      totalHours: round2(totalHours),
      overtimeHours: round2(Math.max(0, totalHours - maxWeeklyHours)),
      hoursByDay,
    }
  })
}

export function formatTimeInZone(epochMs: number, timezone: string, opts?: Intl.DateTimeFormatOptions): string {
  const options: Intl.DateTimeFormatOptions = opts ?? { hour: 'numeric', minute: '2-digit' }
  return new Intl.DateTimeFormat('en-US', { timeZone: timezone, ...options }).format(new Date(epochMs))
}

/** Mon-Sun day keys (`YYYY-MM-DD`) of the week containing `weekStartMs`, in `timezone`. */
export function weekDayKeys(weekStartMs: number, timezone: string): string[] {
  const { start } = weekWindow(weekStartMs, timezone)
  return Array.from({ length: 7 }, (_, i) => start.add({ days: i }).toPlainDate().toString())
}
