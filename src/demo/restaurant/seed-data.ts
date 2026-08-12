import { Temporal } from '@js-temporal/polyfill'

import type { Employee, Shift, ShiftRole } from './types'

const NAMES = [
  'Ava Martinez',
  'Ben Okafor',
  'Chloe Nguyen',
  'Diego Rossi',
  'Elena Petrova',
  'Farid Haddad',
  'Grace Kim',
  'Hugo Silva',
  'Isabel Duarte',
  'Jonas Weber',
]

const ROLES: ShiftRole[] = ['server', 'cook', 'bartender', 'host', 'dishwasher', 'manager']

export function generateEmployees(count = 8): Employee[] {
  const employees: Employee[] = []
  for (let i = 0; i < count; i++) {
    const role = ROLES[i % ROLES.length]
    const name = NAMES[i % NAMES.length]
    employees.push({
      id: `emp-${i + 1}`,
      title: name,
      name,
      role,
      maxWeeklyHours: 40,
    })
  }
  return employees
}

export function startOfWeekMs(reference: number = Date.now(), timezone = 'America/Los_Angeles'): number {
  const zoned = Temporal.Instant.fromEpochMilliseconds(reference).toZonedDateTimeISO(timezone)
  const monday = zoned.subtract({ days: zoned.dayOfWeek - 1 }).startOfDay()
  return monday.epochMilliseconds
}

/** Deterministic shift patterns per day: [startHour, durationHours] */
const PATTERNS: Array<[number, number]> = [
  [8, 8],
  [10, 6],
  [16, 8],
  [11, 5],
  [17, 6],
  [9, 8],
]

export function generateShifts(employees: Employee[], weekStartMs: number): Shift[] {
  const shifts: Shift[] = []
  const hour = 60 * 60 * 1000
  const day = 24 * hour

  employees.forEach((employee, employeeIndex) => {
    for (let dayIndex = 0; dayIndex < 5; dayIndex++) {
      const pattern = PATTERNS[(employeeIndex + dayIndex) % PATTERNS.length]
      const start = weekStartMs + dayIndex * day + pattern[0] * hour
      const end = start + pattern[1] * hour
      shifts.push({
        id: `shift-${employee.id}-${dayIndex}`,
        group: employee.id,
        title: `${employee.role} (${pattern[1]}h)`,
        start_time: start,
        end_time: end,
        role: employee.role,
      })
    }
  })

  return shifts
}

export function generateSchedule(opts: { employeeCount?: number; weekStartMs?: number } = {}): {
  employees: Employee[]
  shifts: Shift[]
  weekStartMs: number
} {
  const employees = generateEmployees(opts.employeeCount)
  const weekStartMs = opts.weekStartMs ?? startOfWeekMs()
  return { employees, shifts: generateShifts(employees, weekStartMs), weekStartMs }
}
