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

const MS_PER_HOUR = 3600000

const zoned = (epochMs: number, timezone: string): Temporal.ZonedDateTime =>
  Temporal.Instant.fromEpochMilliseconds(epochMs).toZonedDateTimeISO(timezone)

const wallClockDay = (epochMs: number, timezone: string): string => zoned(epochMs, timezone).toPlainDate().toString()

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function shiftDurationHours(shift: Shift, timezone: string): number {
  return Math.max(0, shift.end_time - shift.start_time) / MS_PER_HOUR
}

export interface WeeklyHours {
  employeeId: string
  totalHours: number
  overtimeHours: number
  hoursByDay: Record<string, number>
}

export function weeklyHoursByEmployee(
  shifts: Shift[],
  employees: Employee[],
  weekStartMs: number,
  timezone: string,
): WeeklyHours[] {
  const weekEndMs = zoned(weekStartMs, timezone).add({ days: 7 }).epochMilliseconds

  return employees.map((employee) => {
    const employeeShifts = shifts.filter(
      (shift) => shift.group === employee.id && shift.start_time >= weekStartMs && shift.start_time < weekEndMs,
    )

    const hoursByDay: Record<string, number> = {}
    let totalHours = 0
    for (const shift of employeeShifts) {
      const hours = shiftDurationHours(shift, timezone)
      const day = wallClockDay(shift.start_time, timezone)
      hoursByDay[day] = (hoursByDay[day] ?? 0) + hours
      totalHours += hours
    }

    return {
      employeeId: employee.id,
      totalHours,
      overtimeHours: Math.max(0, totalHours - employee.maxWeeklyHours),
      hoursByDay,
    }
  })
}

export function formatTimeInZone(epochMs: number, timezone: string, opts?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: 'numeric',
    minute: '2-digit',
    ...opts,
  }).format(new Date(epochMs))
}
