import { useMemo, useState } from 'react'

import Timeline, { defaultKeys, ItemRendererProps, ReactCalendarGroupRendererProps } from '../../../src/index'
import { conflictsByShiftId, detectConflicts } from '../../../src/demo/restaurant/conflicts'
import { SUPPORTED_TIMEZONES, weeklyHoursByEmployee } from '../../../src/demo/restaurant/hours'
import { generateSchedule } from '../../../src/demo/restaurant/seed-data'
import type { Employee, Shift } from '../../../src/demo/restaurant/types'

import EmployeeGroupRenderer from './EmployeeGroupRenderer'
import ShiftItemRenderer from './ShiftItemRenderer'
import TimezoneSelect from './TimezoneSelect'
import WeeklyTotalsPanel from './WeeklyTotalsPanel'
import './styles.scss'

const DAY = 24 * 60 * 60 * 1000
const DRAG_SNAP = 15 * 60 * 1000
const INITIAL_TIMEZONE = SUPPORTED_TIMEZONES[0]

/** An employee row carrying its weekly totals, so sidebar rows re-render when hours change. */
type EmployeeRow = Employee & { totalHours: number; overtimeHours: number }

export default function RestaurantShifts() {
  // The schedule is seeded once, in a fixed timezone, so switching the display timezone
  // re-renders the same shifts rather than regenerating them.
  const [schedule] = useState(() => generateSchedule({ employeeCount: 8, timezone: INITIAL_TIMEZONE }))
  const [employees] = useState<Employee[]>(schedule.employees)
  const [shifts, setShifts] = useState<Shift[]>(schedule.shifts)
  const [timezone, setTimezone] = useState<string>(INITIAL_TIMEZONE)

  const conflicts = useMemo(() => detectConflicts(shifts, employees, { timezone }), [shifts, employees, timezone])
  const conflictMap = useMemo(() => conflictsByShiftId(conflicts), [conflicts])
  // The sidebar only re-renders when the elements of `groups` change identity, so the weekly
  // totals ride along on the group objects instead of being read from a separate map.
  const employeeRows = useMemo<EmployeeRow[]>(() => {
    const totals = weeklyHoursByEmployee(shifts, employees, schedule.weekStartMs, timezone)
    const byId = new Map(totals.map((row) => [row.employeeId, row]))
    return employees.map((employee) => ({
      ...employee,
      totalHours: byId.get(employee.id)?.totalHours ?? 0,
      overtimeHours: byId.get(employee.id)?.overtimeHours ?? 0,
    }))
  }, [shifts, employees, schedule.weekStartMs, timezone])

  const handleItemMove = (itemId: string | number, dragTime: number, newGroupOrder: number) => {
    const newEmployee = employees[newGroupOrder]
    if (!newEmployee) return

    setShifts((previous) =>
      previous.map((shift) => {
        if (shift.id !== itemId) return shift
        const duration = shift.end_time - shift.start_time
        return {
          ...shift,
          group: newEmployee.id,
          start_time: dragTime,
          end_time: dragTime + duration,
        }
      }),
    )
  }

  const handleItemResize = (itemId: string | number, time: number, edge: 'left' | 'right') => {
    setShifts((previous) =>
      previous.map((shift) => {
        if (shift.id !== itemId) return shift
        return edge === 'left' ? { ...shift, start_time: time } : { ...shift, end_time: time }
      }),
    )
  }

  const itemRenderer = (props: ItemRendererProps<Shift>) => (
    <ShiftItemRenderer {...props} conflicts={conflictMap[String(props.item.id)] ?? []} />
  )

  const renderEmployeeHours = (employee: EmployeeRow) => (
    <span
      className={employee.overtimeHours > 0 ? 'rct-employee-hours rct-employee-hours--overtime' : 'rct-employee-hours'}
    >
      {employee.totalHours}h / {employee.maxWeeklyHours}h
      {employee.overtimeHours > 0 ? ` (+${employee.overtimeHours} OT)` : ''}
    </span>
  )

  const groupRenderer = ({ group, isRightSidebar }: ReactCalendarGroupRendererProps<EmployeeRow>) => (
    <EmployeeGroupRenderer group={group} isRightSidebar={isRightSidebar} renderExtra={renderEmployeeHours} />
  )

  const conflictCount = new Set(conflicts.map((conflict) => conflict.shiftId)).size

  return (
    <div className="restaurant-shifts">
      <header className="restaurant-shifts__header">
        <h2>Restaurant shift schedule</h2>
        <p>
          Drag a shift onto another employee to reassign it, or resize it to change its hours. Overlapping or
          role-mismatched shifts are highlighted in red.
        </p>
        <div className="restaurant-shifts__toolbar">
          <TimezoneSelect value={timezone} onChange={setTimezone} />
          <span className="restaurant-shifts__status">
            {conflictCount === 0 ? 'No conflicts' : `${conflictCount} shift(s) in conflict`}
          </span>
        </div>
      </header>

      <Timeline<Shift, EmployeeRow>
        groups={employeeRows}
        items={shifts}
        keys={defaultKeys}
        defaultTimeStart={schedule.weekStartMs}
        defaultTimeEnd={schedule.weekStartMs + 7 * DAY}
        sidebarWidth={260}
        lineHeight={52}
        itemHeightRatio={0.75}
        stackItems
        resizableCanvas
        canMove
        canChangeGroup
        canResize="both"
        useResizeHandle
        dragSnap={DRAG_SNAP}
        timezone={timezone}
        itemRenderer={itemRenderer}
        groupRenderer={groupRenderer}
        onItemMove={handleItemMove}
        onItemResize={handleItemResize}
      />

      <WeeklyTotalsPanel
        className="restaurant-shifts__totals"
        employees={employees}
        shifts={shifts}
        weekStartMs={schedule.weekStartMs}
        timezone={timezone}
      />
    </div>
  )
}
