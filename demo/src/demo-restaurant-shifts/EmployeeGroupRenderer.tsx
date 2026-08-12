import type { ReactNode } from 'react'

import type { Employee } from '../../../src/demo/restaurant/types'

type Props<E extends Employee = Employee> = {
  group: E
  isRightSidebar?: boolean
  /** Slot for extra per-employee content (e.g. weekly totals) injected by the page. */
  renderExtra?: (employee: E) => ReactNode
}

export default function EmployeeGroupRenderer<E extends Employee = Employee>({
  group,
  isRightSidebar,
  renderExtra,
}: Props<E>) {
  return (
    <div className={`rct-employee-group${isRightSidebar ? ' rct-employee-group--right' : ''}`}>
      <div className="rct-employee-name">{group.name}</div>
      <div className="rct-employee-role">{group.role}</div>
      <div className="rct-employee-extra">{renderExtra?.(group)}</div>
    </div>
  )
}
