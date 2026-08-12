import { conflictsByShiftId, detectConflicts, isConflicting } from '../conflicts'
import type { Employee, Shift } from '../types'

const HOUR = 3600000
// 2026-06-15T13:00:00Z (Monday)
const BASE = 1781528400000

const employee = (id: string, overrides: Partial<Employee> = {}): Employee => ({
  id,
  title: id,
  name: id,
  role: 'server',
  maxWeeklyHours: 40,
  ...overrides,
})

const shift = (id: string, group: string, startHour: number, endHour: number): Shift => ({
  id,
  group,
  title: `${group} ${id}`,
  start_time: BASE + startHour * HOUR,
  end_time: BASE + endHour * HOUR,
  role: 'server',
})

const employees: Employee[] = [employee('emp-1'), employee('emp-2')]

const overlapIdsFor = (shiftId: string, shifts: Shift[]): string[] => {
  const conflicts = detectConflicts(shifts, employees).filter((c) => c.shiftId === shiftId && c.kind === 'overlap')
  return [...new Set(conflicts.flatMap((c) => c.conflictingShiftIds))].sort()
}

const overlapConflicts = (shifts: Shift[], list = employees) =>
  detectConflicts(shifts, list).filter((c) => c.kind === 'overlap')

const conflictedIds = (shifts: Shift[], list = employees): string[] =>
  [...new Set(overlapConflicts(shifts, list).map((c) => c.shiftId))].sort()

describe('detectConflicts', () => {
  it('returns no conflicts for empty input', () => {
    expect(overlapConflicts([])).toEqual([])
    expect(detectConflicts([])).toEqual([])
  })

  it('returns no conflicts for a single shift', () => {
    expect(overlapConflicts([shift('a', 'emp-1', 0, 8)])).toEqual([])
  })

  it('flags both sides of an overlap for the same employee', () => {
    const shifts = [shift('a', 'emp-1', 0, 8), shift('b', 'emp-1', 4, 12)]
    expect(conflictedIds(shifts)).toEqual(['a', 'b'])
    expect(overlapIdsFor('a', shifts)).toEqual(['b'])
    expect(overlapIdsFor('b', shifts)).toEqual(['a'])
    expect(overlapConflicts(shifts).every((c) => typeof c.message === 'string' && c.message.length > 0)).toBe(true)
  })

  it('flags a shift fully contained inside another shift', () => {
    const shifts = [shift('outer', 'emp-1', 0, 10), shift('inner', 'emp-1', 2, 4)]
    expect(overlapIdsFor('outer', shifts)).toEqual(['inner'])
    expect(overlapIdsFor('inner', shifts)).toEqual(['outer'])
  })

  it('does not flag abutting shifts where end === start', () => {
    const shifts = [shift('a', 'emp-1', 0, 8), shift('b', 'emp-1', 8, 16)]
    expect(overlapConflicts(shifts)).toEqual([])
  })

  it('does not flag shifts that are strictly separated', () => {
    const shifts = [shift('a', 'emp-1', 0, 4), shift('b', 'emp-1', 6, 10)]
    expect(overlapConflicts(shifts)).toEqual([])
  })

  it('never conflicts shifts belonging to different employees', () => {
    const shifts = [shift('a', 'emp-1', 0, 8), shift('b', 'emp-2', 0, 8), shift('c', 'emp-2', 1, 2)]
    expect(conflictedIds(shifts)).toEqual(['b', 'c'])
    expect(overlapIdsFor('b', shifts)).toEqual(['c'])
    expect(overlapIdsFor('c', shifts)).toEqual(['b'])
    expect(isConflicting('a', overlapConflicts(shifts))).toBe(false)
  })

  it('reports every peer for three mutually overlapping shifts', () => {
    const shifts = [shift('a', 'emp-1', 0, 6), shift('b', 'emp-1', 1, 7), shift('c', 'emp-1', 2, 8)]
    expect(conflictedIds(shifts)).toEqual(['a', 'b', 'c'])
    expect(overlapIdsFor('a', shifts)).toEqual(['b', 'c'])
    expect(overlapIdsFor('b', shifts)).toEqual(['a', 'c'])
    expect(overlapIdsFor('c', shifts)).toEqual(['a', 'b'])
  })

  it('does not flag zero-length shifts at a boundary or duplicated at one instant', () => {
    const atBoundary = [shift('a', 'emp-1', 0, 8), shift('zero', 'emp-1', 8, 8)]
    expect(overlapConflicts(atBoundary)).toEqual([])

    const twoZero = [shift('zero-1', 'emp-1', 3, 3), shift('zero-2', 'emp-1', 3, 3)]
    expect(overlapConflicts(twoZero)).toEqual([])
  })

  it('works without the optional employees argument', () => {
    const shifts = [shift('a', 'emp-1', 0, 8), shift('b', 'emp-1', 4, 12)]
    expect([...new Set(detectConflicts(shifts).map((c) => c.shiftId))].sort()).toEqual(['a', 'b'])
  })
})

describe('conflictsByShiftId', () => {
  it('groups conflicts by shift id and is empty for no conflicts', () => {
    const shifts = [shift('a', 'emp-1', 0, 8), shift('b', 'emp-1', 4, 12), shift('c', 'emp-2', 0, 8)]
    const grouped = conflictsByShiftId(overlapConflicts(shifts))

    expect(Object.keys(grouped).sort()).toEqual(['a', 'b'])
    expect(grouped.a.every((c) => c.shiftId === 'a')).toBe(true)
    expect(grouped.c).toBeUndefined()
    expect(conflictsByShiftId([])).toEqual({})
  })
})

describe('isConflicting', () => {
  it('is true only for shifts present in the conflict list', () => {
    const shifts = [shift('a', 'emp-1', 0, 8), shift('b', 'emp-1', 4, 12), shift('c', 'emp-2', 0, 8)]
    const conflicts = overlapConflicts(shifts)

    expect(isConflicting('a', conflicts)).toBe(true)
    expect(isConflicting('b', conflicts)).toBe(true)
    expect(isConflicting('c', conflicts)).toBe(false)
    expect(isConflicting('a', [])).toBe(false)
  })
})
