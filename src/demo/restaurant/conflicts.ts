import type { Employee, Shift } from './types'

export type ConflictKind = 'overlap' | 'role-mismatch' | 'coverage'

export interface ShiftConflict {
  shiftId: string
  conflictingShiftIds: string[]
  kind: ConflictKind
  message: string
}

const overlaps = (a: Shift, b: Shift): boolean => a.start_time < b.end_time && b.start_time < a.end_time

export function detectConflicts(shifts: Shift[], employees?: Employee[]): ShiftConflict[] {
  const byEmployee = new Map<string, Shift[]>()
  for (const shift of shifts) {
    const list = byEmployee.get(shift.group)
    if (list) list.push(shift)
    else byEmployee.set(shift.group, [shift])
  }

  const employeeById = new Map((employees ?? []).map((employee) => [employee.id, employee]))
  const conflicts: ShiftConflict[] = []

  for (const [employeeId, employeeShifts] of byEmployee) {
    for (const shift of employeeShifts) {
      const conflicting = employeeShifts.filter((other) => other.id !== shift.id && overlaps(shift, other))
      if (conflicting.length === 0) continue
      const name = employeeById.get(employeeId)?.name ?? employeeId
      conflicts.push({
        shiftId: shift.id,
        conflictingShiftIds: conflicting.map((other) => other.id),
        kind: 'overlap',
        message: `${name} is double-booked with ${conflicting.length} other shift(s)`,
      })
    }
  }

  return conflicts
}

export function conflictsByShiftId(conflicts: ShiftConflict[]): Record<string, ShiftConflict[]> {
  const result: Record<string, ShiftConflict[]> = {}
  for (const conflict of conflicts) {
    if (!result[conflict.shiftId]) result[conflict.shiftId] = []
    result[conflict.shiftId].push(conflict)
  }
  return result
}

export function isConflicting(shiftId: string, conflicts: ShiftConflict[]): boolean {
  return conflicts.some((conflict) => conflict.shiftId === shiftId)
}
