import type { ReactNode } from 'react'

import type { Employee } from '../../../src/demo/restaurant/types'

type Props = {
  group: Employee
  isRightSidebar?: boolean
  /** Slot for extra per-employee content (e.g. weekly totals) injected by the page. */
  renderExtra?: (employee: Employee) => ReactNode
}

export default function EmployeeGroupRenderer({ group, isRightSidebar, renderExtra }: Props) {
  return (
    <div className={`rct-employee-group${isRightSidebar ? ' rct-employee-group--right' : ''}`}>
      <div className="rct-employee-name">{group.name}</div>
      <div className="rct-employee-role">{group.role}</div>
      <div className="rct-employee-extra">{renderExtra?.(group)}</div>
    </div>
  )
}
