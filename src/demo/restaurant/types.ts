import type { TimelineGroupBase, TimelineItemBase } from '../../lib/types/main'

export type ShiftRole = 'server' | 'cook' | 'bartender' | 'host' | 'dishwasher' | 'manager'

export interface Employee extends TimelineGroupBase {
  id: string
  title: string
  name: string
  role: ShiftRole
  maxWeeklyHours: number
}

export interface Shift extends TimelineItemBase<number> {
  id: string
  group: string
  title: string
  /** epoch ms */
  start_time: number
  /** epoch ms */
  end_time: number
  role: ShiftRole
}
