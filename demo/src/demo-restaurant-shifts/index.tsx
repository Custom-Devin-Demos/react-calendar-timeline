import { useMemo, useState } from 'react'

import Timeline, { defaultKeys, ItemRendererProps, ReactCalendarGroupRendererProps } from '../../../src/index'
import { conflictsByShiftId, detectConflicts } from '../../../src/demo/restaurant/conflicts'
import { generateSchedule } from '../../../src/demo/restaurant/seed-data'
import type { Employee, Shift } from '../../../src/demo/restaurant/types'

import EmployeeGroupRenderer from './EmployeeGroupRenderer'
import ShiftItemRenderer from './ShiftItemRenderer'
import './styles.scss'

const DAY = 24 * 60 * 60 * 1000
const DRAG_SNAP = 15 * 60 * 1000

export default function RestaurantShifts() {
  const [schedule] = useState(() => generateSchedule({ employeeCount: 8 }))
  const [employees] = useState<Employee[]>(schedule.employees)
  const [shifts, setShifts] = useState<Shift[]>(schedule.shifts)

  const conflicts = useMemo(() => detectConflicts(shifts, employees), [shifts, employees])
  const conflictMap = useMemo(() => conflictsByShiftId(conflicts), [conflicts])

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

  const groupRenderer = ({ group, isRightSidebar }: ReactCalendarGroupRendererProps<Employee>) => (
    <EmployeeGroupRenderer group={group} isRightSidebar={isRightSidebar} />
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
        <p className="restaurant-shifts__status">
          {conflictCount === 0 ? 'No conflicts' : `${conflictCount} shift(s) in conflict`}
        </p>
      </header>

      <Timeline<Shift, Employee>
        groups={employees}
        items={shifts}
        keys={defaultKeys}
        defaultTimeStart={schedule.weekStartMs}
        defaultTimeEnd={schedule.weekStartMs + 7 * DAY}
        sidebarWidth={200}
        lineHeight={52}
        itemHeightRatio={0.75}
        stackItems
        resizableCanvas
        canMove
        canChangeGroup
        canResize="both"
        useResizeHandle
        dragSnap={DRAG_SNAP}
        itemRenderer={itemRenderer}
        groupRenderer={groupRenderer}
        onItemMove={handleItemMove}
        onItemResize={handleItemResize}
      />
    </div>
  )
}
