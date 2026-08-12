import { faker } from '@faker-js/faker'
import { Temporal } from '@js-temporal/polyfill'
import type { Employee, Shift, ShiftRole } from './types'

const SEED = 20240415
const MS_PER_MINUTE = 60_000
const MS_PER_HOUR = 60 * MS_PER_MINUTE
const SNAP_MINUTES = 15

/** Roles staffed by the demo restaurant, in the order employees are generated. */
const ROLE_ROTATION: ShiftRole[] = ['manager', 'server', 'cook', 'bartender', 'server', 'host', 'cook', 'dishwasher']

const MAX_WEEKLY_HOURS: Record<ShiftRole, number> = {
  manager: 45,
  server: 32,
  cook: 40,
  bartender: 30,
  host: 24,
  dishwasher: 32,
}

interface ShiftTemplate {
  label: string
  /** Local start hour (may include a fractional quarter hour). */
  startHour: number
  /** Length in hours, always a multiple of 15 minutes. */
  hours: number
  roles: ShiftRole[]
  /** ISO weekdays (1 = Monday) this template applies to. */
  days: number[]
}

const WEEKDAYS = [1, 2, 3, 4, 5]
const WEEKEND = [6, 7]
const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7]

const SHIFT_TEMPLATES: ShiftTemplate[] = [
  { label: 'Opener', startHour: 7, hours: 6, roles: ['manager', 'cook', 'host'], days: ALL_DAYS },
  { label: 'Lunch', startHour: 10.5, hours: 5.5, roles: ['server', 'cook', 'bartender'], days: WEEKDAYS },
  { label: 'Brunch', startHour: 9, hours: 5, roles: ['server', 'cook', 'host', 'bartender'], days: WEEKEND },
  { label: 'Mid', startHour: 12, hours: 7, roles: ['server', 'dishwasher'], days: ALL_DAYS },
  { label: 'Dinner rush', startHour: 16.5, hours: 6.5, roles: ['server', 'cook', 'bartender', 'host'], days: ALL_DAYS },
  { label: 'Closer', startHour: 18, hours: 8, roles: ['manager', 'cook', 'dishwasher', 'server'], days: ALL_DAYS },
]

function zoned(epochMs: number, timezone: string): Temporal.ZonedDateTime {
  return Temporal.Instant.fromEpochMilliseconds(epochMs).toZonedDateTimeISO(timezone)
}

function snapMs(epochMs: number): number {
  const snap = SNAP_MINUTES * MS_PER_MINUTE
  return Math.round(epochMs / snap) * snap
}

function isBusy(shifts: Shift[], employeeId: string, startMs: number, endMs: number): boolean {
  return shifts.some((shift) => shift.group === employeeId && shift.start_time < endMs && shift.end_time > startMs)
}

/** Monday 00:00 (wall clock) of the week containing `reference`, as epoch milliseconds. */
export function startOfWeekMs(reference?: number, timezone: string = Temporal.Now.timeZoneId()): number {
  const now = reference ?? Date.now()
  const day = zoned(now, timezone).startOfDay()
  return day.subtract({ days: day.dayOfWeek - 1 }).epochMilliseconds
}

export function generateEmployees(count = 7): Employee[] {
  faker.seed(SEED)
  const employees: Employee[] = []
  const total = Math.max(0, Math.min(count, ROLE_ROTATION.length))

  for (let index = 0; index < total; index += 1) {
    const role = ROLE_ROTATION[index]
    const name = faker.person.fullName()
    employees.push({
      id: `emp-${index + 1}`,
      title: name,
      name,
      role,
      maxWeeklyHours: MAX_WEEKLY_HOURS[role],
    })
  }

  return employees
}

/**
 * Builds a realistic week of shifts starting at `weekStartMs` (expected to be Monday 00:00 local
 * time, as returned by `startOfWeekMs`). Shift boundaries are snapped to 15-minute increments.
 */
export function generateShifts(
  employees: Employee[],
  weekStartMs: number,
  timezone: string = Temporal.Now.timeZoneId(),
): Shift[] {
  if (!employees || employees.length === 0) return []
  faker.seed(SEED + 1)

  const weekStart = zoned(weekStartMs, timezone)
  const shifts: Shift[] = []
  let sequence = 0

  const nextId = (): string => {
    sequence += 1
    return `shift-${sequence}`
  }

  const push = (employee: Employee, role: ShiftRole, label: string, startMs: number, hours: number): void => {
    const start = snapMs(startMs)
    const end = snapMs(start + hours * MS_PER_HOUR)
    shifts.push({
      id: nextId(),
      group: employee.id,
      title: `${label} · ${role}`,
      start_time: start,
      end_time: end,
      role,
    })
  }

  for (let dayOffset = 0; dayOffset < 7; dayOffset += 1) {
    const dayStart = weekStart.add({ days: dayOffset })
    const isoDay = dayStart.dayOfWeek

    for (const template of SHIFT_TEMPLATES) {
      if (!template.days.includes(isoDay)) continue

      for (const role of template.roles) {
        const candidates = employees.filter((employee) => employee.role === role)
        if (candidates.length === 0) continue

        // Small, deterministic jitter keeps the schedule from looking synthetic while staying
        // snapped to quarter hours and inside the 4-9h range.
        const startJitter = faker.number.int({ min: -2, max: 2 }) * SNAP_MINUTES * MS_PER_MINUTE
        const hourJitter = faker.number.int({ min: -2, max: 4 }) * (SNAP_MINUTES / 60)
        const hours = Math.min(9, Math.max(4, template.hours + hourJitter))
        const start = snapMs(dayStart.epochMilliseconds + template.startHour * MS_PER_HOUR + startJitter)
        const end = snapMs(start + hours * MS_PER_HOUR)

        // Rotate through the eligible staff, skipping anyone already working during this window so
        // the only conflicts in the seed data are the intentional ones added below.
        const offset = (dayOffset + shifts.length) % candidates.length
        const employee = candidates
          .map((_, index) => candidates[(offset + index) % candidates.length])
          .find((candidate) => !isBusy(shifts, candidate.id, start, end))
        if (!employee) continue

        push(employee, role, template.label, start, hours)
      }
    }
  }

  addIntentionalConflicts(employees, weekStart, shifts, push)

  return shifts.sort((a, b) => a.start_time - b.start_time || a.id.localeCompare(b.id))
}

/**
 * Guarantees the demo shows conflicts immediately: one double-booked opener/lunch pair, one
 * three-way overlap, and one cross-role cover shift.
 */
function addIntentionalConflicts(
  employees: Employee[],
  weekStart: Temporal.ZonedDateTime,
  shifts: Shift[],
  push: (employee: Employee, role: ShiftRole, label: string, startMs: number, hours: number) => void,
): void {
  const servers = employees.filter((employee) => employee.role === 'server')
  const cooks = employees.filter((employee) => employee.role === 'cook')

  if (servers.length > 0) {
    const server = servers[0]
    const tuesday = weekStart.add({ days: 1 }).epochMilliseconds
    push(server, 'server', 'Double-booked lunch', tuesday + 11 * MS_PER_HOUR, 5)
    push(server, 'server', 'Double-booked dinner', tuesday + 14.5 * MS_PER_HOUR, 6)
  }

  if (servers.length > 1) {
    const server = servers[1]
    const thursday = weekStart.add({ days: 3 }).epochMilliseconds
    push(server, 'server', 'Triple-booked mid', thursday + 12 * MS_PER_HOUR, 6)
    push(server, 'server', 'Triple-booked patio', thursday + 13 * MS_PER_HOUR, 5)
    push(server, 'server', 'Triple-booked bar back', thursday + 14 * MS_PER_HOUR, 4)
  }

  if (cooks.length > 0) {
    // Deliberate role mismatch: a cook covering a bartender shift.
    const saturday = weekStart.add({ days: 5 }).epochMilliseconds
    push(cooks[0], 'bartender', 'Cover (bartender)', saturday + 17 * MS_PER_HOUR, 6)
  }

  // Late closer crossing midnight into the next day, kept as a plain (non-conflicting) shift.
  if (shifts.length > 0 && cooks.length > 0) {
    const sunday = weekStart.add({ days: 6 }).epochMilliseconds
    push(cooks[cooks.length - 1], 'cook', 'Overnight prep', sunday + 21 * MS_PER_HOUR, 8)
  }
}

export function generateSchedule(opts?: { employeeCount?: number; weekStartMs?: number; timezone?: string }): {
  employees: Employee[]
  shifts: Shift[]
  weekStartMs: number
} {
  const timezone = opts?.timezone ?? Temporal.Now.timeZoneId()
  const weekStartMs = opts?.weekStartMs ?? startOfWeekMs(undefined, timezone)
  const employees = generateEmployees(opts?.employeeCount)
  const shifts = generateShifts(employees, weekStartMs, timezone)
  return { employees, shifts, weekStartMs }
}
