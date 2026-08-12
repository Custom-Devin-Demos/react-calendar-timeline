import { Temporal } from '@js-temporal/polyfill'
import type { Employee, Shift, ShiftRole } from './types'

export type ConflictKind = 'overlap' | 'role-mismatch' | 'coverage'

export interface ShiftConflict {
  shiftId: string
  conflictingShiftIds: string[]
  kind: ConflictKind
  message: string
}

export interface DetectConflictsOptions {
  /** IANA timezone used only to format times inside conflict messages. Defaults to UTC. */
  timezone?: string
  /**
   * Opt-in coverage checking. When provided, every service window listed here is checked for
   * at least one shift of each required role, and gaps are reported as `coverage` conflicts.
   */
  coverage?: CoverageRequirement[]
}

export interface CoverageRequirement {
  /** Roles that must be staffed for the whole window. */
  roles: ShiftRole[]
  /** Start of the service window, epoch ms. */
  startMs: number
  /** End of the service window, epoch ms (exclusive). */
  endMs: number
  /** Optional human-readable label, e.g. `Friday dinner service`. */
  label?: string
}

const MS_PER_MINUTE = 60_000

/** Normalized, valid interval for a shift. Zero/negative-length shifts have no interval. */
interface Interval {
  shift: Shift
  start: number
  end: number
}

function toInterval(shift: Shift): Interval | null {
  const start = shift.start_time
  const end = shift.end_time
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null
  // A zero- or negative-length shift covers no time, so it can never overlap anything.
  if (end <= start) return null
  return { shift, start, end }
}

function formatRange(startMs: number, endMs: number, timezone: string): string {
  return `${formatMoment(startMs, timezone)} – ${formatMoment(endMs, timezone)}`
}

function formatMoment(epochMs: number, timezone: string): string {
  const zoned = Temporal.Instant.fromEpochMilliseconds(epochMs).toZonedDateTimeISO(timezone)
  const weekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][zoned.dayOfWeek - 1]
  const hour12 = zoned.hour % 12 === 0 ? 12 : zoned.hour % 12
  const minute = String(zoned.minute).padStart(2, '0')
  const suffix = zoned.hour < 12 ? 'AM' : 'PM'
  return `${weekday} ${hour12}:${minute} ${suffix}`
}

function employeeLabel(employee: Employee | undefined, employeeId: string): string {
  return employee?.name ?? employee?.title ?? employeeId
}

function overlapMinutes(a: Interval, b: Interval): number {
  return Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start)) / MS_PER_MINUTE
}

/**
 * Detects scheduling conflicts.
 *
 * - `overlap`: two shifts assigned to the same employee whose `[start_time, end_time)` intervals
 *   intersect. Touching endpoints (one shift ending exactly when another starts) are not a conflict.
 * - `role-mismatch`: a shift whose role differs from the assigned employee's role (requires
 *   `employees`).
 * - `coverage`: a required role is unstaffed during a service window (requires
 *   `options.coverage`).
 *
 * Overlap detection sorts shifts per employee and sweeps, so it is O(n log n) overall rather than
 * comparing every shift against every other shift.
 */
export function detectConflicts(
  shifts: Shift[],
  employees?: Employee[],
  options?: DetectConflictsOptions,
): ShiftConflict[] {
  if (!shifts || shifts.length === 0) return []

  const timezone = options?.timezone ?? 'UTC'
  const employeesById = new Map<string, Employee>()
  for (const employee of employees ?? []) employeesById.set(employee.id, employee)

  const conflicts: ShiftConflict[] = []
  conflicts.push(...detectOverlaps(shifts, employeesById, timezone))
  if (employees && employees.length > 0) conflicts.push(...detectRoleMismatches(shifts, employeesById))
  if (options?.coverage && options.coverage.length > 0) {
    conflicts.push(...detectCoverageGaps(shifts, options.coverage, timezone))
  }
  return conflicts
}

function detectOverlaps(shifts: Shift[], employeesById: Map<string, Employee>, timezone: string): ShiftConflict[] {
  const byEmployee = new Map<string, Interval[]>()
  for (const shift of shifts) {
    const interval = toInterval(shift)
    if (!interval) continue
    const employeeId = String(shift.group)
    const bucket = byEmployee.get(employeeId)
    if (bucket) bucket.push(interval)
    else byEmployee.set(employeeId, [interval])
  }

  const conflicts: ShiftConflict[] = []

  for (const [employeeId, intervals] of byEmployee) {
    if (intervals.length < 2) continue
    intervals.sort((a, b) => a.start - b.start || a.end - b.end)

    const partners = new Map<string, Set<string>>()
    // Active intervals, kept sorted by end time so expired ones can be dropped from the front.
    let active: Interval[] = []

    for (const current of intervals) {
      if (active.length > 0) {
        active = active.filter((candidate) => candidate.end > current.start)
      }
      for (const other of active) {
        addPartner(partners, current.shift.id, other.shift.id)
        addPartner(partners, other.shift.id, current.shift.id)
      }
      active.push(current)
      active.sort((a, b) => a.end - b.end)
    }

    if (partners.size === 0) continue

    const byId = new Map<string, Interval>()
    for (const interval of intervals) byId.set(interval.shift.id, interval)
    const employee = employeesById.get(employeeId)
    const name = employeeLabel(employee, employeeId)

    for (const interval of intervals) {
      const partnerIds = partners.get(interval.shift.id)
      if (!partnerIds || partnerIds.size === 0) continue
      const conflictingShiftIds = [...partnerIds]
      const worst = conflictingShiftIds
        .map((id) => byId.get(id))
        .filter((candidate): candidate is Interval => Boolean(candidate))
        .reduce<Interval | null>(
          (best, candidate) =>
            best === null || overlapMinutes(interval, candidate) > overlapMinutes(interval, best) ? candidate : best,
          null,
        )
      const minutes = worst ? Math.round(overlapMinutes(interval, worst)) : 0
      const others = conflictingShiftIds.length === 1 ? 'another shift' : `${conflictingShiftIds.length} other shifts`
      conflicts.push({
        shiftId: interval.shift.id,
        conflictingShiftIds,
        kind: 'overlap',
        message:
          `${name} is double-booked: ${interval.shift.title} (${formatRange(interval.start, interval.end, timezone)}) ` +
          `overlaps ${others}${minutes > 0 ? ` by up to ${formatMinutes(minutes)}` : ''}.`,
      })
    }
  }

  return conflicts
}

function detectRoleMismatches(shifts: Shift[], employeesById: Map<string, Employee>): ShiftConflict[] {
  const conflicts: ShiftConflict[] = []
  for (const shift of shifts) {
    const employee = employeesById.get(String(shift.group))
    if (!employee) continue
    if (employee.role === shift.role) continue
    conflicts.push({
      shiftId: shift.id,
      conflictingShiftIds: [],
      kind: 'role-mismatch',
      message: `${employeeLabel(employee, employee.id)} is a ${employee.role} but is scheduled on a ${shift.role} shift.`,
    })
  }
  return conflicts
}

/**
 * Reports a `coverage` conflict for every required role that is not continuously staffed across a
 * service window. The conflict is attributed to the first shift of that role inside the window (or
 * to no shift at all, with an empty `shiftId`, when the role is entirely unstaffed).
 */
export function detectCoverageGaps(
  shifts: Shift[],
  requirements: CoverageRequirement[],
  timezone = 'UTC',
): ShiftConflict[] {
  if (!requirements || requirements.length === 0) return []
  const intervals = shifts.map(toInterval).filter((interval): interval is Interval => interval !== null)
  const conflicts: ShiftConflict[] = []

  for (const requirement of requirements) {
    if (requirement.endMs <= requirement.startMs) continue
    const label = requirement.label ?? `service ${formatRange(requirement.startMs, requirement.endMs, timezone)}`

    for (const role of requirement.roles) {
      const relevant = intervals
        .filter(
          (interval) =>
            interval.shift.role === role && interval.end > requirement.startMs && interval.start < requirement.endMs,
        )
        .sort((a, b) => a.start - b.start)

      let covered = requirement.startMs
      for (const interval of relevant) {
        if (interval.start > covered) break
        covered = Math.max(covered, interval.end)
        if (covered >= requirement.endMs) break
      }
      if (covered >= requirement.endMs) continue

      const gapEnd = relevant.find((interval) => interval.start > covered)?.start ?? requirement.endMs
      conflicts.push({
        shiftId: relevant[0]?.shift.id ?? '',
        conflictingShiftIds: relevant.map((interval) => interval.shift.id),
        kind: 'coverage',
        message: `No ${role} scheduled for ${formatRange(covered, gapEnd, timezone)} during ${label}.`,
      })
    }
  }

  return conflicts
}

export function conflictsByShiftId(conflicts: ShiftConflict[]): Record<string, ShiftConflict[]> {
  const result: Record<string, ShiftConflict[]> = {}
  for (const conflict of conflicts ?? []) {
    const bucket = result[conflict.shiftId]
    if (bucket) bucket.push(conflict)
    else result[conflict.shiftId] = [conflict]
  }
  return result
}

export function isConflicting(shiftId: string, conflicts: ShiftConflict[]): boolean {
  return (conflicts ?? []).some((conflict) => conflict.shiftId === shiftId)
}

function addPartner(partners: Map<string, Set<string>>, shiftId: string, partnerId: string): void {
  const existing = partners.get(shiftId)
  if (existing) existing.add(partnerId)
  else partners.set(shiftId, new Set([partnerId]))
}

function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`
}
