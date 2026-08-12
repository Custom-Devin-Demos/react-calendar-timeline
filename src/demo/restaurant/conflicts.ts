import type { Employee, Shift } from './types'

export type ConflictKind = 'overlap' | 'role-mismatch' | 'coverage'

export interface ShiftConflict {
  shiftId: string
  conflictingShiftIds: string[]
  kind: ConflictKind
  message: string
}

function overlaps(a: Shift, b: Shift): boolean {
  return a.start_time < b.end_time && b.start_time < a.end_time
}

export function detectConflicts(shifts: Shift[], employees?: Employee[]): ShiftConflict[] {
  const conflicts: ShiftConflict[] = []
  const byEmployee = new Map<string, Shift[]>()
  for (const shift of shifts) {
    const list = byEmployee.get(shift.group) ?? []
    list.push(shift)
    byEmployee.set(shift.group, list)
  }

  for (const [employeeId, employeeShifts] of byEmployee) {
    const sorted = [...employeeShifts].sort((a, b) => a.start_time - b.start_time)
    for (const shift of sorted) {
      const others = sorted.filter((other) => other.id !== shift.id && overlaps(shift, other))
      if (others.length > 0) {
        conflicts.push({
          shiftId: shift.id,
          conflictingShiftIds: others.map((other) => other.id),
          kind: 'overlap',
          message: `Overlaps ${others.length} other shift${others.length > 1 ? 's' : ''} for this employee`,
        })
      }
    }

    const employee = employees?.find((candidate) => candidate.id === employeeId)
    if (employee) {
      for (const shift of sorted) {
        if (shift.role !== employee.role) {
          conflicts.push({
            shiftId: shift.id,
            conflictingShiftIds: [],
            kind: 'role-mismatch',
            message: `${employee.name} is a ${employee.role} but this is a ${shift.role} shift`,
          })
        }
      }
    }
  }

  return conflicts
}

export function conflictsByShiftId(conflicts: ShiftConflict[]): Record<string, ShiftConflict[]> {
  const map: Record<string, ShiftConflict[]> = {}
  for (const conflict of conflicts) {
    const list = map[conflict.shiftId] ?? []
    list.push(conflict)
    map[conflict.shiftId] = list
  }
  return map
}

export function isConflicting(shiftId: string, conflicts: ShiftConflict[]): boolean {
  return conflicts.some((conflict) => conflict.shiftId === shiftId)
}
